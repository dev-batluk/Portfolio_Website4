'use client';

import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarClock, Check, CheckCircle2, Phone, RefreshCw, X } from 'lucide-react';
import type { AddonSnapshotItem } from '@/db/schema';
import { formatDateRu, minutesToTime, pluralRu, todayIso } from '@/lib/dates';
import { formatRub } from '@/lib/format';
import type { DaySchedule } from '@/lib/slots';

interface AdminBookingItem {
  id: number;
  code: string;
  clientId: number;
  clientName: string;
  clientPhone: string;
  clientRawPhone: string;
  date: string;
  startMinute: number;
  endMinute: number;
  bufferEndMinute: number;
  guestsCount: number;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'rejected';
  source: 'web' | 'admin_manual';
  grandTotal: number;
  discountTotal: number;
  promoCode: string | null;
  addonsSnapshot: AddonSnapshotItem[];
  comment: string;
  adminNotes: string;
  createdAt: string;
}

const FILTERS = [
  { id: 'pending', label: 'Новые' },
  { id: 'confirmed', label: 'Подтверждённые' },
  { id: 'all', label: 'Все' },
  { id: 'archive', label: 'Архив' },
] as const;

const STATUS_BADGES: Record<AdminBookingItem['status'], { label: string; cls: string }> = {
  pending: { label: 'Новая', cls: 'border-ochre-muted/40 bg-ochre-muted/15 text-ochre-muted' },
  confirmed: {
    label: 'Подтверждена',
    cls: 'border-emerald-muted/40 bg-emerald-muted/15 text-emerald-muted',
  },
  completed: { label: 'Завершена', cls: 'border-ink/20 bg-ink/10 text-ink-muted' },
  rejected: { label: 'Отклонена', cls: 'border-terracotta/40 bg-terracotta/15 text-terracotta' },
  cancelled: { label: 'Отменена', cls: 'border-terracotta/40 bg-terracotta/15 text-terracotta' },
};

