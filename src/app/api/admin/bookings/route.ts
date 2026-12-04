import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import { desc, eq, lt } from 'drizzle-orm';
import { getDb, schema, withDateLock } from '@/db';
import { fail, ok, requireAdminOrFail } from '@/lib/api-response';
import { getAppSettings } from '@/lib/data-queries';
import { formatPhoneDisplay, normalizePhone } from '@/lib/format';
import { calculatePricing, resolveHourlyRate, validateSlotInterval } from '@/lib/slots';
import { adminManualBookingSchema } from '@/lib/validators';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const guard = await requireAdminOrFail();
  if ('response' in guard) return guard.response;

  try {
    const statusFilter = req.nextUrl.searchParams.get('status') ?? 'all';
    const db = await getDb();

    const [allBookings, allClients] = await Promise.all([
      db.select().from(schema.bookings).orderBy(desc(schema.bookings.createdAt)),
      db.select().from(schema.clients),
    ]);

    const clientMap = new Map(allClients.map((c) => [c.id, c]));

    const enriched = allBookings.map((b) => {
      const client = clientMap.get(b.clientId);
      return {
        ...b,
        clientName: client?.name ?? 'Гость',
        clientPhone: client ? formatPhoneDisplay(client.phone) : '',
        clientRawPhone: client?.phone ?? '',
      };
    });

    const pendingBookings = enriched.filter((b) => b.status === 'pending');
    const pendingCount = pendingBookings.length;
    const latestPendingAt = pendingBookings[0]?.createdAt?.toISOString() ?? null;

    const filtered = enriched.filter((b) => {
      if (statusFilter === 'pending') return b.status === 'pending';
      if (statusFilter === 'confirmed') return b.status === 'confirmed';
      if (statusFilter === 'archive') {
        return b.status === 'completed' || b.status === 'cancelled' || b.status === 'rejected';
      }
      return true;
    });

    return ok({
      bookings: filtered,
      pendingCount,
      latestPendingAt,
    });
  } catch (err) {
    console.error('GET /api/admin/bookings error:', err);
    return fail('INTERNAL_ERROR', 'Не удалось загрузить заявки.', 500);
  }
}

export async function POST(req: NextRequest) {
  const guard = await requireAdminOrFail();
  if ('response' in guard) return guard.response;

  try {
    const raw = await req.json();
    const parsed = adminManualBookingSchema.safeParse(raw);
    if (!parsed.success) {
      return fail('VALIDATION_ERROR', 'Проверьте поля ручной брони.', 400, parsed.error.flatten());
    }

    const input = parsed.data;
    const settings = await getAppSettings();
    if (input.guestsCount > settings.maxGuests) {
      return fail('MAX_GUESTS_EXCEEDED', `Максимум ${settings.maxGuests} гостей.`, 400);
    }

    const normalizedPhone = normalizePhone(input.phone);

    const outcome = await withDateLock(input.date, async (tx) => {
      const now = new Date();
      await tx.delete(schema.slotHolds).where(lt(schema.slotHolds.expiresAt, now));

      const [bookings, holds, blocks, overrideRows, activeAddons] = await Promise.all([
        tx.select().from(schema.bookings).where(eq(schema.bookings.date, input.date)),
        tx.select().from(schema.slotHolds).where(eq(schema.slotHolds.date, input.date)),
        tx.select().from(schema.blockedSlots).where(eq(schema.blockedSlots.date, input.date)),
        tx.select().from(schema.priceOverrides).where(eq(schema.priceOverrides.date, input.date)).limit(1),
        tx.select().from(schema.addons).where(eq(schema.addons.isActive, true)),
      ]);

      const check = validateSlotInterval({
        date: input.date,
        startMinute: input.startMinute,
        durationHours: input.durationHours,
        settings,
        bookings,
        holds,
        blocks,
        now,
        minDurationOverride: 1,
      });

      if (!check.ok) {
        return { conflict: true as const, message: check.reason };
      }

      const rateInfo = resolveHourlyRate(input.date, settings, overrideRows[0] ?? null);
      const pricing = calculatePricing({
        hourlyRate: rateInfo.hourlyRate,
        durationHours: input.durationHours,
        guestsCount: input.guestsCount,
        settings,
        availableAddons: activeAddons,
        selectedAddons: input.selectedAddons,
      });

      const existingClients = await tx
        .select()
        .from(schema.clients)
        .where(eq(schema.clients.phone, normalizedPhone))
        .limit(1);

      let clientId: number;
      if (existingClients[0]) {
        clientId = existingClients[0].id;
        await tx
          .update(schema.clients)
          .set({ name: input.name, updatedAt: now })
          .where(eq(schema.clients.id, clientId));
      } else {
        const insertedClient = await tx
          .insert(schema.clients)
          .values({ phone: normalizedPhone, name: input.name, notes: '' })
          .returning();
        clientId = insertedClient[0]!.id;
      }

      const code = `SM-${crypto.randomInt(1000, 9999)}`;
      const inserted = await tx
        .insert(schema.bookings)
        .values({
          code,
          clientId,
          date: input.date,
          startMinute: input.startMinute,
          endMinute: check.endMinute,
          bufferEndMinute: check.bufferEndMinute,
          guestsCount: input.guestsCount,
          status: 'confirmed',
          source: 'admin_manual',
          hourlyRate: pricing.hourlyRate,
          basePriceTotal: pricing.basePriceTotal,
          extraGuestsTotal: pricing.extraGuestsTotal,
          addonsTotal: pricing.addonsTotal,
          discountTotal: 0,
          grandTotal: pricing.grandTotal,
          promoCode: null,
          addonsSnapshot: pricing.addonsBreakdown,
          comment: input.comment,
          adminNotes: 'Создано администратором',
        })
        .returning();

      return { conflict: false as const, booking: inserted[0]! };
    });

    if (outcome.conflict) {
      return fail('SLOT_CONFLICT', outcome.message, 409);
    }

    return ok({ booking: outcome.booking }, 201);
  } catch (err) {
    console.error('POST /api/admin/bookings error:', err);
    return fail('INTERNAL_ERROR', 'Не удалось создать ручную бронь.', 500);
  }
}
