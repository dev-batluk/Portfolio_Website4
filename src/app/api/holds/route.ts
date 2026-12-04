import { NextRequest } from 'next/server';
import { eq, lt } from 'drizzle-orm';
import { schema, withDateLock } from '@/db';
import { fail, ok } from '@/lib/api-response';
import { getAppSettings } from '@/lib/data-queries';
import { checkRateLimit, getClientIp, rateLimitResponse } from '@/lib/rate-limit';
import { validateSlotInterval } from '@/lib/slots';
import { holdCreateSchema, holdDeleteSchema } from '@/lib/validators';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`holds:${ip}`, 25, 5 * 60 * 1000);
    if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

    const raw = await req.json();
    const parsed = holdCreateSchema.safeParse(raw);
    if (!parsed.success) {
      return fail('VALIDATION_ERROR', 'Проверьте параметры слота.', 400, parsed.error.flatten());
    }

    const { sessionToken, date, startMinute, durationHours } = parsed.data;
    const settings = await getAppSettings();

    const result = await withDateLock(date, async (tx) => {
      const now = new Date();
      await tx.delete(schema.slotHolds).where(lt(schema.slotHolds.expiresAt, now));
      await tx.delete(schema.slotHolds).where(eq(schema.slotHolds.sessionToken, sessionToken));

      const [bookings, holds, blocks] = await Promise.all([
        tx.select().from(schema.bookings).where(eq(schema.bookings.date, date)),
        tx.select().from(schema.slotHolds).where(eq(schema.slotHolds.date, date)),
        tx.select().from(schema.blockedSlots).where(eq(schema.blockedSlots.date, date)),
      ]);

      const check = validateSlotInterval({
        date,
        startMinute,
        durationHours,
        settings,
        bookings,
        holds,
        blocks,
        callerSessionToken: sessionToken,
        now,
      });

      if (!check.ok) {
        return { conflict: true as const, message: check.reason };
      }

      const expiresAt = new Date(now.getTime() + settings.holdTtlMinutes * 60 * 1000);
      const inserted = await tx
        .insert(schema.slotHolds)
        .values({
          sessionToken,
          date,
          startMinute,
          endMinute: check.endMinute,
          bufferEndMinute: check.bufferEndMinute,
          expiresAt,
        })
        .returning();

      const hold = inserted[0]!;
      return {
        conflict: false as const,
        holdId: hold.id,
        expiresAt: hold.expiresAt.toISOString(),
        ttlSeconds: settings.holdTtlMinutes * 60,
      };
    });

    if (result.conflict) {
      return fail('SLOT_CONFLICT', result.message, 409);
    }

    return ok(result, 201);
  } catch (err) {
    console.error('POST /api/holds error:', err);
    return fail('INTERNAL_ERROR', 'Не удалось закрепить время.', 500);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const raw = await req.json();
    const parsed = holdDeleteSchema.safeParse(raw);
    if (!parsed.success) {
      return fail('VALIDATION_ERROR', 'Некорректный токен сессии.', 400);
    }

    const { getDb } = await import('@/db');
    const db = await getDb();
    await db
      .delete(schema.slotHolds)
      .where(eq(schema.slotHolds.sessionToken, parsed.data.sessionToken));

    return ok({ released: true });
  } catch (err) {
    console.error('DELETE /api/holds error:', err);
    return fail('INTERNAL_ERROR', 'Не удалось освободить холд.', 500);
  }
}
