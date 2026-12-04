import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import { eq, lt } from 'drizzle-orm';
import { schema, withDateLock } from '@/db';
import { fail, ok } from '@/lib/api-response';
import { getAppSettings, getSteamPromoConfig } from '@/lib/data-queries';
import { formatPhoneDisplay, normalizePhone } from '@/lib/format';
import { checkRateLimit, getClientIp, rateLimitResponse } from '@/lib/rate-limit';
import { calculatePricing, resolveHourlyRate, validateSlotInterval } from '@/lib/slots';
import { bookingCreateSchema } from '@/lib/validators';

export const dynamic = 'force-dynamic';

function generateBookingCode(): string {
  const num = crypto.randomInt(1000, 9999);
  return `SM-${num}`;
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`bookings:${ip}`, 8, 10 * 60 * 1000);
    if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

    const raw = await req.json();
    const parsed = bookingCreateSchema.safeParse(raw);
    if (!parsed.success) {
      return fail('VALIDATION_ERROR', 'Проверьте корректность данных заявки.', 400, parsed.error.flatten());
    }

    const input = parsed.data;
    const settings = await getAppSettings();
    if (input.guestsCount > settings.maxGuests) {
      return fail(
        'MAX_GUESTS_EXCEEDED',
        `Максимальная вместимость усадьбы — ${settings.maxGuests} гостей.`,
        400
      );
    }

    const promoConfig = await getSteamPromoConfig();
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
        callerSessionToken: input.sessionToken,
        now,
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
        promoConfig,
        promoCodeInput: input.promoCode,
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
          .values({
            phone: normalizedPhone,
            name: input.name,
            notes: '',
          })
          .returning();
        clientId = insertedClient[0]!.id;
      }

      let code = generateBookingCode();
      for (let attempt = 0; attempt < 5; attempt++) {
        const dup = await tx
          .select({ id: schema.bookings.id })
          .from(schema.bookings)
          .where(eq(schema.bookings.code, code))
          .limit(1);
        if (!dup[0]) break;
        code = generateBookingCode();
      }

      const insertedBooking = await tx
        .insert(schema.bookings)
        .values({
          code,
          clientId,
          date: input.date,
          startMinute: input.startMinute,
          endMinute: check.endMinute,
          bufferEndMinute: check.bufferEndMinute,
          guestsCount: input.guestsCount,
          status: 'pending',
          source: 'web',
          hourlyRate: pricing.hourlyRate,
          basePriceTotal: pricing.basePriceTotal,
          extraGuestsTotal: pricing.extraGuestsTotal,
          addonsTotal: pricing.addonsTotal,
          discountTotal: pricing.discountTotal,
          grandTotal: pricing.grandTotal,
          promoCode: pricing.appliedPromoCode,
          addonsSnapshot: pricing.addonsBreakdown,
          comment: input.comment,
          adminNotes: '',
        })
        .returning();

      await tx.delete(schema.slotHolds).where(eq(schema.slotHolds.sessionToken, input.sessionToken));

      return {
        conflict: false as const,
        booking: insertedBooking[0]!,
      };
    });

    if (outcome.conflict) {
      return fail('SLOT_CONFLICT', outcome.message, 409);
    }

    return ok(
      {
        booking: {
          ...outcome.booking,
          clientName: input.name,
          clientPhone: formatPhoneDisplay(normalizedPhone),
        },
      },
      201
    );
  } catch (err) {
    console.error('POST /api/bookings error:', err);
    return fail('INTERNAL_ERROR', 'Не удалось оформить заявку.', 500);
  }
}
