'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRight, CalendarDays, Check, Clock, Phone, Sparkles } from 'lucide-react';
import { SpotlightCard } from '@/components/ui/Reveal';
import { SpringNumber } from '@/components/ui/SpringNumber';
import { formatDateRu, formatRelativeDayLabel, minutesToTime, pluralRu } from '@/lib/dates';
import { formatRub } from '@/lib/format';

interface DashboardData {
  kpis: {
    confirmedRevenue: number;
    projectedRevenue: number;
    occupancyPercent: number;
    totalHoursWindow: number;
    avgCheck: number;
    totalVisits: number;
    pendingCount: number;
    repeatGuestsPct: number;
    addonsRevenueSharePct: number;
  };
  dailyChart: Array<{
    date: string;
    label: string;
    hours: number;
    occupancyPct: number;
    revenue: number;
    bookingsCount: number;
  }>;
  topAddons: Array<{
    title: string;
    revenue: number;
    ordersCount: number;
    sharePct: number;
  }>;
  breakdown: {
    webCount: number;
    manualCount: number;
    weekdayCount: number;
    weekendCount: number;
    statuses: {
      confirmed: number;
      pending: number;
      completed: number;
      cancelled: number;
    };
  };
  pendingQueue: Array<{
    id: number;
    code: string;
    date: string;
    startMinute: number;
    endMinute: number;
    guestsCount: number;
    grandTotal: number;
    clientName: string;
    clientPhone: string;
    clientRawPhone: string;
  }>;
  upcomingToday: Array<{
    id: number;
    code: string;
    date: string;
    startMinute: number;
    endMinute: number;
    guestsCount: number;
    status: string;
    grandTotal: number;
    clientName: string;
  }>;
}

