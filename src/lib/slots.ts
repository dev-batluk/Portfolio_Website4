import type {
  AddonRow,
  AddonSnapshotItem,
  BlockedSlotRow,
  BookingRow,
  PriceOverrideRow,
  SettingsRow,
  SlotHoldRow,
  SteamPromoConfigRow,
} from '@/db/schema';
import {
  addDays,
  formatRelativeDayLabel,
  isWeekend,
  minutesToTime,
  nowMinutes,
  todayIso,
} from './dates';

export type HourCellStatus = 'past' | 'booked' | 'buffer' | 'blocked' | 'held' | 'free';

export interface HourSlotInfo {
  hour: number;
  startMinute: number;
  endMinute: number;
  label: string;
  status: HourCellStatus;
  canStart: boolean;
  maxDurationHours: number;
  bookingId?: number;
  blockId?: number;
  blockReason?: string;
}

export interface DaySchedule {
  date: string;
  hourlyRate: number;
  isWeekendDay: boolean;
  isHoliday: boolean;
  holidayLabel: string | null;
  hours: HourSlotInfo[];
  freeStartCount: number;
  load: 'available' | 'limited' | 'full';
}

export interface NearestFreeSlot {
  date: string;
  startMinute: number;
  timeLabel: string;
  dayLabel: string;
  label: string;
  hourlyRate: number;
}

function intervalsOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function resolveHourlyRate(
  date: string,
  settings: SettingsRow,
  override?: PriceOverrideRow | null
): { hourlyRate: number; isHoliday: boolean; holidayLabel: string | null; isWeekendDay: boolean } {
  const weekend = isWeekend(date);
  if (override) {
    return {
      hourlyRate: override.hourlyPrice,
      isHoliday: true,
      holidayLabel: override.label,
      isWeekendDay: weekend,
    };
  }
  return {
    hourlyRate: weekend ? settings.weekendHourlyPrice : settings.weekdayHourlyPrice,
    isHoliday: false,
    holidayLabel: null,
    isWeekendDay: weekend,
  };
}

export function computeDaySchedule(params: {
  date: string;
  settings: SettingsRow;
  override?: PriceOverrideRow | null;
  bookings: BookingRow[];
  holds: SlotHoldRow[];
  blocks: BlockedSlotRow[];
  callerSessionToken?: string | null;
  now?: Date;
  minDurationOverride?: number;
}): DaySchedule {
  const {
    date,
    settings,
    override,
    bookings,
    holds,
    blocks,
    callerSessionToken,
    now = new Date(),
    minDurationOverride,
  } = params;

  const today = todayIso(now);
  const currentMin = nowMinutes(now);
  const minDur = minDurationOverride ?? settings.minDurationHours;

  const activeBookings = bookings.filter(
    (b) => b.date === date && (b.status === 'pending' || b.status === 'confirmed')
  );
  const activeHolds = holds.filter(
    (h) =>
      h.date === date &&
      new Date(h.expiresAt).getTime() > now.getTime() &&
      (!callerSessionToken || h.sessionToken !== callerSessionToken)
  );
  const dayBlocks = blocks.filter((bl) => bl.date === date);

  const rateInfo = resolveHourlyRate(date, settings, override);
  const hours: HourSlotInfo[] = [];

  const isSlotBlockedForNewBooking = (startMin: number, endMin: number): boolean => {
    const bufferEnd = endMin + settings.cleaningBufferMinutes;

    for (const b of activeBookings) {
      if (intervalsOverlap(startMin, endMin, b.startMinute, b.bufferEndMinute)) return true;
      if (intervalsOverlap(endMin, bufferEnd, b.startMinute, b.endMinute)) return true;
    }
    for (const h of activeHolds) {
      if (intervalsOverlap(startMin, endMin, h.startMinute, h.bufferEndMinute)) return true;
      if (intervalsOverlap(endMin, bufferEnd, h.startMinute, h.endMinute)) return true;
    }
    for (const bl of dayBlocks) {
      if (intervalsOverlap(startMin, endMin, bl.startMinute, bl.endMinute)) return true;
      if (intervalsOverlap(endMin, bufferEnd, bl.startMinute, bl.endMinute)) return true;
    }
    return false;
  };

  let freeStartCount = 0;

  for (let h = settings.workStartHour; h < settings.workEndHour; h++) {
    const startMinute = h * 60;
    const endMinute = (h + 1) * 60;

    let status: HourCellStatus = 'free';
    let bookingId: number | undefined;
    let blockId: number | undefined;
    let blockReason: string | undefined;

    const isPastHour = date < today || (date === today && startMinute <= currentMin);

    const matchedBooking = activeBookings.find((b) =>
      intervalsOverlap(startMinute, endMinute, b.startMinute, b.endMinute)
    );
    const matchedBuffer = activeBookings.find((b) =>
      intervalsOverlap(startMinute, endMinute, b.endMinute, b.bufferEndMinute)
    );
    const matchedBlock = dayBlocks.find((bl) =>
      intervalsOverlap(startMinute, endMinute, bl.startMinute, bl.endMinute)
    );
    const matchedHold = activeHolds.find((ho) =>
      intervalsOverlap(startMinute, endMinute, ho.startMinute, ho.bufferEndMinute)
    );

    if (matchedBooking) {
      status = 'booked';
      bookingId = matchedBooking.id;
    } else if (matchedBuffer) {
      status = 'buffer';
      bookingId = matchedBuffer.id;
    } else if (matchedBlock) {
      status = 'blocked';
      blockId = matchedBlock.id;
      blockReason = matchedBlock.reason;
    } else if (matchedHold) {
      status = 'held';
    } else if (isPastHour) {
      status = 'past';
    }

    let maxDurationHours = 0;
    if (!isPastHour && status === 'free') {
      const cap = Math.min(settings.maxDurationHours, settings.workEndHour - h);
      for (let dur = 1; dur <= cap; dur++) {
        if (!isSlotBlockedForNewBooking(startMinute, (h + dur) * 60)) {
          maxDurationHours = dur;
        } else {
          break;
        }
      }
    }

    const canStart = maxDurationHours >= minDur;
    if (canStart) freeStartCount++;

    hours.push({
      hour: h,
      startMinute,
      endMinute,
      label: minutesToTime(startMinute),
      status,
      canStart,
      maxDurationHours,
      bookingId,
      blockId,
      blockReason,
    });
  }

  let load: 'available' | 'limited' | 'full' = 'available';
  if (freeStartCount === 0) {
    load = 'full';
  } else if (freeStartCount <= 3) {
    load = 'limited';
  }

  return {
    date,
    hourlyRate: rateInfo.hourlyRate,
    isWeekendDay: rateInfo.isWeekendDay,
    isHoliday: rateInfo.isHoliday,
    holidayLabel: rateInfo.holidayLabel,
    hours,
    freeStartCount,
    load,
  };
}

