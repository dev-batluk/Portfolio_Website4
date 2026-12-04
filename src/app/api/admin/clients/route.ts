import { NextRequest } from 'next/server';
import { desc } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import { fail, ok, requireAdminOrFail } from '@/lib/api-response';
import { getAppSettings } from '@/lib/data-queries';
import { addDays, formatShortDateRu, todayIso } from '@/lib/dates';
import { formatPhoneDisplay } from '@/lib/format';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const guard = await requireAdminOrFail();
  if ('response' in guard) return guard.response;

  try {
    const query = (req.nextUrl.searchParams.get('q') ?? '').trim().toLowerCase();
    const period = req.nextUrl.searchParams.get('period') ?? 'month';

    const db = await getDb();
    const [settings, allClients, allBookings] = await Promise.all([
      getAppSettings(),
      db.select().from(schema.clients).orderBy(desc(schema.clients.updatedAt)),
      db.select().from(schema.bookings).orderBy(desc(schema.bookings.date)),
    ]);

    const today = todayIso();
    const periodDays = period === 'week' ? 7 : period === 'month' ? 30 : 365;
    const startDate = addDays(today, -(periodDays - 1));
    const endDate = addDays(today, period === 'week' ? 3 : 7);

    const periodBookings = allBookings.filter(
      (b) => (period === 'all' ? true : b.date >= startDate && b.date <= endDate)
    );

    const activePeriodBookings = periodBookings.filter(
      (b) => b.status === 'confirmed' || b.status === 'completed'
    );
    const pendingPeriodBookings = periodBookings.filter((b) => b.status === 'pending');

    const confirmedRevenue = activePeriodBookings.reduce((sum, b) => sum + b.grandTotal, 0);
    const projectedRevenue = pendingPeriodBookings.reduce((sum, b) => sum + b.grandTotal, 0);
    const totalVisits = activePeriodBookings.length;
    const avgCheck = totalVisits > 0 ? Math.round(confirmedRevenue / totalVisits) : 0;

    const dailyHoursCapacity = Math.max(1, settings.workEndHour - settings.workStartHour);
    const chartDaysCount = period === 'week' ? 7 : 10;
    const chartStart = addDays(today, -(chartDaysCount - 3));
    const dailyChart = [];

    let totalBookedHoursInWindow = 0;
    for (let i = 0; i < chartDaysCount; i++) {
      const date = addDays(chartStart, i);
      const dayActive = allBookings.filter(
        (b) => b.date === date && (b.status === 'confirmed' || b.status === 'completed')
      );
      const hours = dayActive.reduce(
        (sum, b) => sum + Math.max(0, (b.endMinute - b.startMinute) / 60),
        0
      );
      totalBookedHoursInWindow += hours;
      const revenue = dayActive.reduce((sum, b) => sum + b.grandTotal, 0);
      dailyChart.push({
        date,
        label: formatShortDateRu(date).split(',')[0] ?? date,
        hours,
        occupancyPct: Math.min(100, Math.round((hours / dailyHoursCapacity) * 100)),
        revenue,
      });
    }

    const occupancyPercent = Math.min(
      100,
      Math.round((totalBookedHoursInWindow / (chartDaysCount * dailyHoursCapacity)) * 100)
    );

    const bookingsByClient = new Map<number, typeof allBookings>();
    for (const b of allBookings) {
      const arr = bookingsByClient.get(b.clientId) ?? [];
      arr.push(b);
      bookingsByClient.set(b.clientId, arr);
    }

    const clientsEnriched = allClients
      .map((c) => {
        const clientBookings = bookingsByClient.get(c.id) ?? [];
        const validVisits = clientBookings.filter(
          (b) => b.status === 'confirmed' || b.status === 'completed'
        );
        const totalSpent = validVisits.reduce((sum, b) => sum + b.grandTotal, 0);
        const clientAvg = validVisits.length > 0 ? Math.round(totalSpent / validVisits.length) : 0;
        const lastBooking = clientBookings[0] ?? null;

        return {
          ...c,
          phoneDisplay: formatPhoneDisplay(c.phone),
          visitsCount: validVisits.length,
          totalBookingsCount: clientBookings.length,
          totalSpent,
          avgCheck: clientAvg,
          lastVisitDate: lastBooking?.date ?? null,
          bookings: clientBookings.slice(0, 12),
        };
      })
      .filter((c) => {
        if (!query) return true;
        return (
          c.name.toLowerCase().includes(query) ||
          c.phone.toLowerCase().includes(query) ||
          c.phoneDisplay.toLowerCase().includes(query)
        );
      })
      .sort((a, b) => b.totalSpent - a.totalSpent || b.visitsCount - a.visitsCount);

    return ok({
      kpis: {
        confirmedRevenue,
        projectedRevenue,
        occupancyPercent,
        avgCheck,
        totalVisits,
      },
      dailyChart,
      clients: clientsEnriched,
    });
  } catch (err) {
    console.error('GET /api/admin/clients error:', err);
    return fail('INTERNAL_ERROR', 'Не удалось загрузить базу клиентов.', 500);
  }
}