export function BookingsView() {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['id']>('pending');
  const [bookings, setBookings] = useState<AdminBookingItem[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Reschedule drawer state
  const [rescheduleTarget, setRescheduleTarget] = useState<AdminBookingItem | null>(null);
  const [newDate, setNewDate] = useState(todayIso());
  const [newStartMinute, setNewStartMinute] = useState<number | null>(null);
  const [newDuration, setNewDuration] = useState(3);
  const [daySlots, setDaySlots] = useState<DaySchedule | null>(null);
  const [rescheduleErr, setRescheduleErr] = useState<string | null>(null);

  const loadBookings = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/bookings?status=${filter}`, { cache: 'no-store' });
      const json = (await res.json()) as {
        success: boolean;
        data?: { bookings: AdminBookingItem[]; pendingCount: number };
      };
      if (json.success && json.data) {
        setBookings(json.data.bookings);
        setPendingCount(json.data.pendingCount);
      }
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    const initial = setTimeout(() => {
      void loadBookings();
    }, 0);
    const timer = setInterval(loadBookings, 10000);
    return () => {
      clearTimeout(initial);
      clearInterval(timer);
    };
  }, [loadBookings]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const runAction = async (
    id: number,
    action: 'confirm' | 'reject' | 'complete' | 'cancel',
    successMsg: string
  ) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/bookings/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      if (res.ok) {
        showToast(successMsg);
        await loadBookings();
      }
    } finally {
      setBusyId(null);
    }
  };

  const openReschedule = async (item: AdminBookingItem) => {
    setRescheduleTarget(item);
    setNewDate(item.date);
    setNewStartMinute(item.startMinute);
    setNewDuration(Math.max(1, Math.round((item.endMinute - item.startMinute) / 60)));
    setRescheduleErr(null);
  };

  useEffect(() => {
    if (!rescheduleTarget) return;
    fetch(`/api/availability/${newDate}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((json: { success: boolean; data?: DaySchedule }) => {
        if (json.success && json.data) {
          setDaySlots(json.data);
          const first = json.data.hours.find((h) => h.canStart);
          if (first) setNewStartMinute(first.startMinute);
        }
      })
      .catch(() => {});
  }, [rescheduleTarget, newDate]);

  const submitReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget || newStartMinute === null) return;
    setRescheduleErr(null);
    setBusyId(rescheduleTarget.id);
    try {
      const res = await fetch(`/api/admin/bookings/${rescheduleTarget.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'reschedule',
          date: newDate,
          startMinute: newStartMinute,
          durationHours: newDuration,
        }),
      });
      const json = (await res.json()) as {
        success: boolean;
        error?: { message: string };
      };
      if (!res.ok || !json.success) {
        setRescheduleErr(json.error?.message || 'Выбранное время занято.');
        return;
      }
      setRescheduleTarget(null);
      showToast('Бронь перенесена');
      await loadBookings();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-sculpt text-3xl text-ink sm:text-4xl">
          Заявки{' '}
          {pendingCount > 0 && (
            <span className="text-amber-bright tabular-nums">({pendingCount})</span>
          )}
        </h1>

        <button
          type="button"
          onClick={loadBookings}
          className="liquid-glass-subtle inline-flex min-h-[40px] items-center gap-2 rounded-full px-4 text-xs text-ink-muted transition hover:border-amber/40 hover:text-ink"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Обновить
        </button>
      </div>

      {/* Filters */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map((f) => {
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setLoading(true);
                setFilter(f.id);
              }}
              className={`relative min-h-[38px] shrink-0 rounded-full border px-3 text-xs font-medium transition sm:min-h-[40px] sm:px-4 ${
                active
                  ? 'border-amber/70 text-obsidian font-semibold'
                  : 'border-ink/12 bg-slate-dark/70 text-ink-muted hover:text-ink'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="admin-bookings-filter"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="btn-ember-cta absolute inset-0 rounded-full"
                />
              )}
              <span className="relative z-10 tabular-nums">
                {f.label}
                {f.id === 'pending' && pendingCount > 0 ? ` · ${pendingCount}` : ''}
              </span>
            </button>
          );
        })}
      </div>

      {toast && (
        <div className="rounded-[14px] border border-emerald-muted/40 bg-emerald-muted/15 px-4 py-2.5 text-xs text-ink">
          {toast}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-36 animate-pulse rounded-[22px] bg-slate-dark" />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="cedar-panel rounded-[22px] p-10 text-center text-sm text-ink-muted">
          В этой категории пока нет заявок.
        </div>
      ) : (
        <div className="space-y-4">
          <AnimatePresence mode="popLayout">
            {bookings.map((b) => {
              const dur = Math.round((b.endMinute - b.startMinute) / 60);
              const badge = STATUS_BADGES[b.status];
              const isBusy = busyId === b.id;

              return (
                <motion.article
                  key={b.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className="cedar-panel space-y-4 p-4 sm:p-5.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-amber-bright">
                          #{b.code}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-medium uppercase ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                        {b.source === 'admin_manual' && (
                          <span className="rounded-full border border-ink/15 px-2.5 py-0.5 text-[10px] text-ink-dim">
                            Ручная
                          </span>
                        )}
                      </div>
                      <h2 className="mt-1.5 text-base font-semibold text-ink sm:text-lg">
                        {b.clientName}
                      </h2>
                      <a
                        href={`tel:${b.clientRawPhone}`}
                        className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-ink-muted tabular-nums hover:text-amber-bright"
                      >
                        <Phone className="h-3 w-3" />
                        {b.clientPhone}
                      </a>
                    </div>

                    <div className="text-right">
                      <p className="text-lg font-semibold text-ink tabular-nums">
                        {formatRub(b.grandTotal)}
                      </p>
                      {b.promoCode && (
                        <p className="text-[11px] text-emerald-muted tabular-nums">
                          Промо <span className="font-mono">{b.promoCode}</span> (−
                          {formatRub(b.discountTotal)})
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="cedar-inset grid grid-cols-2 gap-3 p-3.5 text-xs sm:grid-cols-4">
                    <div>
                      <p className="text-[11px] text-ink-dim">Дата</p>
                      <p className="mt-0.5 font-medium text-ink">{formatDateRu(b.date)}</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-ink-dim">Время</p>
                      <p className="mt-0.5 font-medium text-ink tabular-nums">
                        {minutesToTime(b.startMinute)}–{minutesToTime(b.endMinute)}{' '}
                        <span className="text-ink-muted">({dur}ч)</span>
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-ink-dim">Гости</p>
                      <p className="mt-0.5 font-medium text-ink tabular-nums">
                        {b.guestsCount} {pluralRu(b.guestsCount, ['гость', 'гостя', 'гостей'])}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-ink-dim">Допы</p>
                      <p className="mt-0.5 truncate text-ink-muted">
                        {b.addonsSnapshot.length > 0
                          ? b.addonsSnapshot.map((a) => a.title).join(', ')
                          : 'Без допуслуг'}
                      </p>
                    </div>
                  </div>

                  {b.comment && (
                    <p className="rounded-[14px] border border-ink/10 bg-obsidian/45 px-3.5 py-2.5 text-xs text-ink-muted">
                      «{b.comment}»
                    </p>
                  )}

                  {/* 1-tap management actions */}
                  {(b.status === 'pending' || b.status === 'confirmed') && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {b.status === 'pending' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            runAction(b.id, 'confirm', `Заявка #${b.code} подтверждена`)
                          }
                          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-emerald-muted/45 bg-emerald-muted/20 px-4 text-xs font-semibold text-emerald-muted transition hover:bg-emerald-muted/30 disabled:opacity-50"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Подтвердить
                        </button>
                      )}

                      {b.status === 'confirmed' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            runAction(b.id, 'complete', `Визит #${b.code} завершён`)
                          }
                          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-emerald-muted/35 bg-emerald-muted/15 px-4 text-xs font-medium text-emerald-muted transition hover:bg-emerald-muted/25 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Завершить
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => openReschedule(b)}
                        className="liquid-glass-subtle inline-flex min-h-[42px] items-center gap-1.5 rounded-full px-4 text-xs font-medium text-ink transition hover:border-amber/50 disabled:opacity-50"
                      >
                        <CalendarClock className="h-3.5 w-3.5 text-amber-bright" />
                        Перенести
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          runAction(
                            b.id,
                            b.status === 'pending' ? 'reject' : 'cancel',
                            `Слот #${b.code} освобождён`
                          )
                        }
                        className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-terracotta/40 bg-terracotta/12 px-4 text-xs font-medium text-terracotta transition hover:bg-terracotta/20 disabled:opacity-50"
                      >
                        <X className="h-3.5 w-3.5" />
                        {b.status === 'pending' ? 'Отклонить' : 'Отменить'}
                      </button>
                    </div>
                  )}
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {/* Reschedule Bottom Sheet / Modal */}
      <AnimatePresence>
        {rescheduleTarget && (
          <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setRescheduleTarget(null)}
              className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            />
            <motion.form
              onSubmit={submitReschedule}
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              className="liquid-glass-sheet relative z-10 w-full max-w-md space-y-4 rounded-t-[26px] p-6 sm:rounded-[22px]"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-sculpt text-2xl text-ink">
                  Перенос <span className="font-mono text-lg text-amber-bright">#{rescheduleTarget.code}</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setRescheduleTarget(null)}
                  className="liquid-glass-subtle flex h-9 w-9 items-center justify-center rounded-full text-ink-muted"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div>
                <label className="mb-1 block text-xs text-ink-muted">Новая дата</label>
                <input
                  type="date"
                  value={newDate}
                  min={todayIso()}
                  onChange={(e) => setNewDate(e.target.value)}
                  className="min-h-[44px] w-full rounded-[14px] border border-ink/15 bg-obsidian/70 px-3.5 text-sm text-ink focus:border-amber focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs text-ink-muted">Свободное время старта</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {daySlots?.hours
                    .filter((h) => h.canStart)
                    .map((h) => (
                      <button
                        key={h.hour}
                        type="button"
                        onClick={() => setNewStartMinute(h.startMinute)}
                        className={`min-h-[38px] rounded-[12px] border text-xs tabular-nums transition ${
                          newStartMinute === h.startMinute
                            ? 'border-amber bg-amber font-semibold text-obsidian'
                            : 'border-ink/12 bg-obsidian/60 text-ink hover:border-amber/40'
                        }`}
                      >
                        {h.label}
                      </button>
                    ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs text-ink-muted">Длительность (ч)</label>
                <input
                  type="number"
                  min={1}
                  max={8}
                  value={newDuration}
                  onChange={(e) => setNewDuration(Number(e.target.value))}
                  className="min-h-[44px] w-full rounded-[14px] border border-ink/15 bg-obsidian/70 px-3.5 text-sm text-ink tabular-nums focus:border-amber focus:outline-none"
                />
              </div>

              {rescheduleErr && <p className="text-xs text-terracotta">{rescheduleErr}</p>}

              <button
                type="submit"
                disabled={busyId === rescheduleTarget.id}
                className="btn-ember-cta min-h-[48px] w-full rounded-full text-sm font-semibold"
              >
                Сохранить перенос
              </button>
            </motion.form>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