export function validateSlotInterval(params: {
  date: string;
  startMinute: number;
  durationHours: number;
  settings: SettingsRow;
  bookings: BookingRow[];
  holds: SlotHoldRow[];
  blocks: BlockedSlotRow[];
  callerSessionToken?: string | null;
  excludeBookingId?: number;
  now?: Date;
  minDurationOverride?: number;
}): { ok: true; endMinute: number; bufferEndMinute: number } | { ok: false; reason: string } {
  const {
    date,
    startMinute,
    durationHours,
    settings,
    bookings,
    holds,
    blocks,
    callerSessionToken,
    excludeBookingId,
    now = new Date(),
    minDurationOverride,
  } = params;

  const minDur = minDurationOverride ?? settings.minDurationHours;
  const today = todayIso(now);
  const currentMin = nowMinutes(now);

  if (date < today) {
    return { ok: false, reason: 'Нельзя выбрать прошедшую дату.' };
  }
  if (date === today && startMinute <= currentMin) {
    return { ok: false, reason: 'Это время уже прошло.' };
  }
  if (startMinute % 60 !== 0) {
    return { ok: false, reason: 'Время начала должно быть кратно часу.' };
  }
  if (durationHours < minDur || durationHours > settings.maxDurationHours) {
    return {
      ok: false,
      reason: `Длительность должна быть от ${minDur} до ${settings.maxDurationHours} ч.`,
    };
  }

  const endMinute = startMinute + durationHours * 60;
  if (startMinute < settings.workStartHour * 60 || endMinute > settings.workEndHour * 60) {
    return { ok: false, reason: 'Выбранное время выходит за часы работы бани.' };
  }

  const bufferEndMinute = endMinute + settings.cleaningBufferMinutes;

  const activeBookings = bookings.filter(
    (b) =>
      b.date === date &&
      b.id !== excludeBookingId &&
      (b.status === 'pending' || b.status === 'confirmed')
  );
  for (const b of activeBookings) {
    if (intervalsOverlap(startMinute, endMinute, b.startMinute, b.bufferEndMinute)) {
      return { ok: false, reason: 'Выбранный интервал пересекается с существующей бронью или уборкой.' };
    }
    if (intervalsOverlap(endMinute, bufferEndMinute, b.startMinute, b.endMinute)) {
      return {
        ok: false,
        reason: 'После сеанса не остаётся времени на технический перерыв перед следующей бронью.',
      };
    }
  }

  const activeHolds = holds.filter(
    (h) =>
      h.date === date &&
      new Date(h.expiresAt).getTime() > now.getTime() &&
      (!callerSessionToken || h.sessionToken !== callerSessionToken)
  );
  for (const h of activeHolds) {
    if (intervalsOverlap(startMinute, endMinute, h.startMinute, h.bufferEndMinute)) {
      return { ok: false, reason: 'Этот слот сейчас оформляется другим гостем.' };
    }
    if (intervalsOverlap(endMinute, bufferEndMinute, h.startMinute, h.endMinute)) {
      return { ok: false, reason: 'Слот рядом с буфером сейчас оформляется другим гостем.' };
    }
  }

  const dayBlocks = blocks.filter((bl) => bl.date === date);
  for (const bl of dayBlocks) {
    if (intervalsOverlap(startMinute, endMinute, bl.startMinute, bl.endMinute)) {
      return { ok: false, reason: 'Выбранные часы закрыты по техническим причинам.' };
    }
    if (intervalsOverlap(endMinute, bufferEndMinute, bl.startMinute, bl.endMinute)) {
      return { ok: false, reason: 'Технический перерыв пересекается с закрытыми часами.' };
    }
  }

  return { ok: true, endMinute, bufferEndMinute };
}