export function DashboardView() {
  const [period, setPeriod] = useState<'week' | 'month' | 'all'>('month');
  const [chartMetric, setChartMetric] = useState<'occupancy' | 'revenue'>('occupancy');
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [hoveredBar, setHoveredBar] = useState<number | null>(null);
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/dashboard?period=${period}`, { cache: 'no-store' });
      const json = (await res.json()) as { success: boolean; data?: DashboardData };
      if (json.success && json.data) {
        setData(json.data);
      }
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadDashboard();
    }, 0);
    return () => clearTimeout(t);
  }, [loadDashboard]);

  const confirmPending = async (id: number, code: string) => {
    setConfirmingId(id);
    try {
      const res = await fetch(`/api/admin/bookings/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'confirm' }),
      });
      if (res.ok) {
        setToast(`Заявка #${code} подтверждена`);
        setTimeout(() => setToast(null), 3000);
        await loadDashboard();
      }
    } finally {
      setConfirmingId(null);
    }
  };

  const maxRevenue = Math.max(
    1000,
    ...(data?.dailyChart.map((d) => d.revenue) ?? [1000])
  );
  const activeBar =
    data && hoveredBar !== null ? data.dailyChart[hoveredBar] ?? null : null;

  const totalSourceCount = Math.max(
    1,
    (data?.breakdown.webCount ?? 0) + (data?.breakdown.manualCount ?? 0)
  );
  const webSharePct = Math.round(((data?.breakdown.webCount ?? 0) / totalSourceCount) * 100);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-sculpt text-3xl text-ink sm:text-4xl">Дашборд</h1>

        <div className="liquid-glass-subtle flex gap-1 rounded-full p-1">
          {[
            { id: 'week', label: 'Неделя' },
            { id: 'month', label: 'Месяц' },
            { id: 'all', label: 'Всё время' },
          ].map((p) => {
            const active = period === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setLoading(true);
                  setPeriod(p.id as 'week' | 'month' | 'all');
                }}
                className={`relative min-h-[36px] rounded-full px-3.5 text-xs font-medium transition ${
                  active ? 'font-semibold text-obsidian' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="dashboard-period"
                    transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                    className="btn-ember-cta absolute inset-0 rounded-full"
                  />
                )}
                <span className="relative z-10">{p.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {toast && (
        <div className="rounded-[14px] border border-emerald-muted/40 bg-emerald-muted/15 px-4 py-2.5 text-xs text-ink">
          {toast}
        </div>
      )}

      {loading && !data ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-28 animate-pulse rounded-[22px] bg-slate-dark" />
            ))}
          </div>
          <div className="h-56 animate-pulse rounded-[22px] bg-slate-dark" />
        </div>
      ) : data ? (
        <>
          {/* 4 Main KPI Cards */}
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
            <SpotlightCard tilt={false} className="cedar-panel rounded-[22px] p-4.5">
              <p className="text-[11px] text-ink-muted">Выручка (подтв.)</p>
              <SpringNumber
                value={data.kpis.confirmedRevenue}
                format={formatRub}
                className="mt-1.5 block text-xl font-semibold text-amber-bright sm:text-2xl"
              />
              <p className="mt-1 text-[11px] text-ink-dim tabular-nums">
                + {formatRub(data.kpis.projectedRevenue)} в ожидании
              </p>
            </SpotlightCard>

            <SpotlightCard tilt={false} className="cedar-panel rounded-[22px] p-4.5">
              <p className="text-[11px] text-ink-muted">Загрузка бани</p>
              <SpringNumber
                value={data.kpis.occupancyPercent}
                format={(v) => `${v}%`}
                className="mt-1.5 block text-xl font-semibold text-ink sm:text-2xl"
              />
              <p className="mt-1 text-[11px] text-ink-dim tabular-nums">
                {data.kpis.totalHoursWindow} ч забронировано в окне
              </p>
            </SpotlightCard>

            <SpotlightCard tilt={false} className="cedar-panel rounded-[22px] p-4.5">
              <p className="text-[11px] text-ink-muted">Средний чек</p>
              <SpringNumber
                value={data.kpis.avgCheck}
                format={formatRub}
                className="mt-1.5 block text-xl font-semibold text-ink sm:text-2xl"
              />
              <p className="mt-1 text-[11px] text-ink-dim tabular-nums">
                Доля допуслуг: {data.kpis.addonsRevenueSharePct}%
              </p>
            </SpotlightCard>

            <SpotlightCard tilt={false} className="cedar-panel rounded-[22px] p-4.5">
              <p className="text-[11px] text-ink-muted">Визиты и возвраты</p>
              <SpringNumber
                value={data.kpis.totalVisits}
                className="mt-1.5 block text-xl font-semibold text-ink sm:text-2xl"
              />
              <p className="mt-1 text-[11px] text-ink-dim tabular-nums">
                Повторных гостей: {data.kpis.repeatGuestsPct}%
              </p>
            </SpotlightCard>
          </div>

          {/* Interactive Dual-Mode Analytics Chart */}
          <div className="cedar-panel rounded-[22px] p-4.5 sm:p-5.5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-xs font-semibold text-ink">Динамика по дням</p>
                <div className="cedar-inset inline-flex gap-1 rounded-full p-0.5">
                  {[
                    { id: 'occupancy', label: 'Загрузка %' },
                    { id: 'revenue', label: 'Выручка ₽' },
                  ].map((m) => {
                    const active = chartMetric === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setChartMetric(m.id as 'occupancy' | 'revenue')}
                        className={`relative min-h-[28px] rounded-full px-3 text-[11px] font-medium transition ${
                          active ? 'text-obsidian font-semibold' : 'text-ink-muted hover:text-ink'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="dashboard-chart-metric"
                            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                            className="btn-ember-cta absolute inset-0 rounded-full"
                          />
                        )}
                        <span className="relative z-10">{m.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {activeBar ? (
                <div className="liquid-glass-subtle flex flex-wrap items-center gap-2.5 rounded-full px-3.5 py-1 text-[11px] tabular-nums">
                  <span className="font-semibold text-ink">{formatDateRu(activeBar.date)}</span>
                  <span className="text-ink-muted">
                    {activeBar.occupancyPct}% · {activeBar.hours} ч · {activeBar.bookingsCount} брон.
                  </span>
                  <span className="font-semibold text-amber-bright">
                    {formatRub(activeBar.revenue)}
                  </span>
                </div>
              ) : (
                <span className="text-[11px] text-ink-dim">Наведите на столбец для деталей</span>
              )}
            </div>

            <div className="overflow-x-auto" onMouseLeave={() => setHoveredBar(null)}>
              <svg
                viewBox={`0 0 ${Math.max(320, data.dailyChart.length * 56)} 146`}
                className="h-40 w-full min-w-[320px]"
                role="img"
                aria-label="График загрузки и выручки по дням"
              >
                <defs>
                  <linearGradient id="dashBarGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#F09A4E" />
                    <stop offset="100%" stopColor="#A8501B" />
                  </linearGradient>
                </defs>

                {data.dailyChart.map((bar, i) => {
                  const x = i * 56 + 12;
                  const ratio =
                    chartMetric === 'occupancy'
                      ? bar.occupancyPct / 100
                      : bar.revenue / maxRevenue;
                  const h = Math.max(8, Math.round(ratio * 88));
                  const y = 104 - h;
                  const isHovered = hoveredBar === i;

                  return (
                    <g
                      key={bar.date}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredBar(i)}
                      onClick={() => setHoveredBar(isHovered ? null : i)}
                      onTouchStart={() => setHoveredBar(i)}
                    >
                      <rect
                        x={x}
                        y={16}
                        width={32}
                        height={88}
                        rx={8}
                        fill="rgba(247, 240, 230, 0.04)"
                      />
                      <motion.rect
                        x={x}
                        width={32}
                        rx={8}
                        initial={{ y: 96, height: 8 }}
                        animate={{ y, height: h }}
                        transition={{
                          type: 'spring',
                          stiffness: 240,
                          damping: 26,
                          delay: i * 0.02,
                        }}
                        fill={
                          ratio > 0 ? 'url(#dashBarGrad)' : 'rgba(247, 240, 230, 0.12)'
                        }
                        opacity={hoveredBar === null || isHovered ? 1 : 0.45}
                      />
                      {ratio > 0 && (
                        <rect
                          x={x + 4}
                          y={y + 1}
                          width={24}
                          height={2}
                          rx={1}
                          fill="rgba(255, 244, 228, 0.58)"
                          opacity={hoveredBar === null || isHovered ? 1 : 0.3}
                        />
                      )}
                      <text
                        x={x + 16}
                        y={124}
                        textAnchor="middle"
                        fill={isHovered ? '#F09A4E' : '#B7A696'}
                        fontSize="10"
                        fontWeight={isHovered ? '600' : '400'}
                      >
                        {bar.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Operational Two-Column Section */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left: Pending Attention + Upcoming Visits */}
            <div className="space-y-5 lg:col-span-7">
              <div className="cedar-panel space-y-4 rounded-[22px] p-5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <h2 className="font-sculpt text-2xl text-ink">Требуют внимания</h2>
                    {data.kpis.pendingCount > 0 && (
                      <span className="rounded-full bg-ochre-muted/20 px-2.5 py-0.5 text-xs font-semibold text-ochre-muted tabular-nums">
                        {data.kpis.pendingCount}
                      </span>
                    )}
                  </div>
                  <Link
                    href="/admin/bookings"
                    className="inline-flex items-center gap-1 text-xs font-medium text-amber-bright transition hover:underline"
                  >
                    <span>Все заявки</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {data.pendingQueue.length === 0 ? (
                  <p className="cedar-inset p-4 text-xs text-ink-muted">
                    Новых неподтверждённых заявок сейчас нет.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {data.pendingQueue.map((item) => (
                      <div
                        key={item.id}
                        className="cedar-inset flex flex-wrap items-center justify-between gap-3 p-3.5"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-amber-bright">
                              #{item.code}
                            </span>
                            <span className="truncate text-sm font-semibold text-ink">
                              {item.clientName}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted tabular-nums">
                            <span>{formatRelativeDayLabel(item.date)}</span>
                            <span>
                              {minutesToTime(item.startMinute)}–{minutesToTime(item.endMinute)}
                            </span>
                            <span>
                              {item.guestsCount}{' '}
                              {pluralRu(item.guestsCount, ['гость', 'гостя', 'гостей'])}
                            </span>
                            <span className="font-semibold text-ink">
                              {formatRub(item.grandTotal)}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <a
                            href={`tel:${item.clientRawPhone}`}
                            aria-label={`Позвонить ${item.clientName}`}
                            className="liquid-glass-subtle flex h-9 w-9 items-center justify-center rounded-full text-ink-muted transition hover:text-amber-bright"
                          >
                            <Phone className="h-3.5 w-3.5" />
                          </a>
                          <button
                            type="button"
                            disabled={confirmingId === item.id}
                            onClick={() => confirmPending(item.id, item.code)}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-emerald-muted/45 bg-emerald-muted/20 px-3.5 text-xs font-semibold text-emerald-muted transition hover:bg-emerald-muted/30 disabled:opacity-50"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>Подтвердить</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="cedar-panel space-y-4 rounded-[22px] p-5">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-sculpt text-2xl text-ink">Ближайшие визиты</h2>
                  <Link
                    href="/admin/schedule"
                    className="inline-flex items-center gap-1 text-xs font-medium text-amber-bright transition hover:underline"
                  >
                    <CalendarDays className="h-3.5 w-3.5" />
                    <span>Шахматка</span>
                  </Link>
                </div>

                {data.upcomingToday.length === 0 ? (
                  <p className="cedar-inset p-4 text-xs text-ink-muted">
                    На сегодня и завтра записей пока нет.
                  </p>
                ) : (
                  <div className="divide-y divide-ink/10 border-t border-ink/10">
                    {data.upcomingToday.map((v) => (
                      <div
                        key={v.id}
                        className="flex items-center justify-between gap-3 py-3 text-xs"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Clock className="h-3.5 w-3.5 shrink-0 text-amber-bright" />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-ink">
                              {v.clientName}{' '}
                              <span className="font-mono font-normal text-ink-muted">
                                #{v.code}
                              </span>
                            </p>
                            <p className="text-[11px] text-ink-muted tabular-nums">
                              {formatRelativeDayLabel(v.date)} · {minutesToTime(v.startMinute)}–
                              {minutesToTime(v.endMinute)} · {v.guestsCount} г.
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 font-semibold text-ink tabular-nums">
                          {formatRub(v.grandTotal)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right: Top Addons & Demand Breakdown */}
            <div className="space-y-5 lg:col-span-5">
              <div className="cedar-panel space-y-4 rounded-[22px] p-5">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-amber-bright" />
                  <h2 className="font-sculpt text-2xl text-ink">Популярные допуслуги</h2>
                </div>

                {data.topAddons.length === 0 ? (
                  <p className="cedar-inset p-4 text-xs text-ink-muted">
                    Пока нет данных по допуслугам за выбранный период.
                  </p>
                ) : (
                  <div className="space-y-3.5">
                    {data.topAddons.map((addon) => (
                      <div key={addon.title} className="space-y-1.5 text-xs">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="truncate font-medium text-ink">{addon.title}</span>
                          <span className="shrink-0 font-semibold text-amber-bright tabular-nums">
                            {formatRub(addon.revenue)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink/8">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${Math.max(8, addon.sharePct)}%` }}
                              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                              className="h-full rounded-full bg-gradient-to-r from-amber to-amber-bright"
                            />
                          </div>
                          <span className="w-16 text-right text-[11px] text-ink-dim tabular-nums">
                            {addon.ordersCount} шт · {addon.sharePct}%
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="cedar-panel space-y-4 rounded-[22px] p-5">
                <h2 className="font-sculpt text-2xl text-ink">Структура спроса</h2>

                <div className="cedar-inset space-y-2.5 p-4 text-xs">
                  <div className="flex justify-between">
                    <span className="text-ink-muted">Онлайн-брони с сайта</span>
                    <span className="font-semibold text-ink tabular-nums">
                      {data.breakdown.webCount} ({webSharePct}%)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-muted">Ручные записи администратора</span>
                    <span className="font-semibold text-ink tabular-nums">
                      {data.breakdown.manualCount}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-ink/10">
                    <div
                      className="h-full rounded-full bg-amber-bright transition-all duration-500"
                      style={{ width: `${webSharePct}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="cedar-inset p-3.5">
                    <p className="text-[11px] text-ink-dim">Будние дни</p>
                    <p className="mt-1 text-lg font-semibold text-ink tabular-nums">
                      {data.breakdown.weekdayCount}
                    </p>
                  </div>
                  <div className="cedar-inset p-3.5">
                    <p className="text-[11px] text-ink-dim">Выходные (Сб–Вс)</p>
                    <p className="mt-1 text-lg font-semibold text-amber-bright tabular-nums">
                      {data.breakdown.weekendCount}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
