import { NextRequest } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import { fail, ok } from '@/lib/api-response';
import { getAppSettings, purgeExpiredHolds } from '@/lib/data-queries';
import { computeDaySchedule } from '@/lib/slots';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ date: string }> }
) {
  try {
    const { date } = await context.params;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return fail('INVALID_DATE', 'Некорректный формат даты (ожидается YYYY-MM-DD).', 400);
    }

    const sessionToken = req.nextUrl.searchParams.get('sessionToken');
    const db = await getDb();
    await purgeExpiredHolds();

    const now = new Date();
    const [settings, overrideRows, bookings, holds, blocks] = await Promise.all([
      getAppSettings(),
      db.select().from(schema.priceOverrides).where(eq(schema.priceOverrides.date, date)).limit(1),
      db.select().from(schema.bookings).where(eq(schema.bookings.date, date)),
      db.select().from(schema.slotHolds).where(eq(schema.slotHolds.date, date)),
      db.select().from(schema.blockedSlots).where(eq(schema.blockedSlots.date, date)),
    ]);

    const schedule = computeDaySchedule({
      date,
      settings,
      override: overrideRows[0] ?? null,
      bookings,
      holds,
      blocks,
      callerSessionToken: sessionToken,
      now,
    });

    const callerHold = sessionToken
      ? holds.find(
          (h) => h.sessionToken === sessionToken && new Date(h.expiresAt).getTime() > now.getTime()
        ) ?? null
      : null;

    return ok({
      ...schedule,
      callerHold,
    });
  } catch (err) {
    console.error('GET /api/availability/[date] error:', err);
    return fail('INTERNAL_ERROR', 'Не удалось получить слоты на дату.', 500);
  }
}