export function findNearestFreeSlot(params: {
  settings: SettingsRow;
  overrides: PriceOverrideRow[];
  bookings: BookingRow[];
  holds: SlotHoldRow[];
  blocks: BlockedSlotRow[];
  now?: Date;
  lookaheadDays?: number;
}): NearestFreeSlot | null {
  const {
    settings,
    overrides,
    bookings,
    holds,
    blocks,
    now = new Date(),
    lookaheadDays = 14,
  } = params;
  const today = todayIso(now);
  const overrideMap = new Map(overrides.map((o) => [o.date, o]));

  for (let i = 0; i < lookaheadDays; i++) {
    const date = addDays(today, i);
    const schedule = computeDaySchedule({
      date,
      settings,
      override: overrideMap.get(date) ?? null,
      bookings,
      holds,
      blocks,
      now,
    });
    const firstValid = schedule.hours.find((h) => h.canStart);
    if (firstValid) {
      const dayLabel = formatRelativeDayLabel(date, today);
      const timeLabel = firstValid.label;
      return {
        date,
        startMinute: firstValid.startMinute,
        timeLabel,
        dayLabel,
        label: `${dayLabel} · ${timeLabel}`,
        hourlyRate: schedule.hourlyRate,
      };
    }
  }
  return null;
}

export interface PricingCalculationResult {
  hourlyRate: number;
  basePriceTotal: number;
  extraGuestsCount: number;
  extraGuestsTotal: number;
  addonsBreakdown: AddonSnapshotItem[];
  addonsTotal: number;
  subtotal: number;
  discountTotal: number;
  grandTotal: number;
  appliedPromoCode: string | null;
}

export function isPromoApplicable(
  promo: SteamPromoConfigRow | null | undefined,
  codeInput?: string | null,
  today: string = todayIso()
): boolean {
  if (!promo || !promo.isEnabled || !codeInput) return false;
  const normalized = codeInput.trim().toUpperCase();
  if (!normalized || normalized !== promo.promoCode.trim().toUpperCase()) return false;
  if (promo.validUntil && promo.validUntil < today) return false;
  return true;
}

export function calculatePricing(params: {
  hourlyRate: number;
  durationHours: number;
  guestsCount: number;
  settings: SettingsRow;
  availableAddons: AddonRow[];
  selectedAddons: Array<{ addonId: number; quantity: number }>;
  promoConfig?: SteamPromoConfigRow | null;
  promoCodeInput?: string | null;
  today?: string;
}): PricingCalculationResult {
  const {
    hourlyRate,
    durationHours,
    guestsCount,
    settings,
    availableAddons,
    selectedAddons,
    promoConfig,
    promoCodeInput,
    today = todayIso(),
  } = params;

  const basePriceTotal = hourlyRate * durationHours;
  const extraGuestsCount = Math.max(0, guestsCount - settings.baseGuestLimit);
  const extraGuestsTotal = extraGuestsCount * settings.extraGuestHourlyPrice * durationHours;

  const addonMap = new Map(availableAddons.filter((a) => a.isActive).map((a) => [a.id, a]));
  const addonsBreakdown: AddonSnapshotItem[] = [];
  let addonsTotal = 0;

  for (const item of selectedAddons) {
    if (item.quantity <= 0) continue;
    const addon = addonMap.get(item.addonId);
    if (!addon) continue;

    const effectiveQty = addon.pricingType === 'fixed' ? 1 : item.quantity;
    const lineTotal =
      addon.pricingType === 'per_hour'
        ? addon.price * durationHours * effectiveQty
        : addon.price * effectiveQty;

    addonsTotal += lineTotal;
    addonsBreakdown.push({
      addonId: addon.id,
      title: addon.title,
      price: addon.price,
      pricingType: addon.pricingType,
      quantity: effectiveQty,
      lineTotal,
    });
  }

  const subtotal = basePriceTotal + extraGuestsTotal + addonsTotal;
  let discountTotal = 0;
  let appliedPromoCode: string | null = null;

  if (isPromoApplicable(promoConfig, promoCodeInput, today) && promoConfig) {
    appliedPromoCode = promoConfig.promoCode.trim().toUpperCase();
    if (promoConfig.discountType === 'percent') {
      discountTotal = Math.round((subtotal * Math.min(90, Math.max(0, promoConfig.discountValue))) / 100);
    } else {
      discountTotal = Math.min(subtotal, Math.max(0, promoConfig.discountValue));
    }
  }

  const grandTotal = Math.max(0, subtotal - discountTotal);

  return {
    hourlyRate,
    basePriceTotal,
    extraGuestsCount,
    extraGuestsTotal,
    addonsBreakdown,
    addonsTotal,
    subtotal,
    discountTotal,
    grandTotal,
    appliedPromoCode,
  };
}
