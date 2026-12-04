import { NextRequest } from 'next/server';
import { eq, lt } from 'drizzle-orm';
import { getDb, schema, withDateLock } from '@/db';
import { fail, ok, requireAdminOrFail } from '@/lib/api-response';
import { getAppSettings, getSteamPromoConfig } from '@/lib/data-queries';
import { calculatePricing, resolveHourlyRate, validateSlotInterval } from '@/lib/slots';
import { adminBookingPatchSchema } from '@/lib/validators';

export const dynamic = 'force-dynamic';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdminOrFail();
  if ('response' in guard) return guard.response;

  try {
    const id = Number((await context.params).id);
    if (!Number.isInteger(id) || id <= 0) {
      return fail('INVALID_ID', 'Некорректный ID заявки.', 400);
    }

    const raw = await req.json();
    const parsed = adminBookingPatchSchema.safeParse(raw);
    if (!parsed.success) {
      return fail('VALIDATION_ERROR', 'Некорректные параметры обновления.', 400, parsed.error.flatten());
    }

    const db = await getDb();
    const existingRows = await db
      .select()
      .from(schema.bookings)
      .where(eq(schema.bookings.id, id))
      .limit(1);
    const existing = existingRows[0];
    if (!existing) {
      return fail('NOT_FOUND', 'Заявка не найдена.', 404);
    }

    const { action, adminNotes } = parsed.data;
    const now = new Date();

    if (action === 'update_notes') {
      const updated = await db
        .update(schema.bookings)
        .set({ adminNotes: adminNotes ?? '', updatedAt: now })
        .where(eq(schema.bookings.id, id))
        .returning();
      return ok({ booking: updated[0] });
    }

    if (action === 'confirm' || action === 'reject' || action === 'complete' || action === 'cancel') {
      const statusMap = {
        confirm: 'confirmed',
        reject: 'rejected',
        complete: 'completed',
        cancel: 'cancelled',
      } as const;

      const nextStatus = statusMap[action];
      const updated = await db
        .update(schema.bookings)
        .set({
          status: nextStatus,
          ...(adminNotes !== undefined ? { adminNotes } : {}),
          updatedAt: now,
        })
        .where(eq(schema.bookings.id, id))
        .returning();

      return ok({ booking: updated[0] });
    }

    if (action === 'reschedule') {
      const targetDate = parsed.data.date ?? existing.date;
      const targetStart = parsed.data.startMinute ?? existing.startMinute;
      const existingDurHours = Math.round((existing.endMinute - existing.startMinute) / 60);
      const targetDuration = parsed.data.durationHours ?? existingDurHours;

      const settings = await getAppSettings();
      const promoConfig = await getSteamPromoConfig();

      const outcome = await withDateLock(targetDate, async (tx) => {
        await tx.delete(schema.slotHolds).where(lt(schema.slotHolds.expiresAt, now));

        const [bookings, holds, blocks, overrideRows, activeAddons] = await Promise.all([
          tx.select().from(schema.bookings).where(eq(schema.bookings.date, targetDate)),
          tx.select().from(schema.slotHolds).where(eq(schema.slotHolds.date, targetDate)),
          tx.select().from(schema.blockedSlots).where(eq(schema.blockedSlots.date, targetDate)),
          tx.select().from(schema.priceOverrides).where(eq(schema.priceOverrides.date, targetDate)).limit(1),
          tx.select().from(schema.addons),
        ]);

        const check = validateSlotInterval({
          date: targetDate,
          startMinute: targetStart,
          durationHours: targetDuration,
          settings,
          bookings,
          holds,
          blocks,
          excludeBookingId: existing.id,
          now,
          minDurationOverride: 1,
        });

        if (!check.ok) {
          return { conflict: true as const, message: check.reason };
        }

        const rateInfo = resolveHourlyRate(targetDate, settings, overrideRows[0] ?? null);
        const pricing = calculatePricing({
          hourlyRate: rateInfo.hourlyRate,
          durationHours: targetDuration,
          guestsCount: existing.guestsCount,
          settings,
          availableAddons: activeAddons,
          selectedAddons: existing.addonsSnapshot.map((a) => ({
            addonId: a.addonId,
            quantity: a.quantity,
          })),
          promoConfig,
          promoCodeInput: existing.promoCode,
        });

        const updated = await tx
          .update(schema.bookings)
          .set({
            date: targetDate,
            startMinute: targetStart,
            endMinute: check.endMinute,
            bufferEndMinute: check.bufferEndMinute,
            hourlyRate: pricing.hourlyRate,
            basePriceTotal: pricing.basePriceTotal,
            extraGuestsTotal: pricing.extraGuestsTotal,
            addonsTotal: pricing.addonsTotal,
            discountTotal: pricing.discountTotal,
            grandTotal: pricing.grandTotal,
            updatedAt: now,
          })
          .where(eq(schema.bookings.id, id))
          .returning();

        return { conflict: false as const, booking: updated[0]! };
      });

      if (outcome.conflict) {
        return fail('SLOT_CONFLICT', outcome.message, 409);
      }
      return ok({ booking: outcome.booking });
    }

    return fail('UNKNOWN_ACTION', 'Неизвестное действие.', 400);
  } catch (err) {
    console.error('PATCH /api/admin/bookings/[id] error:', err);
    return fail('INTERNAL_ERROR', 'Не удалось обновить заявку.', 500);
  }
}
