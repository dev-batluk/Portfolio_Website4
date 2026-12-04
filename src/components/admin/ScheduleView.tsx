'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Lock, Plus, Trash2, UserPlus, X } from 'lucide-react';
import type { AddonSnapshotItem, BlockedSlotRow, SettingsRow } from '@/db/schema';
import { addDays, formatDateRu, formatShortDateRu, minutesToTime, todayIso } from '@/lib/dates';
import { formatPhoneInputMask, formatRub } from '@/lib/format';
import type { DaySchedule } from '@/lib/slots';

interface ScheduleBooking {
  id: number;
  code: string;
  clientName: string;
  clientPhone: string;
  date: string;
  startMinute: number;
  endMinute: number;
  bufferEndMinute: number;
  guestsCount: number;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'rejected';
  grandTotal: number;
  comment: string;
  addonsSnapshot?: AddonSnapshotItem[];
}

interface ScheduleDay extends DaySchedule {
  bookings: ScheduleBooking[];
  blocks: BlockedSlotRow[];
}

export function ScheduleView() {
  const [startDate, setStartDate] = useState(todayIso());
  const [selectedMobileDate, setSelectedMobileDate] = useState(todayIso());
  const [days, setDays] = useState<ScheduleDay[]>([]);
  const [settings, setSettings] = useState<SettingsRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [hoveredBookingKey, setHoveredBookingKey] = useState<string | null>(null);

  // 2-tap creation sheet state
  const [slotModal, setSlotModal] = useState<{ date: string; startMinute: number } | null>(null);
  const [modalMode, setModalMode] = useState<'booking' | 'block'>('booking');
  const [manualName, setManualName] = useState('');
  const [manualPhone, setManualPhone] = useState('+7');
  const [manualDuration, setManualDuration] = useState(3);
  const [manualGuests, setManualGuests] = useState(4);
  const [manualComment, setManualComment] = useState('');
  const [blockDuration, setBlockDuration] = useState(2);
  const [blockReason, setBlockReason] = useState('Уборка и протопка каменки');
  const [modalErr, setModalErr] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Inspect existing booking/block
  const [inspectBooking, setInspectBooking] = useState<ScheduleBooking | null>(null);

  const loadSchedule = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/schedule?startDate=${startDate}&days=7`, {
        cache: 'no-store',
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: { settings: SettingsRow; days: ScheduleDay[] };
      };
      if (json.success && json.data) {
        setSettings(json.data.settings);
        setDays(json.data.days);
        if (!json.data.days.some((d) => d.date === selectedMobileDate) && json.data.days[0]) {
          setSelectedMobileDate(json.data.days[0].date);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [startDate, selectedMobileDate]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadSchedule();
    }, 0);
    return () => clearTimeout(t);
  }, [loadSchedule]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const openFreeHour = (date: string, startMinute: number) => {
    setSlotModal({ date, startMinute });
    setModalMode('booking');
    setManualDuration(settings?.minDurationHours ?? 3);
    setBlockDuration(2);
    setModalErr(null);
  };

  const submitManualOrBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slotModal) return;
    setModalErr(null);
    setSubmitting(true);

    try {
      if (modalMode === 'booking') {
        const res = await fetch('/api/admin/bookings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            date: slotModal.date,
            startMinute: slotModal.startMinute,
            durationHours: manualDuration,
            guestsCount: manualGuests,
            name: manualName.trim(),
            phone: manualPhone,
            comment: manualComment.trim(),
          }),
        });
        const json = (await res.json()) as { success: boolean; error?: { message: string } };
        if (!res.ok || !json.success) {
          setModalErr(json.error?.message || 'Ошибка создания брони.');
          return;
        }
        setManualName('');
        setManualPhone('+7');
        setManualComment('');
        setSlotModal(null);
        showToast('Ручная бронь добавлена в расписание');
      } else {
        const res = await fetch('/api/admin/blocks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            date: slotModal.date,
            startMinute: slotModal.startMinute,
            durationHours: blockDuration,
            reason: blockReason.trim(),
          }),
        });
        const json = (await res.json()) as { success: boolean; error?: { message: string } };
        if (!res.ok || !json.success) {
          setModalErr(json.error?.message || 'Не удалось закрыть часы.');
          return;
        }
        setSlotModal(null);
        showToast('Часы заблокированы');
      }
      await loadSchedule();
    } finally {
      setSubmitting(false);
    }
  };

  const removeBlock = async (blockId: number) => {
    await fetch(`/api/admin/blocks/${blockId}`, { method: 'DELETE' });
    showToast('Блокировка снята');
    await loadSchedule();
  };

  const quickUpdateBooking = async (id: number, action: 'confirm' | 'reject' | 'cancel') => {
    await fetch(`/api/admin/bookings/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    setInspectBooking(null);
    showToast(action === 'confirm' ? 'Подтверждено' : 'Слот освобождён');
    await loadSchedule();
  };

  const mobileDay = days.find((d) => d.date === selectedMobileDate) ?? days[0] ?? null;
  const visibleDays = days.slice(0, 5);
  const hourRows = visibleDays[0]?.hours ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-sculpt text-3xl text-ink sm:text-4xl">Шахматка</h1>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setStartDate((d) => addDays(d, -5))}
            aria-label="Предыдущие дни"
            className="liquid-glass-subtle flex h-10 w-10 items-center justify-center rounded-full text-ink-muted transition hover:border-amber/40 hover:text-ink"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setStartDate(todayIso())}
            className="liquid-glass-subtle min-h-[40px] rounded-full px-4 text-xs font-medium text-ink transition hover:border-amber/40"
          >
            Сегодня
          </button>
          <button
            type="button"
            onClick={() => setStartDate((d) => addDays(d, 5))}
            aria-label="Следующие дни"
            className="liquid-glass-subtle flex h-10 w-10 items-center justify-center rounded-full text-ink-muted transition hover:border-amber/40 hover:text-ink"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-4 text-xs text-ink-muted">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-muted" /> Подтверждена
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-ochre-muted" /> Ожидает
        </span>
        <span className="flex items-center gap-1.5">
          <span className="buffer-hatch h-2.5 w-2.5 rounded-full border border-ink/25" /> Уборка
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-terracotta" /> Закрыто
        </span>
      </div>

      {toast && (
        <div className="rounded-[14px] border border-emerald-muted/40 bg-emerald-muted/15 px-4 py-2.5 text-xs text-ink">
          {toast}
        </div>
      )}

      {loading ? (
        <div className="h-96 animate-pulse rounded-[22px] bg-slate-dark" />
      ) : (
        <>
          {/* MOBILE: Date ribbon + vertical hourly timeline */}
          <div className="space-y-4 lg:hidden">
            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
              {days.map((d) => {
                const active = d.date === mobileDay?.date;
                return (
                  <button
                    key={d.date}
                    type="button"
                    onClick={() => setSelectedMobileDate(d.date)}
                    className={`min-h-[54px] shrink-0 rounded-[16px] border px-3.5 py-2 text-left transition ${
                      active
                        ? 'border-amber/70 bg-amber/20 text-ink shadow-[0_0_18px_rgba(222,122,53,0.22)]'
                        : 'border-ink/10 bg-slate-dark/70 text-ink-muted'
                    }`}
                  >
                    <p className="text-xs font-semibold tabular-nums">
                      {formatShortDateRu(d.date)}
                    </p>
                    <p className="text-[11px] text-ink-dim tabular-nums">
                      {d.bookings.length} брон. · {formatRub(d.hourlyRate)}
                    </p>
                  </button>
                );
              })}
            </div>

            {mobileDay && (
              <div className="space-y-2">
                {mobileDay.hours.map((cell) => {
                  const booking = cell.bookingId
                    ? mobileDay.bookings.find((b) => b.id === cell.bookingId)
                    : undefined;
                  const block = cell.blockId
                    ? mobileDay.blocks.find((bl) => bl.id === cell.blockId)
                    : undefined;

                  if (cell.status === 'booked' && booking) {
                    const isConf = booking.status === 'confirmed';
                    return (
                      <button
                        key={cell.hour}
                        type="button"
                        onClick={() => setInspectBooking(booking)}
                        className={`flex min-h-[56px] w-full items-center justify-between rounded-[14px] border px-4 py-2.5 text-left ${
                          isConf
                            ? 'border-emerald-muted/35 bg-emerald-muted/14'
                            : 'border-ochre-muted/40 bg-ochre-muted/16'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="text-xs font-semibold text-ink tabular-nums">
                            {cell.label}
                          </span>
                          <div>
                            <p className="text-xs font-medium text-ink">
                              {booking.clientName} ·{' '}
                              <span className="font-mono text-amber-bright">#{booking.code}</span>
                            </p>
                            <p className="text-[11px] text-ink-muted tabular-nums">
                              {minutesToTime(booking.startMinute)}–{minutesToTime(booking.endMinute)}{' '}
                              · {booking.guestsCount} г.
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-semibold text-ink tabular-nums">
                          {formatRub(booking.grandTotal)}
                        </span>
                      </button>
                    );
                  }

                  if (cell.status === 'buffer') {
                    return (
                      <div
                        key={cell.hour}
                        className="buffer-hatch flex min-h-[44px] items-center justify-between rounded-[14px] border border-ink/8 bg-obsidian/45 px-4 text-xs text-ink-dim"
                      >
                        <span className="tabular-nums">{cell.label}</span>
                        <span>Техническая уборка после визита</span>
                      </div>
                    );
                  }

                  if (cell.status === 'blocked' && block) {
                    return (
                      <div
                        key={cell.hour}
                        className="flex min-h-[48px] items-center justify-between rounded-[14px] border border-terracotta/35 bg-terracotta/12 px-4 text-xs"
                      >
                        <div>
                          <span className="mr-2 font-medium text-terracotta tabular-nums">
                            {cell.label}
                          </span>
                          <span className="text-ink">{block.reason}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeBlock(block.id)}
                          aria-label="Снять блокировку"
                          className="p-2 text-terracotta"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    );
                  }

                  return (
                    <button
                      key={cell.hour}
                      type="button"
                      onClick={() => openFreeHour(mobileDay.date, cell.startMinute)}
                      className="flex min-h-[48px] w-full items-center justify-between rounded-[14px] border border-ink/10 bg-slate-dark/60 px-4 text-xs text-ink-muted transition hover:border-amber/50 hover:text-ink"
                    >
                      <span className="text-ink tabular-nums">{cell.label}</span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-amber-bright">
                        <Plus className="h-3.5 w-3.5" /> Бронь / Блок
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* DESKTOP: Unified 5-column hourly matrix with merged multi-hour blocks + hover preview */}
          <div className="cedar-panel hidden rounded-[22px] p-5 lg:block">
            <div
              className="grid grid-cols-[68px_repeat(5,minmax(0,1fr))] gap-2"
              style={{
                gridTemplateRows: `auto repeat(${Math.max(1, hourRows.length)}, minmax(48px, auto))`,
              }}
            >
              {/* Column Headers (Row 1) */}
              <div style={{ gridColumn: 1, gridRow: 1 }} />
              {visibleDays.map((d, dayIdx) => (
                <div
                  key={d.date}
                  style={{ gridColumn: dayIdx + 2, gridRow: 1 }}
                  className="cedar-inset p-2.5 text-center"
                >
                  <p className="text-xs font-semibold text-ink tabular-nums">
                    {formatShortDateRu(d.date)}
                  </p>
                  <p className="text-[11px] font-medium text-amber-bright tabular-nums">
                    {formatRub(d.hourlyRate)}/ч
                  </p>
                </div>
              ))}

              {/* Left Hour Axis Labels */}
              {hourRows.map((hTemplate, rowIdx) => (
                <div
                  key={`axis-${hTemplate.hour}`}
                  style={{ gridColumn: 1, gridRow: rowIdx + 2 }}
                  className="flex items-center justify-center text-xs font-medium text-ink-dim tabular-nums"
                >
                  {hTemplate.label}
                </div>
              ))}

              {/* Day Columns with Unified Multi-Hour Spans */}
              {visibleDays.map((d, dayIdx) => {
                const cells: React.ReactNode[] = [];
                let rowIdx = 0;

                while (rowIdx < d.hours.length) {
                  const cell = d.hours[rowIdx]!;
                  const gridCol = dayIdx + 2;
                  const gridRowStart = rowIdx + 2;

                  if (cell.status === 'booked' && cell.bookingId) {
                    const booking = d.bookings.find((b) => b.id === cell.bookingId);
                    let spanHours = 1;
                    while (
                      rowIdx + spanHours < d.hours.length &&
                      d.hours[rowIdx + spanHours]?.status === 'booked' &&
                      d.hours[rowIdx + spanHours]?.bookingId === cell.bookingId
                    ) {
                      spanHours++;
                    }

                    if (booking) {
                      const isConf = booking.status === 'confirmed';
                      const hoverKey = `${d.date}-${booking.id}`;
                      const showPreview = hoveredBookingKey === hoverKey;
                      const alignRight = dayIdx >= 3;
                      const showAbove = rowIdx > Math.floor(d.hours.length / 2);

                      cells.push(
                        <div
                          key={`bk-${d.date}-${booking.id}-${rowIdx}`}
                          style={{
                            gridColumn: gridCol,
                            gridRow: `${gridRowStart} / span ${spanHours}`,
                          }}
                          onMouseEnter={() => setHoveredBookingKey(hoverKey)}
                          onMouseLeave={() => setHoveredBookingKey(null)}
                          className="relative h-full"
                        >
                          <button
                            type="button"
                            onClick={() => setInspectBooking(booking)}
                            className={`flex h-full w-full flex-col justify-between rounded-[14px] border p-2.5 text-left transition hover:brightness-110 ${
                              isConf
                                ? 'border-emerald-muted/40 bg-emerald-muted/16 text-ink shadow-[inset_0_1px_0_rgba(247,240,230,0.12)]'
                                : 'border-ochre-muted/50 bg-ochre-muted/18 text-ink shadow-[inset_0_1px_0_rgba(247,240,230,0.12)]'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-ink">
                                {booking.clientName}
                              </p>
                              <p className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
                                {minutesToTime(booking.startMinute)}–
                                {minutesToTime(booking.endMinute)} · {booking.guestsCount} г.
                              </p>
                            </div>
                            <div className="mt-1 flex items-center justify-between gap-1.5 text-[11px]">
                              <span className="shrink-0 whitespace-nowrap font-mono text-amber-bright">
                                #{booking.code}
                              </span>
                              <span className="shrink-0 whitespace-nowrap font-semibold text-ink tabular-nums">
                                {formatRub(booking.grandTotal)}
                              </span>
                            </div>
                          </button>

                          {/* Quick Hover Preview Popover */}
                          <AnimatePresence>
                            {showPreview && (
                              <motion.div
                                initial={{ opacity: 0, y: showAbove ? 4 : -4, scale: 0.97 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: showAbove ? 4 : -4, scale: 0.97 }}
                                transition={{ duration: 0.16 }}
                                className={`liquid-glass pointer-events-none absolute z-30 w-64 rounded-[16px] p-3.5 text-xs ${
                                  alignRight ? 'right-0' : 'left-0'
                                } ${showAbove ? 'bottom-full mb-2' : 'top-full mt-2'}`}
                              >
                                <div className="flex items-center justify-between border-b border-ink/10 pb-2">
                                  <span className="font-semibold text-ink">
                                    {booking.clientName}
                                  </span>
                                  <span className="font-mono text-[11px] text-amber-bright">
                                    #{booking.code}
                                  </span>
                                </div>
                                <div className="mt-2 space-y-1.5 text-[11px] text-ink-muted">
                                  <p className="text-ink tabular-nums">{booking.clientPhone}</p>
                                  {booking.addonsSnapshot && booking.addonsSnapshot.length > 0 && (
                                    <p>
                                      Допы:{' '}
                                      <span className="text-ink">
                                        {booking.addonsSnapshot
                                          .map((a) =>
                                            a.quantity > 1 ? `${a.title} ×${a.quantity}` : a.title
                                          )
                                          .join(', ')}
                                      </span>
                                    </p>
                                  )}
                                  {booking.comment && (
                                    <p className="italic text-amber-bright/90">
                                      «{booking.comment}»
                                    </p>
                                  )}
                                  <p className="pt-1 font-semibold text-amber-bright tabular-nums">
                                    Итого: {formatRub(booking.grandTotal)}
                                  </p>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      );
                      rowIdx += spanHours;
                      continue;
                    }
                  }

                  if (cell.status === 'buffer') {
                    cells.push(
                      <div
                        key={`buf-${d.date}-${cell.hour}`}
                        style={{ gridColumn: gridCol, gridRow: gridRowStart }}
                        className="buffer-hatch flex min-h-[48px] items-center justify-center rounded-[12px] border border-ink/8 bg-obsidian/45 text-[11px] text-ink-dim"
                      >
                        Уборка
                      </div>
                    );
                    rowIdx++;
                    continue;
                  }

                  if (cell.status === 'blocked' && cell.blockId) {
                    const block = d.blocks.find((bl) => bl.id === cell.blockId);
                    let spanHours = 1;
                    while (
                      rowIdx + spanHours < d.hours.length &&
                      d.hours[rowIdx + spanHours]?.status === 'blocked' &&
                      d.hours[rowIdx + spanHours]?.blockId === cell.blockId
                    ) {
                      spanHours++;
                    }
                    cells.push(
                      <div
                        key={`blk-${d.date}-${cell.blockId}-${rowIdx}`}
                        style={{
                          gridColumn: gridCol,
                          gridRow: `${gridRowStart} / span ${spanHours}`,
                        }}
                        className="flex h-full min-h-[48px] items-center justify-between gap-1.5 rounded-[12px] border border-terracotta/35 bg-terracotta/14 px-2.5 py-2 text-[11px]"
                      >
                        <span className="line-clamp-2 text-ink">
                          {block?.reason ?? 'Закрыто'}
                        </span>
                        {block && (
                          <button
                            type="button"
                            onClick={() => removeBlock(block.id)}
                            title="Снять блокировку"
                            className="shrink-0 text-terracotta hover:text-ink"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    );
                    rowIdx += spanHours;
                    continue;
                  }

                  cells.push(
                    <button
                      key={`free-${d.date}-${cell.hour}`}
                      type="button"
                      style={{ gridColumn: gridCol, gridRow: gridRowStart }}
                      onClick={() => openFreeHour(d.date, cell.startMinute)}
                      className="group flex min-h-[48px] items-center justify-center rounded-[12px] border border-ink/8 bg-obsidian/45 text-[11px] text-ink-dim transition hover:border-amber/50 hover:bg-amber/12 hover:text-amber-bright"
                    >
                      <span className="opacity-0 transition group-hover:opacity-100">
                        + Добавить
                      </span>
                    </button>
                  );
                  rowIdx++;
                }

                return <React.Fragment key={d.date}>{cells}</React.Fragment>;
              })}
            </div>
          </div>
        </>
      )}

      {/* 2-TAP CREATE SHEET (Manual Booking OR Technical Block) */}
      <AnimatePresence>
        {slotModal && (
          <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSlotModal(null)}
              className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            />
            <motion.form
              onSubmit={submitManualOrBlock}
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              className="liquid-glass-sheet relative z-10 w-full max-w-md space-y-4 rounded-t-[26px] p-6 sm:rounded-[22px]"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-amber-bright tabular-nums">
                    {formatDateRu(slotModal.date)} · с {minutesToTime(slotModal.startMinute)}
                  </p>
                  <h3 className="font-sculpt text-2xl text-ink sm:text-3xl">Действие со слотом</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSlotModal(null)}
                  className="liquid-glass-subtle flex h-9 w-9 items-center justify-center rounded-full text-ink-muted"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="cedar-inset grid grid-cols-2 gap-1.5 rounded-full p-1">
                <button
                  type="button"
                  onClick={() => setModalMode('booking')}
                  className={`relative flex min-h-[38px] items-center justify-center gap-1.5 rounded-full text-xs font-medium transition ${
                    modalMode === 'booking' ? 'font-semibold text-obsidian' : 'text-ink-muted'
                  }`}
                >
                  {modalMode === 'booking' && (
                    <motion.span
                      layoutId="admin-slot-mode"
                      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                      className="btn-ember-cta absolute inset-0 rounded-full"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-1.5">
                    <UserPlus className="h-3.5 w-3.5" />
                    Ручная бронь
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setModalMode('block')}
                  className={`relative flex min-h-[38px] items-center justify-center gap-1.5 rounded-full text-xs font-medium transition ${
                    modalMode === 'block' ? 'font-semibold text-ink' : 'text-ink-muted'
                  }`}
                >
                  {modalMode === 'block' && (
                    <motion.span
                      layoutId="admin-slot-mode"
                      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                      className="absolute inset-0 rounded-full bg-terracotta"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-1.5">
                    <Lock className="h-3.5 w-3.5" />
                    Закрыть часы
                  </span>
                </button>
              </div>

              {modalMode === 'booking' ? (
                <div className="space-y-3">
                  <input
                    required
                    placeholder="Имя гостя"
                    value={manualName}
                    onChange={(e) => setManualName(e.target.value)}
                    className="min-h-[44px] w-full rounded-[14px] border border-ink/15 bg-obsidian/70 px-3.5 text-sm text-ink focus:border-amber focus:outline-none"
                  />
                  <input
                    required
                    type="tel"
                    placeholder="+7 (913) 000-00-00"
                    value={manualPhone}
                    onChange={(e) => setManualPhone(formatPhoneInputMask(e.target.value))}
                    className="min-h-[44px] w-full rounded-[14px] border border-ink/15 bg-obsidian/70 px-3.5 text-sm text-ink tabular-nums focus:border-amber focus:outline-none"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-[11px] text-ink-muted">Часов</label>
                      <input
                        type="number"
                        min={1}
                        max={8}
                        value={manualDuration}
                        onChange={(e) => setManualDuration(Number(e.target.value))}
                        className="min-h-[44px] w-full rounded-[14px] border border-ink/15 bg-obsidian/70 px-3.5 text-sm text-ink tabular-nums focus:border-amber focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-ink-muted">Гостей</label>
                      <input
                        type="number"
                        min={1}
                        max={settings?.maxGuests ?? 12}
                        value={manualGuests}
                        onChange={(e) => setManualGuests(Number(e.target.value))}
                        className="min-h-[44px] w-full rounded-[14px] border border-ink/15 bg-obsidian/70 px-3.5 text-sm text-ink tabular-nums focus:border-amber focus:outline-none"
                      />
                    </div>
                  </div>
                  <input
                    placeholder="Комментарий (опционально)"
                    value={manualComment}
                    onChange={(e) => setManualComment(e.target.value)}
                    className="min-h-[44px] w-full rounded-[14px] border border-ink/15 bg-obsidian/70 px-3.5 text-sm text-ink focus:border-amber focus:outline-none"
                  />
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="mb-1 block text-[11px] text-ink-muted">
                      Длительность блокировки (ч)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={14}
                      value={blockDuration}
                      onChange={(e) => setBlockDuration(Number(e.target.value))}
                      className="min-h-[44px] w-full rounded-[14px] border border-ink/15 bg-obsidian/70 px-3.5 text-sm text-ink tabular-nums focus:border-amber focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-ink-muted">Причина</label>
                    <input
                      required
                      value={blockReason}
                      onChange={(e) => setBlockReason(e.target.value)}
                      className="min-h-[44px] w-full rounded-[14px] border border-ink/15 bg-obsidian/70 px-3.5 text-sm text-ink focus:border-amber focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {modalErr && <p className="text-xs text-terracotta">{modalErr}</p>}

              <button
                type="submit"
                disabled={submitting}
                className="btn-ember-cta min-h-[48px] w-full rounded-full text-sm font-semibold disabled:opacity-50"
              >
                {submitting
                  ? 'Сохраняем...'
                  : modalMode === 'booking'
                    ? 'Создать подтверждённую бронь'
                    : 'Закрыть часы'}
              </button>
            </motion.form>
          </div>
        )}
      </AnimatePresence>

      {/* Quick Booking Inspect Sheet */}
      <AnimatePresence>
        {inspectBooking && (
          <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setInspectBooking(null)}
              className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              className="liquid-glass-sheet relative z-10 w-full max-w-md space-y-4 rounded-t-[26px] p-6 sm:rounded-[22px]"
            >
              <div className="flex items-start justify-between">
                <div>
                  <span className="font-mono text-xs text-amber-bright">
                    #{inspectBooking.code}
                  </span>
                  <h3 className="font-sculpt text-2xl text-ink">{inspectBooking.clientName}</h3>
                  <p className="text-xs text-ink-muted tabular-nums">{inspectBooking.clientPhone}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectBooking(null)}
                  className="liquid-glass-subtle flex h-9 w-9 items-center justify-center rounded-full text-ink-muted"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="cedar-inset space-y-1.5 p-3.5 text-xs">
                <p>
                  <span className="text-ink-dim">Время:</span>{' '}
                  <span className="font-medium text-ink tabular-nums">
                    {minutesToTime(inspectBooking.startMinute)} –{' '}
                    {minutesToTime(inspectBooking.endMinute)}
                  </span>
                </p>
                <p>
                  <span className="text-ink-dim">Гостей:</span>{' '}
                  <span className="tabular-nums">{inspectBooking.guestsCount}</span>
                </p>
                <p>
                  <span className="text-ink-dim">Сумма:</span>{' '}
                  <span className="font-semibold text-amber-bright tabular-nums">
                    {formatRub(inspectBooking.grandTotal)}
                  </span>
                </p>
              </div>

              <div className="flex gap-2">
                {inspectBooking.status === 'pending' && (
                  <button
                    type="button"
                    onClick={() => quickUpdateBooking(inspectBooking.id, 'confirm')}
                    className="min-h-[44px] flex-1 rounded-full border border-emerald-muted/45 bg-emerald-muted/20 text-xs font-semibold text-emerald-muted transition hover:bg-emerald-muted/30"
                  >
                    Подтвердить
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    quickUpdateBooking(
                      inspectBooking.id,
                      inspectBooking.status === 'pending' ? 'reject' : 'cancel'
                    )
                  }
                  className="min-h-[44px] flex-1 rounded-full border border-terracotta/45 bg-terracotta/15 text-xs font-semibold text-terracotta transition hover:bg-terracotta/25"
                >
                  Освободить слот
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
