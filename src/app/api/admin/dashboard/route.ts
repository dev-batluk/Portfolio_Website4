import { NextRequest } from 'next/server';
import { asc } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import { fail, ok, requireAdminOrFail } from '@/lib/api-response';
import { getAppSettings } from '@/lib/data-queries';
import { addDays, formatShortDateRu, isWeekend, todayIso } from '@/lib/dates';
import { formatPhoneDisplay } from '@/lib/format';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const guard = await requireAdminOrFail();
  if ('response' in guard) return guard.response;

  try {
    const rawPeriod = req.nextUrl.searchParams.get('period') ?? 'month';
    const period = rawPeriod === 'week' || rawPeriod === 'all' ? rawPeriod : 'month';

    const db = await getDb();
    const [settings, allClients, allBookings] = await Promise.all([
      getAppSettings(),
      db.select().from(schema.clients),
      db
        .select()
        .from(schema.bookings)
        .orderBy(asc(schema.bookings.date), asc(schema.bookings.startMinute)),
    ]);

    const clientMap = new Map(allClients.map((c) => [c.id, c]));
    const today = todayIso();
    const tomorrow = addDays(today, 1);

    const periodDays = period === 'week' ? 7 : period === 'month' ? 30 : 365;
    const startDate = addDays(today, -(periodDays - 1));
    const endDate = addDays(today, period === 'week' ? 3 : 7);

    const periodBookings = allBookings.filter((b) =>
      period === 'all' ? true : b.date >= startDate && b.date <= endDate
    );

    const activePeriodBookings = periodBookings.filter(
      (b) => b.status === 'confirmed' || b.status === 'completed'
    );
    const pendingPeriodBookings = periodBookings.filter((b) => b.status === 'pending');

    const confirmedRevenue = activePeriodBookings.reduce((sum, b) => sum + b.grandTotal, 0);
    const projectedRevenue = pendingPeriodBookings.reduce((sum, b) => sum + b.grandTotal, 0);
    const totalVisits = activePeriodBookings.length;
    const avgCheck = totalVisits > 0 ? Math.round(confirmedRevenue / totalVisits) : 0;

    // Addons share & top addons
    let addonsRevenueSum = 0;
    const addonAgg = new Map<string, { title: string; revenue: number; ordersCount: number }>();

    for (const b of activePeriodBookings) {
      addonsRevenueSum += b.addonsTotal;
      for (const item of b.addonsSnapshot ?? []) {
        const key = item.title;
        const prev = addonAgg.get(key) ?? { title: item.title, revenue: 0, ordersCount: 0 };
        prev.revenue += item.lineTotal;
        prev.ordersCount += Math.max(1, item.quantity);
        addonAgg.set(key, prev);
      }
    }

    const addonsRevenueSharePct =
      confirmedRevenue > 0 ? Math.min(100, Math.round((addonsRevenueSum / confirmedRevenue) * 100)) : 0;

    const topAddons = Array.from(addonAgg.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5)
      .map((a) => ({
        ...a,
        sharePct:
          addonsRevenueSum > 0 ? Math.round((a.revenue / addonsRevenueSum) * 100) : 0,
      }));

    // Repeat guests loyalty across client base
    const clientVisitCounts = new Map<number, number>();
    for (const b of allBookings) {
      if (b.status === 'confirmed' || b.status === 'completed') {
        clientVisitCounts.set(b.clientId, (clientVisitCounts.get(b.clientId) ?? 0) + 1);
      }
    }
    const activeGuestCount = clientVisitCounts.size;
    const repeatGuestCount = Array.from(clientVisitCounts.values()).filter((v) => v >= 2).length;
    const repeatGuestsPct =
      activeGuestCount > 0 ? Math.round((repeatGuestCount / activeGuestCount) * 100) : 0;

    // Daily chart
    const dailyHoursCapacity = Math.max(1, settings.workEndHour - settings.workStartHour);
    const chartDaysCount = period === 'week' ? 7 : 10;
    const chartStart = addDays(today, -(chartDaysCount - 4));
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
        bookingsCount: dayActive.length,
      });
    }

    const occupancyPercent = Math.min(
      100,
      Math.round((totalBookedHoursInWindow / (chartDaysCount * dailyHoursCapacity)) * 100)
    );

    // Breakdown
    let webCount = 0;
    let manualCount = 0;
    let weekdayCount = 0;
    let weekendCount = 0;
    for (const b of activePeriodBookings) {
      if (b.source === 'admin_manual') manualCount++;
      else webCount++;
      if (isWeekend(b.date)) weekendCount++;
      else weekdayCount++;
    }

    const statuses = {
      confirmed: periodBookings.filter((b) => b.status === 'confirmed').length,
      pending: periodBookings.filter((b) => b.status === 'pending').length,
      completed: periodBookings.filter((b) => b.status === 'completed').length,
      cancelled: periodBookings.filter((b) => b.status === 'cancelled' || b.status === 'rejected')
        .length,
    };

    // Actionable pending queue
    const allPending = allBookings
      .filter((b) => b.status === 'pending')
      .sort((a, b) => a.date.localeCompare(b.date) || a.startMinute - b.startMinute);

    const pendingQueue = allPending.slice(0, 5).map((b) => {
      const client = clientMap.get(b.clientId);
      return {
        id: b.id,
        code: b.code,
        date: b.date,
        startMinute: b.startMinute,
        endMinute: b.endMinute,
        guestsCount: b.guestsCount,
        grandTotal: b.grandTotal,
        clientName: client?.name ?? 'Гость',
        clientPhone: client ? formatPhoneDisplay(client.phone) : '',
        clientRawPhone: client?.phone ?? '',
      };
    });

    // Upcoming visits today & tomorrow
    const upcomingToday = allBookings
      .filter(
        (b) =>
          (b.date === today || b.date === tomorrow) &&
          (b.status === 'confirmed' || b.status === 'pending')
      )
      .slice(0, 5)
      .map((b) => {
        const client = clientMap.get(b.clientId);
        return {
          id: b.id,
          code: b.code,
          date: b.date,
          startMinute: b.startMinute,
          endMinute: b.endMinute,
          guestsCount: b.guestsCount,
          status: b.status,
          grandTotal: b.grandTotal,
          clientName: client?.name ?? 'Гость',
        };
      });

    return ok({
      kpis: {
        confirmedRevenue,
        projectedRevenue,
        occupancyPercent,
        totalHoursWindow: Math.round(totalBookedHoursInWindow),
        avgCheck,
        totalVisits,
        pendingCount: allPending.length,
        repeatGuestsPct,
        addonsRevenueSharePct,
      },
      dailyChart,
      topAddons,
      breakdown: {
        webCount,
        manualCount,
        weekdayCount,
        weekendCount,
        statuses,
      },
      pendingQueue,
      upcomingToday,
    });
  } catch (err) {
    console.error('GET /api/admin/dashboard error:', err);
    return fail('INTERNAL_ERROR', 'Не удалось загрузить аналитику дашборда.', 500);
  }
}
