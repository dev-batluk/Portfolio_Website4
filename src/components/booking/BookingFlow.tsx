'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronLeft, ChevronRight, Minus, Plus, Tag, Users } from 'lucide-react';
import type { AddonRow, SettingsRow, SteamPromoConfigRow } from '@/db/schema';
import { useAmbient } from '@/components/shell/AmbientContext';
import { FlyoutArrow, MagneticButton } from '@/components/ui/MagneticButton';
import { Reveal, SpotlightCard } from '@/components/ui/Reveal';
import { MaskTextReveal } from '@/components/ui/ScrollText';
import { SpringNumber } from '@/components/ui/SpringNumber';
import {
  formatDateRu,
  formatMonthTitleRu,
  getDayOfWeek,
  minutesToTime,
  pluralRu,
  todayIso,
} from '@/lib/dates';
import { formatCompactPrice, formatRub } from '@/lib/format';
import { calculatePricing, type DaySchedule, type NearestFreeSlot } from '@/lib/slots';
import { BookingConfirmSheet } from './BookingConfirmSheet';

interface CalendarDaySummary {
  date: string;
  hourlyRate: number;
  isWeekendDay: boolean;
  isHoliday: boolean;
  holidayLabel: string | null;
  freeStartCount: number;
  load: 'available' | 'limited' | 'full';
}

const WEEKDAYS_HEADER = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

