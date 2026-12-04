import { NextRequest } from 'next/server';
import { and, gte, lte } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import { fail, ok, requireAdminOrFail } from '@/lib/api-response';
import { getAppSettings, purgeExpiredHolds } from '@/lib/data-queries';
import { addDays, todayIso } from '@/lib/dates';
import { formatPhoneDisplay } from '@/lib/format';
import { computeDaySchedule } from '@/lib/slots';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const guard = await requireAdminOrFail();
  if ('response' in guard) return guard.response;

  try {
    const startDate = req.nextUrl.searchParams.get('startDate') || todayIso();
    const rawDays = Number(req.nextUrl.searchParams.get('days') ?? '7');
    const days = Number.isFinite(rawDays) ? Math.min(14, Math.max(1, Math.floor(rawDays))) : 7;
    const endDate = addDays(startDate, days - 1);

    const db = await getDb();
    await purgeExpiredHolds();

    const [settings, overrides, bookings, holds, blocks, allClients] = await Promise.all([
      getAppSettings(),
      db
        .select()
        .from(schema.priceOverrides)
        .where(and(gte(schema.priceOverrides.date, startDate), lte(schema.priceOverrides.date, endDate))),
      db
        .select()
        .from(schema.bookings)
        .where(and(gte(schema.bookings.date, startDate), lte(schema.bookings.date, endDate))),
      db
        .select()
        .from(schema.slotHolds)
        .where(and(gte(schema.slotHolds.date, startDate), lte(schema.slotHolds.date, endDate))),
      db
        .select()
        .from(schema.blockedSlots)
        .where(and(gte(schema.blockedSlots.date, startDate), lte(schema.blockedSlots.date, endDate))),
      db.select().from(schema.clients),
    ]);

    const overrideMap = new Map(overrides.map((o) => [o.date, o]));
    const clientMap = new Map(allClients.map((c) => [c.id, c]));

    const enrichedBookings = bookings
      .filter((b) => b.status === 'pending' || b.status === 'confirmed')
      .map((b) => {
        const client = clientMap.get(b.clientId);
        return {
          ...b,
          clientName: client?.name ?? 'Гость',
          clientPhone: client ? formatPhoneDisplay(client.phone) : '',
        };
      });

    const daysList = [];
    for (let i = 0; i < days; i++) {
      const date = addDays(startDate, i);
      const schedule = computeDaySchedule({
        date,
        settings,
        override: overrideMap.get(date) ?? null,
        bookings,
        holds,
        blocks,
        minDurationOverride: 1,
      });
      daysList.push({
        ...schedule,
        bookings: enrichedBookings.filter((b) => b.date === date),
        blocks: blocks.filter((bl) => bl.date === date),
      });
    }

    return ok({
      settings,
      days: daysList,
    });
  } catch (err) {
    console.error('GET /api/admin/schedule error:', err);
    return fail('INTERNAL_ERROR', 'Не удалось загрузить шахматку.', 500);
  }
}
