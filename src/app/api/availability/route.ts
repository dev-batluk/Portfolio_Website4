import { NextRequest } from 'next/server';
import { and, gte, lte } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import { fail, ok } from '@/lib/api-response';
import { getAppSettings, purgeExpiredHolds } from '@/lib/data-queries';
import { addDays, todayIso } from '@/lib/dates';
import { computeDaySchedule, findNearestFreeSlot } from '@/lib/slots';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const searchParams = req.nextUrl.searchParams;
    const rawDays = Number(searchParams.get('days') ?? '60');
    const days = Number.isFinite(rawDays) ? Math.min(90, Math.max(1, Math.floor(rawDays))) : 60;
    const sessionToken = searchParams.get('sessionToken');

    const db = await getDb();
    await purgeExpiredHolds();

    const now = new Date();
    const today = todayIso(now);
    const endDate = addDays(today, days - 1);

    const [settings, overrides, bookings, holds, blocks] = await Promise.all([
      getAppSettings(),
      db
        .select()
        .from(schema.priceOverrides)
        .where(and(gte(schema.priceOverrides.date, today), lte(schema.priceOverrides.date, endDate))),
      db
        .select()
        .from(schema.bookings)
        .where(and(gte(schema.bookings.date, today), lte(schema.bookings.date, endDate))),
      db
        .select()
        .from(schema.slotHolds)
        .where(and(gte(schema.slotHolds.date, today), lte(schema.slotHolds.date, endDate))),
      db
        .select()
        .from(schema.blockedSlots)
        .where(and(gte(schema.blockedSlots.date, today), lte(schema.blockedSlots.date, endDate))),
    ]);

    const overrideMap = new Map(overrides.map((o) => [o.date, o]));

    const calendar = [];
    for (let i = 0; i < days; i++) {
      const date = addDays(today, i);
      const schedule = computeDaySchedule({
        date,
        settings,
        override: overrideMap.get(date) ?? null,
        bookings,
        holds,
        blocks,
        callerSessionToken: sessionToken,
        now,
      });
      calendar.push({
        date: schedule.date,
        hourlyRate: schedule.hourlyRate,
        isWeekendDay: schedule.isWeekendDay,
        isHoliday: schedule.isHoliday,
        holidayLabel: schedule.holidayLabel,
        freeStartCount: schedule.freeStartCount,
        load: schedule.load,
      });
    }

    const nearestFreeSlot = findNearestFreeSlot({
      settings,
      overrides,
      bookings,
      holds,
      blocks,
      now,
    });

    return ok({ calendar, nearestFreeSlot });
  } catch (err) {
    console.error('GET /api/availability error:', err);
    return fail('INTERNAL_ERROR', 'Ошибка расчёта расписания.', 500);
  }
}