export function BookingFlow({
  settings,
  addons,
  steamPromo,
}: {
  settings: SettingsRow;
  addons: AddonRow[];
  steamPromo: SteamPromoConfigRow | null;
}) {
  const searchParams = useSearchParams();
  const { setNearestSlot } = useAmbient();

  const [sessionToken, setSessionToken] = useState<string>('');
  const [calendar, setCalendar] = useState<CalendarDaySummary[]>([]);
  const [loadingCal, setLoadingCal] = useState(true);
  const [activeMonthIdx, setActiveMonthIdx] = useState(0);

  const [selectedDate, setSelectedDate] = useState<string>(
    searchParams.get('date') || todayIso()
  );
  const [daySchedule, setDaySchedule] = useState<DaySchedule | null>(null);
  const [loadingDay, setLoadingDay] = useState(true);

  const [selectedStartMinute, setSelectedStartMinute] = useState<number | null>(() => {
    const raw = searchParams.get('start');
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  });
  const selectedStartRef = useRef<number | null>(selectedStartMinute);
  useEffect(() => {
    selectedStartRef.current = selectedStartMinute;
  }, [selectedStartMinute]);
  const [durationHours, setDurationHours] = useState<number>(settings.minDurationHours);
  const [guestsCount, setGuestsCount] = useState<number>(Math.min(4, settings.baseGuestLimit));
  const [addonQty, setAddonQty] = useState<Record<number, number>>({});

  const [promoInput, setPromoInput] = useState<string>(searchParams.get('promo') ?? '');
  const [appliedPromo, setAppliedPromo] = useState<{
    promoCode: string;
    discountType: 'percent' | 'fixed';
    discountValue: number;
  } | null>(null);
  const [promoStatus, setPromoStatus] = useState<string | null>(null);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [conflictNotice, setConflictNotice] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      const key = 'smola_booking_session';
      let token = sessionStorage.getItem(key);
      if (!token) {
        token =
          typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `smola-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        sessionStorage.setItem(key, token);
      }
      setSessionToken(token);
    }, 0);
    return () => clearTimeout(t);
  }, []);

  const fetchCalendar = useCallback(
    async (tok: string) => {
      try {
        const res = await fetch(`/api/availability?days=60&sessionToken=${encodeURIComponent(tok)}`);
        const json = (await res.json()) as {
          success: boolean;
          data?: { calendar: CalendarDaySummary[]; nearestFreeSlot: NearestFreeSlot | null };
        };
        if (json.success && json.data) {
          setCalendar(json.data.calendar);
          setNearestSlot(json.data.nearestFreeSlot);

          const requestedDate = searchParams.get('date');
          const hasRequested = requestedDate
            ? json.data.calendar.some((c) => c.date === requestedDate && c.load !== 'full')
            : false;

          if (!hasRequested) {
            const firstAvail = json.data.calendar.find((c) => c.load !== 'full');
            if (firstAvail && (!selectedDate || !json.data.calendar.some((c) => c.date === selectedDate))) {
              setSelectedDate(firstAvail.date);
            }
          }
        }
      } finally {
        setLoadingCal(false);
      }
    },
    [searchParams, selectedDate, setNearestSlot]
  );

  const fetchDay = useCallback(
    async (date: string, tok: string) => {
      try {
        const res = await fetch(
          `/api/availability/${date}?sessionToken=${encodeURIComponent(tok)}`
        );
        const json = (await res.json()) as { success: boolean; data?: DaySchedule };
        if (json.success && json.data) {
          const schedule = json.data;
          setDaySchedule(schedule);
          const curStart = selectedStartRef.current;
          const current = schedule.hours.find((h) => h.startMinute === curStart && h.canStart);
          if (current) {
            setDurationHours((prev) =>
              Math.min(current.maxDurationHours, Math.max(settings.minDurationHours, prev))
            );
          } else {
            const firstValid = schedule.hours.find((h) => h.canStart);
            if (firstValid) {
              setSelectedStartMinute(firstValid.startMinute);
              setDurationHours(settings.minDurationHours);
            } else {
              setSelectedStartMinute(null);
            }
          }
        }
      } finally {
        setLoadingDay(false);
      }
    },
    [settings.minDurationHours]
  );

  useEffect(() => {
    if (!sessionToken) return;
    const t = setTimeout(() => {
      void fetchCalendar(sessionToken);
    }, 0);
    return () => clearTimeout(t);
  }, [sessionToken, fetchCalendar]);

  useEffect(() => {
    if (!sessionToken || !selectedDate) return;
    const t = setTimeout(() => {
      void fetchDay(selectedDate, sessionToken);
    }, 0);
    return () => clearTimeout(t);
  }, [selectedDate, sessionToken, fetchDay]);

  const validatePromoCode = useCallback(async (rawCode: string) => {
    const trimmed = rawCode.trim();
    if (!trimmed) {
      setAppliedPromo(null);
      setPromoStatus(null);
      return;
    }
    try {
      const res = await fetch('/api/promo/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: trimmed }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: { promoCode: string; discountType: 'percent' | 'fixed'; discountValue: number };
        error?: { message: string };
      };
      if (!res.ok || !json.success || !json.data) {
        setAppliedPromo(null);
        setPromoStatus(json.error?.message || 'Промокод не действителен.');
        return;
      }
      setAppliedPromo(json.data);
      setPromoStatus(
        json.data.discountType === 'percent'
          ? `Скидка ${json.data.discountValue}% применена`
          : `Скидка ${formatRub(json.data.discountValue)} применена`
      );
    } catch {
      setPromoStatus('Ошибка проверки промокода.');
    }
  }, []);

  useEffect(() => {
    const urlPromo = searchParams.get('promo');
    if (urlPromo) {
      const t = setTimeout(() => {
        void validatePromoCode(urlPromo);
      }, 0);
      return () => clearTimeout(t);
    }
  }, [searchParams, validatePromoCode]);

  const months = useMemo(() => {
    const map = new Map<string, CalendarDaySummary[]>();
    for (const day of calendar) {
      const ym = day.date.slice(0, 7);
      const list = map.get(ym) ?? [];
      list.push(day);
      map.set(ym, list);
    }
    return Array.from(map.entries()).map(([ym, days]) => ({ ym, days }));
  }, [calendar]);

  const activeMonth = months[activeMonthIdx] ?? months[0] ?? null;

  const selectedHourInfo = useMemo(
    () => daySchedule?.hours.find((h) => h.startMinute === selectedStartMinute) ?? null,
    [daySchedule, selectedStartMinute]
  );

  const selectedAddonsList = useMemo(
    () =>
      Object.entries(addonQty)
        .filter(([, q]) => q > 0)
        .map(([id, quantity]) => ({ addonId: Number(id), quantity })),
    [addonQty]
  );

  const effectivePromoConfig: SteamPromoConfigRow | null = useMemo(() => {
    if (appliedPromo && steamPromo) {
      return {
        ...steamPromo,
        isEnabled: true,
        promoCode: appliedPromo.promoCode,
        discountType: appliedPromo.discountType,
        discountValue: appliedPromo.discountValue,
      };
    }
    return steamPromo;
  }, [appliedPromo, steamPromo]);

  const pricing = useMemo(() => {
    return calculatePricing({
      hourlyRate: daySchedule?.hourlyRate ?? settings.weekdayHourlyPrice,
      durationHours,
      guestsCount,
      settings,
      availableAddons: addons,
      selectedAddons: selectedAddonsList,
      promoConfig: effectivePromoConfig,
      promoCodeInput: appliedPromo?.promoCode ?? null,
    });
  }, [
    daySchedule,
    settings,
    durationHours,
    guestsCount,
    addons,
    selectedAddonsList,
    effectivePromoConfig,
    appliedPromo,
  ]);

  const toggleAddon = (addon: AddonRow, delta?: number) => {
    setAddonQty((prev) => {
      const cur = prev[addon.id] ?? 0;
      if (addon.pricingType === 'fixed' || addon.pricingType === 'per_hour') {
        const next = cur > 0 ? 0 : 1;
        return { ...prev, [addon.id]: next };
      }
      const next = Math.max(0, Math.min(12, cur + (delta ?? 1)));
      return { ...prev, [addon.id]: next };
    });
  };

  const canCheckout = Boolean(selectedStartMinute !== null && selectedHourInfo?.canStart);
  const selectionEndMinute =
    selectedStartMinute !== null ? selectedStartMinute + durationHours * 60 : null;

  return (
    <div className="mx-auto max-w-6xl px-4 pt-20 pb-28 sm:px-8 sm:pt-24 sm:pb-24">
      <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <MaskTextReveal
          text="Бронирование"
          as="h1"
          className="font-sculpt text-4xl text-ink sm:text-6xl"
        />
        <span className="text-xs text-ink-muted tabular-nums">
          от {settings.minDurationHours} часов · +{settings.cleaningBufferMinutes} мин уборка
        </span>
      </div>

      {conflictNotice && (
        <div
          role="alert"
          className="mb-6 rounded-[14px] border border-terracotta/40 bg-terracotta/15 px-4 py-3 text-xs text-ink"
        >
          {conflictNotice}
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-8">
          {/* STEP 1: CALENDAR */}
          <Reveal className="cedar-panel p-5 sm:p-6">
            <div className="mb-5 flex items-center justify-between gap-3">
              <h2 className="font-sculpt text-2xl text-ink sm:text-3xl">
                {activeMonth ? formatMonthTitleRu(activeMonth.ym) : 'Дата визита'}
              </h2>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={activeMonthIdx === 0}
                  onClick={() => setActiveMonthIdx((i) => Math.max(0, i - 1))}
                  aria-label="Предыдущий месяц"
                  className="liquid-glass-subtle flex h-9 w-9 items-center justify-center rounded-full text-ink-muted transition hover:border-amber/40 hover:text-ink disabled:opacity-30"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={activeMonthIdx >= months.length - 1}
                  onClick={() => setActiveMonthIdx((i) => Math.min(months.length - 1, i + 1))}
                  aria-label="Следующий месяц"
                  className="liquid-glass-subtle flex h-9 w-9 items-center justify-center rounded-full text-ink-muted transition hover:border-amber/40 hover:text-ink disabled:opacity-30"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {loadingCal ? (
              <div className="grid grid-cols-7 gap-1.5">
                {Array.from({ length: 21 }).map((_, i) => (
                  <div key={i} className="h-14 animate-pulse rounded-[14px] bg-ink/5" />
                ))}
              </div>
            ) : activeMonth ? (
              <>
                <div className="mb-2 grid grid-cols-7 gap-1.5 text-center text-[11px] font-medium text-ink-dim uppercase">
                  {WEEKDAYS_HEADER.map((w) => (
                    <span key={w}>{w}</span>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                  {(() => {
                    const firstDay = activeMonth.days[0];
                    if (!firstDay) return null;
                    const jsDow = getDayOfWeek(firstDay.date);
                    const offset = (jsDow + 6) % 7;
                    return Array.from({ length: offset }).map((_, idx) => (
                      <div key={`pad-${idx}`} />
                    ));
                  })()}

                  {activeMonth.days.map((day) => {
                    const dayNum = Number(day.date.slice(8, 10));
                    const isSelected = day.date === selectedDate;
                    const isFull = day.load === 'full';
                    const dotColor =
                      day.load === 'available'
                        ? 'bg-emerald-muted'
                        : day.load === 'limited'
                          ? 'bg-ochre-muted'
                          : 'bg-ink/20';

                    return (
                      <button
                        key={day.date}
                        type="button"
                        disabled={isFull}
                        onClick={() => {
                          setLoadingDay(true);
                          setSelectedDate(day.date);
                          setConflictNotice(null);
                        }}
                        className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-[14px] border p-1 transition-all duration-200 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-amber ${
                          isSelected
                            ? 'border-amber/75 bg-amber/22 text-ink shadow-[0_0_22px_rgba(222,122,53,0.3)]'
                            : isFull
                              ? 'cursor-not-allowed border-ink/5 bg-obsidian/45 text-ink/30 opacity-45'
                              : 'border-ink/10 bg-obsidian/55 text-ink hover:border-amber/35 hover:bg-surface/70'
                        }`}
                      >
                        <span className="text-xs font-semibold tabular-nums sm:text-sm">
                          {dayNum}
                        </span>
                        <span
                          className={`text-[10px] tabular-nums ${
                            day.isHoliday ? 'text-amber-bright' : 'text-ink-muted'
                          }`}
                        >
                          {formatCompactPrice(day.hourlyRate)}
                        </span>
                        <span className={`h-1 w-3 rounded-full ${dotColor}`} />
                      </button>
                    );
                  })}
                </div>
              </>
            ) : null}
          </Reveal>

          {/* STEP 2: HOURLY TIMELINE WITH UNIFIED CAPSULE */}
          <Reveal delay={0.06} className="cedar-panel p-5 sm:p-6">
            <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-sculpt text-2xl text-ink sm:text-3xl">
                {formatDateRu(selectedDate)}
              </h2>
              {daySchedule && (
                <span className="text-xs font-medium text-ink-muted tabular-nums">
                  {formatRub(daySchedule.hourlyRate)}/ч
                </span>
              )}
            </div>

            {loadingDay || !daySchedule ? (
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
                {Array.from({ length: 14 }).map((_, i) => (
                  <div key={i} className="h-14 animate-pulse rounded-[14px] bg-ink/5" />
                ))}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5 md:grid-cols-7">
                  {daySchedule.hours.map((cell) => {
                    const isStart = selectedStartMinute === cell.startMinute;
                    const inSelectedSpan =
                      selectedStartMinute !== null &&
                      selectionEndMinute !== null &&
                      cell.startMinute >= selectedStartMinute &&
                      cell.startMinute < selectionEndMinute;
                    const isProjectedBuffer =
                      selectionEndMinute !== null &&
                      cell.startMinute === selectionEndMinute &&
                      cell.status === 'free';

                    const statusLabel =
                      cell.status === 'booked'
                        ? 'Занято'
                        : cell.status === 'buffer' || isProjectedBuffer
                          ? 'Уборка'
                          : cell.status === 'blocked'
                            ? 'Закрыто'
                            : cell.status === 'held'
                              ? 'Бронь'
                              : cell.status === 'past'
                                ? 'Прошло'
                                : cell.canStart
                                  ? 'Старт'
                                  : 'Поздно';

                    return (
                      <button
                        key={cell.hour}
                        type="button"
                        disabled={!cell.canStart}
                        onClick={() => {
                          setSelectedStartMinute(cell.startMinute);
                          setDurationHours((prev) =>
                            Math.min(cell.maxDurationHours, Math.max(settings.minDurationHours, prev))
                          );
                          setConflictNotice(null);
                        }}
                        className={`flex min-h-[54px] flex-col items-center justify-center rounded-[14px] border px-2 py-2 transition-all duration-200 focus-visible:outline-2 focus-visible:outline-amber ${
                          isStart
                            ? 'border-amber bg-gradient-to-b from-amber-bright to-amber text-obsidian shadow-[0_8px_22px_rgba(222,122,53,0.42)]'
                            : inSelectedSpan
                              ? 'border-amber/60 bg-amber/22 text-ink shadow-[inset_0_1px_0_rgba(247,240,230,0.16)]'
                              : cell.status === 'buffer' || isProjectedBuffer
                                ? 'buffer-hatch cursor-not-allowed border-ink/8 bg-obsidian/45 text-ink/45'
                                : cell.canStart
                                  ? 'border-ink/10 bg-obsidian/55 text-ink hover:-translate-y-0.5 hover:border-amber/40'
                                  : 'cursor-not-allowed border-ink/5 bg-obsidian/35 text-ink/30 opacity-55'
                        }`}
                      >
                        <span className="text-xs font-semibold tabular-nums">{cell.label}</span>
                        <span
                          className={`mt-0.5 text-[10px] ${
                            isStart
                              ? 'font-semibold text-obsidian/80'
                              : inSelectedSpan
                                ? 'font-medium text-amber-bright'
                                : isProjectedBuffer || cell.status === 'buffer'
                                  ? 'text-ink-dim'
                                  : 'text-ink-muted'
                          }`}
                        >
                          {inSelectedSpan && !isStart ? 'В брони' : statusLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {selectedStartMinute !== null && selectedHourInfo?.canStart ? (
                  <div className="mt-6 border-t border-ink/10 pt-5">
                    <div className="mb-3 flex items-center justify-between text-xs">
                      <span className="text-ink-muted">Длительность визита</span>
                      <span className="font-medium text-ink tabular-nums">
                        {minutesToTime(selectedStartMinute)} –{' '}
                        {minutesToTime(selectedStartMinute + durationHours * 60)}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {Array.from(
                        { length: selectedHourInfo.maxDurationHours - settings.minDurationHours + 1 },
                        (_, idx) => settings.minDurationHours + idx
                      ).map((hrs) => {
                        const active = hrs === durationHours;
                        return (
                          <button
                            key={hrs}
                            type="button"
                            onClick={() => setDurationHours(hrs)}
                            className={`relative min-h-[42px] rounded-full border px-4 py-2 text-xs font-medium tabular-nums transition ${
                              active
                                ? 'border-amber/60 text-amber-bright'
                                : 'border-ink/12 bg-obsidian/55 text-ink-muted hover:border-ink/25 hover:text-ink'
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId="booking-duration-active"
                                transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                                className="absolute inset-0 rounded-full bg-amber/18"
                              />
                            )}
                            <span className="relative z-10">
                              {hrs} {pluralRu(hrs, ['час', 'часа', 'часов'])}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <p className="mt-5 text-xs text-ochre-muted">
                    На эту дату нет свободных окон от {settings.minDurationHours} часов.
                  </p>
                )}
              </>
            )}
          </Reveal>

          {/* STEP 3: GUESTS, FLAGSHIP & COMPACT ADDONS, PROMO */}
          <Reveal delay={0.1} className="cedar-panel space-y-6 p-5 sm:p-6">
            <h2 className="font-sculpt text-2xl text-ink sm:text-3xl">Гости и дополнения</h2>

            <div className="cedar-inset flex flex-wrap items-center justify-between gap-4 px-4 py-3.5">
              <div className="flex items-center gap-3">
                <Users className="h-5 w-5 text-amber-bright" strokeWidth={1.6} />
                <div>
                  <p className="text-sm font-medium text-ink">Количество гостей</p>
                  <p className="text-xs text-ink-muted tabular-nums">
                    До {settings.baseGuestLimit} в тарифе · свыше +{formatRub(settings.extraGuestHourlyPrice)}/ч
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={guestsCount <= 1}
                  onClick={() => setGuestsCount((g) => Math.max(1, g - 1))}
                  aria-label="Уменьшить количество гостей"
                  className="liquid-glass-subtle flex h-10 w-10 items-center justify-center rounded-full text-ink transition hover:border-amber/40 disabled:opacity-35"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-8 text-center text-base font-semibold text-ink tabular-nums">
                  {guestsCount}
                </span>
                <button
                  type="button"
                  disabled={guestsCount >= settings.maxGuests}
                  onClick={() => setGuestsCount((g) => Math.min(settings.maxGuests, g + 1))}
                  aria-label="Увеличить количество гостей"
                  className="liquid-glass-subtle flex h-10 w-10 items-center justify-center rounded-full text-ink transition hover:border-amber/40 disabled:opacity-35"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Unified Addon Cards */}
            {addons.length > 0 && (
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                {addons.map((addon) => {
                  const qty = addonQty[addon.id] ?? 0;
                  const isSelected = qty > 0;
                  const unitLabel =
                    addon.pricingType === 'per_hour'
                      ? '/ час'
                      : addon.pricingType === 'per_unit'
                        ? '/ шт'
                        : 'за визит';

                  return (
                    <SpotlightCard
                      key={addon.id}
                      tilt={false}
                      contentClassName="flex flex-col"
                      className={`h-full rounded-[20px] border p-4 transition-all ${
                        isSelected
                          ? 'border-amber/65 bg-amber/[0.12] shadow-[0_10px_28px_-12px_rgba(222,122,53,0.42)]'
                          : 'border-ink/10 bg-obsidian/55 hover:border-ink/25'
                      }`}
                    >
                      <div className="flex flex-1 items-start gap-3.5">
                        <img
                          src={addon.imageUrl}
                          alt={addon.title}
                          className="photo-grade h-[72px] w-[72px] shrink-0 rounded-[14px] border border-ink/12 object-cover sm:h-[76px] sm:w-[76px]"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm leading-snug font-semibold text-ink">
                            {addon.title}
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                            {addon.description}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 flex items-center justify-between gap-2 border-t border-ink/10 pt-3">
                        <span className="flex items-baseline gap-1 text-sm font-semibold whitespace-nowrap text-amber-bright tabular-nums">
                          <span>{formatRub(addon.price)}</span>
                          <span className="text-[11px] font-normal text-ink-muted">{unitLabel}</span>
                        </span>

                        {addon.pricingType === 'per_unit' ? (
                          qty > 0 ? (
                            <div className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-full border border-amber/55 bg-amber/15 px-1">
                              <button
                                type="button"
                                onClick={() => toggleAddon(addon, -1)}
                                aria-label={`Убрать ${addon.title}`}
                                className="flex h-7 w-7 items-center justify-center rounded-full text-ink transition hover:bg-obsidian/60 active:scale-95"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <span className="min-w-[18px] text-center text-xs font-semibold text-ink tabular-nums">
                                {qty}
                              </span>
                              <button
                                type="button"
                                onClick={() => toggleAddon(addon, 1)}
                                aria-label={`Добавить ${addon.title}`}
                                className="flex h-7 w-7 items-center justify-center rounded-full text-ink transition hover:bg-obsidian/60 active:scale-95"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => toggleAddon(addon, 1)}
                              aria-label={`Добавить ${addon.title}`}
                              className="liquid-glass-subtle min-h-[34px] shrink-0 rounded-full px-3.5 text-xs font-medium text-ink transition hover:border-amber/40 active:scale-[0.97]"
                            >
                              Добавить
                            </button>
                          )
                        ) : (
                          <button
                            type="button"
                            onClick={() => toggleAddon(addon)}
                            className={`min-h-[34px] shrink-0 rounded-full text-xs font-medium transition active:scale-[0.97] ${
                              isSelected
                                ? 'btn-ember-cta px-3'
                                : 'liquid-glass-subtle px-3.5 text-ink hover:border-amber/40'
                            }`}
                          >
                            {isSelected ? (
                              <span className="inline-flex items-center gap-1">
                                <Check className="h-3.5 w-3.5" /> Добавлено
                              </span>
                            ) : (
                              'Добавить'
                            )}
                          </button>
                        )}
                      </div>
                    </SpotlightCard>
                  );
                })}
              </div>
            )}

            <div className="border-t border-ink/10 pt-5">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Tag className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-dim" />
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                    placeholder="Промокод"
                    className="min-h-[44px] w-full rounded-full border border-ink/15 bg-obsidian/70 pr-4 pl-10 font-mono text-xs tracking-wider text-ink uppercase placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-ink-dim focus:border-amber focus:outline-none focus:ring-2 focus:ring-amber/20"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => validatePromoCode(promoInput)}
                  className="liquid-glass-subtle min-h-[44px] rounded-full px-5 text-xs font-medium text-ink transition hover:border-amber/50 hover:text-amber-bright"
                >
                  Применить
                </button>
              </div>
              {promoStatus && (
                <p
                  className={`mt-2 text-xs ${
                    appliedPromo ? 'text-emerald-muted' : 'text-terracotta'
                  }`}
                >
                  {promoStatus}
                </p>
              )}
            </div>
          </Reveal>
        </div>

        {/* DESKTOP STICKY RECEIPT */}
        <aside className="hidden lg:col-span-4 lg:block">
          <div className="cedar-panel sticky top-20 space-y-5 p-6">
            <div>
              <h3 className="font-sculpt text-2xl text-ink">{formatDateRu(selectedDate)}</h3>
              {selectedStartMinute !== null && (
                <p className="mt-1 text-xs text-ink-muted tabular-nums">
                  {minutesToTime(selectedStartMinute)} –{' '}
                  {minutesToTime(selectedStartMinute + durationHours * 60)} · {durationHours}{' '}
                  {pluralRu(durationHours, ['час', 'часа', 'часов'])}
                </p>
              )}
            </div>

            <div className="space-y-2 border-t border-ink/10 pt-4 text-xs">
              <div className="flex justify-between text-ink-muted">
                <span>
                  Аренда ({durationHours} ч × {formatRub(pricing.hourlyRate)})
                </span>
                <span className="font-medium text-ink tabular-nums">
                  {formatRub(pricing.basePriceTotal)}
                </span>
              </div>

              <AnimatePresence initial={false}>
                {pricing.extraGuestsTotal > 0 && (
                  <motion.div
                    key="extra-guests"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="flex justify-between overflow-hidden text-ink-muted"
                  >
                    <span>Доп. гости ({pricing.extraGuestsCount} чел.)</span>
                    <span className="font-medium text-ink tabular-nums">
                      {formatRub(pricing.extraGuestsTotal)}
                    </span>
                  </motion.div>
                )}

                {pricing.addonsBreakdown.map((item) => (
                  <motion.div
                    key={item.addonId}
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="flex justify-between overflow-hidden text-ink-muted"
                  >
                    <span className="truncate pr-2">
                      {item.title}
                      {item.quantity > 1 ? ` × ${item.quantity}` : ''}
                    </span>
                    <span className="shrink-0 font-medium text-ink tabular-nums">
                      {formatRub(item.lineTotal)}
                    </span>
                  </motion.div>
                ))}

                {pricing.discountTotal > 0 && (
                  <motion.div
                    key="promo-discount"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="flex justify-between overflow-hidden text-emerald-muted"
                  >
                    <span>
                      Промокод <span className="font-mono">{pricing.appliedPromoCode}</span>
                    </span>
                    <span className="font-medium tabular-nums">−{formatRub(pricing.discountTotal)}</span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="flex items-baseline justify-between border-t border-ink/10 pt-4">
              <span className="text-sm text-ink-muted">Итого</span>
              <SpringNumber
                value={pricing.grandTotal}
                format={formatRub}
                className="text-2xl font-semibold text-amber-bright"
              />
            </div>

            <MagneticButton
              type="button"
              variant="primary"
              sheen
              disabled={!canCheckout}
              onClick={() => setSheetOpen(true)}
              className="min-h-[48px] w-full rounded-full px-6 text-sm disabled:cursor-not-allowed disabled:opacity-45"
            >
              <span>Оформить бронь</span>
              <FlyoutArrow className="h-4 w-4" strokeWidth={2} />
            </MagneticButton>
          </div>
        </aside>
      </div>

      {/* MOBILE STICKY SUMMARY BAR */}
      <div className="fixed inset-x-0 bottom-[78px] z-30 px-3 lg:hidden">
        <div className="liquid-glass mx-auto flex max-w-lg items-center justify-between gap-3 rounded-full px-4 py-2">
          <div className="min-w-0 pl-1">
            <p className="truncate text-[11px] text-ink-muted tabular-nums">
              {selectedStartMinute !== null
                ? `${minutesToTime(selectedStartMinute)}–${minutesToTime(
                    selectedStartMinute + durationHours * 60
                  )} · ${guestsCount} г.`
                : 'Выберите время'}
            </p>
            <SpringNumber
              value={pricing.grandTotal}
              format={formatRub}
              className="text-base font-semibold text-amber-bright"
            />
          </div>
          <button
            type="button"
            disabled={!canCheckout}
            onClick={() => setSheetOpen(true)}
            className="btn-ember-cta min-h-[42px] shrink-0 rounded-full px-5 text-xs font-semibold disabled:opacity-45"
          >
            Оформить
          </button>
        </div>
      </div>

      {selectedStartMinute !== null && (
        <BookingConfirmSheet
          open={sheetOpen}
          onClose={() => setSheetOpen(false)}
          sessionToken={sessionToken}
          date={selectedDate}
          startMinute={selectedStartMinute}
          durationHours={durationHours}
          guestsCount={guestsCount}
          pricing={pricing}
          selectedAddons={selectedAddonsList}
          onSlotConflict={(msg) => {
            setSheetOpen(false);
            setConflictNotice(msg);
            if (sessionToken) {
              fetchDay(selectedDate, sessionToken);
              fetchCalendar(sessionToken);
            }
          }}
          onBookingCreated={() => {
            if (sessionToken) {
              fetchDay(selectedDate, sessionToken);
              fetchCalendar(sessionToken);
            }
          }}
        />
      )}
    </div>
  );
}
