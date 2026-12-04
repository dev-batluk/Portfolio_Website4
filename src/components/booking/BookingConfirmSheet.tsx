'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarPlus, Check, Clock, MapPin, X } from 'lucide-react';
import { FlyoutArrow, MagneticButton } from '@/components/ui/MagneticButton';
import { formatDateRu, minutesToTime, pluralRu } from '@/lib/dates';
import { formatPhoneInputMask, formatRub, isValidRuPhone } from '@/lib/format';
import type { PricingCalculationResult } from '@/lib/slots';

interface ConfirmedBookingData {
  code: string;
  date: string;
  startMinute: number;
  endMinute: number;
  guestsCount: number;
  grandTotal: number;
  clientName: string;
  clientPhone: string;
}

interface BookingConfirmSheetProps {
  open: boolean;
  onClose: () => void;
  sessionToken: string;
  date: string;
  startMinute: number;
  durationHours: number;
  guestsCount: number;
  pricing: PricingCalculationResult;
  selectedAddons: Array<{ addonId: number; quantity: number }>;
  onSlotConflict: (msg: string) => void;
  onBookingCreated: () => void;
}

export function BookingConfirmSheet({
  open,
  onClose,
  sessionToken,
  date,
  startMinute,
  durationHours,
  guestsCount,
  pricing,
  selectedAddons,
  onSlotConflict,
  onBookingCreated,
}: BookingConfirmSheetProps) {
  const [holdStatus, setHoldStatus] = useState<'idle' | 'locking' | 'locked' | 'error'>('idle');
  const [holdError, setHoldError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [initialHoldSeconds, setInitialHoldSeconds] = useState(600);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('+7');
  const [comment, setComment] = useState('');
  const [showComment, setShowComment] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<ConfirmedBookingData | null>(null);

  const endMinute = startMinute + durationHours * 60;

  useEffect(() => {
    if (!open || !sessionToken) return;
    let active = true;

    const acquireHold = async () => {
      setHoldStatus('locking');
      setHoldError(null);
      setSubmitError(null);
      setConfirmed(null);
      try {
        const res = await fetch('/api/holds', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionToken,
            date,
            startMinute,
            durationHours,
          }),
        });
        const json = (await res.json()) as {
          success: boolean;
          data?: { ttlSeconds: number };
          error?: { message: string };
        };

        if (!active) return;
        if (!res.ok || !json.success) {
          const msg = json.error?.message || 'Это время уже занято.';
          setHoldStatus('error');
          setHoldError(msg);
          onSlotConflict(msg);
          return;
        }
        const ttl = json.data?.ttlSeconds ?? 600;
        setHoldStatus('locked');
        setInitialHoldSeconds(ttl);
        setSecondsLeft(ttl);
      } catch {
        if (!active) return;
        setHoldStatus('error');
        setHoldError('Не удалось закрепить время. Попробуйте снова.');
      }
    };

    acquireHold();

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open || holdStatus !== 'locked' || confirmed) return;
    const timer = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [open, holdStatus, confirmed]);

  const handleClose = async () => {
    if (!confirmed && sessionToken) {
      fetch('/api/holds', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionToken }),
      }).catch(() => {});
    }
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (name.trim().length < 2) {
      setSubmitError('Укажите ваше имя.');
      return;
    }
    if (!isValidRuPhone(phone)) {
      setSubmitError('Введите корректный номер телефона (+7...).');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionToken,
          date,
          startMinute,
          durationHours,
          guestsCount,
          name: name.trim(),
          phone,
          comment: comment.trim(),
          promoCode: pricing.appliedPromoCode,
          selectedAddons,
        }),
      });

      const json = (await res.json()) as {
        success: boolean;
        data?: { booking: ConfirmedBookingData };
        error?: { code?: string; message?: string };
      };

      if (!res.ok || !json.success || !json.data) {
        const msg = json.error?.message || 'Не удалось оформить бронь.';
        setSubmitError(msg);
        if (json.error?.code === 'SLOT_CONFLICT') {
          onSlotConflict(msg);
        }
        return;
      }

      setConfirmed(json.data.booking);
      onBookingCreated();
    } catch {
      setSubmitError('Ошибка соединения. Повторите попытку.');
    } finally {
      setSubmitting(false);
    }
  };

  const countdownLabel = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(
    secondsLeft % 60
  ).padStart(2, '0')}`;
  const holdProgress = initialHoldSeconds > 0 ? Math.max(0, Math.min(1, secondsLeft / initialHoldSeconds)) : 0;

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="booking-sheet-title"
            initial={{ y: '100%', opacity: 0.5 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            className="liquid-glass-sheet relative z-10 max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-[26px] p-5 pb-8 sm:rounded-[22px] sm:p-7"
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-ink/25 sm:hidden" />

            <div className="relative mb-5 flex items-start justify-between gap-4 border-b border-ink/10 pb-4">
              <h2 id="booking-sheet-title" className="font-sculpt text-3xl text-ink">
                {confirmed ? 'Приглашение' : 'Подтверждение'}
              </h2>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Закрыть окно"
                className="liquid-glass-subtle flex h-9 w-9 items-center justify-center rounded-full text-ink-muted transition hover:border-amber/40 hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>

              {/* Thin decaying hold progress line */}
              {!confirmed && holdStatus === 'locked' && (
                <div className="pointer-events-none absolute inset-x-0 -bottom-px h-[2px] overflow-hidden bg-ink/5">
                  <motion.div
                    className="h-full origin-left bg-gradient-to-r from-amber to-amber-bright"
                    animate={{ scaleX: holdProgress }}
                    transition={{ duration: 0.85, ease: 'linear' }}
                  />
                </div>
              )}
            </div>

            {confirmed ? (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-5"
              >
                {/* Private Club Ticket Card */}
                <div className="cedar-panel relative overflow-hidden rounded-[20px]">
                  <div className="flex items-center justify-between gap-3 p-5">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-emerald-muted/45 bg-emerald-muted/15 text-emerald-muted">
                        <Check className="h-5 w-5" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-ink">
                          Время закреплено, {confirmed.clientName}
                        </p>
                        <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
                          Свяжемся по номеру {confirmed.clientPhone}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full border border-amber/35 bg-amber/12 px-3 py-1 font-mono text-xs font-semibold text-amber-bright">
                      #{confirmed.code}
                    </span>
                  </div>

                  {/* Ticket perforation divider with side notches */}
                  <div className="relative flex items-center">
                    <span className="h-5 w-2.5 rounded-r-full border-y border-r border-ink/10 bg-[#150F0B]" />
                    <div className="w-full border-t border-dashed border-ink/15" />
                    <span className="h-5 w-2.5 rounded-l-full border-y border-l border-ink/10 bg-[#150F0B]" />
                  </div>

                  <div className="space-y-2.5 p-5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-ink-muted">Дата</span>
                      <span className="font-medium text-ink">{formatDateRu(confirmed.date)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-muted">Время</span>
                      <span className="font-medium text-ink tabular-nums">
                        {minutesToTime(confirmed.startMinute)} – {minutesToTime(confirmed.endMinute)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-muted">Гостей</span>
                      <span className="font-medium text-ink tabular-nums">
                        {confirmed.guestsCount}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-ink/10 pt-3 text-sm font-semibold">
                      <span className="text-ink-muted">Итого</span>
                      <span className="text-amber-bright tabular-nums">
                        {formatRub(confirmed.grandTotal)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <a
                    href={`/api/bookings/${confirmed.code}/ics`}
                    className="btn-ember-cta inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-full px-4 text-xs font-semibold"
                  >
                    <CalendarPlus className="h-4 w-4" />
                    В календарь
                  </a>
                  <Link
                    href="/info"
                    onClick={handleClose}
                    className="liquid-glass-subtle inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-full px-4 text-xs font-medium text-ink transition hover:border-amber/40"
                  >
                    <MapPin className="h-4 w-4 text-amber-bright" />
                    Как добраться
                  </Link>
                </div>
              </motion.div>
            ) : (
              <div className="space-y-5">
                <div className="flex items-center justify-between border-b border-ink/10 pb-3 text-xs">
                  {holdStatus === 'locking' && (
                    <span className="text-ink-muted">Закрепляем время...</span>
                  )}
                  {holdStatus === 'locked' && (
                    <>
                      <span className="flex items-center gap-2 text-ink-muted">
                        <Clock className="h-3.5 w-3.5 text-amber-bright" />
                        Слот закреплён за вами
                      </span>
                      <span className="font-semibold text-amber-bright tabular-nums">
                        {countdownLabel}
                      </span>
                    </>
                  )}
                  {holdStatus === 'error' && (
                    <span className="text-terracotta">{holdError}</span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4 border-b border-ink/10 pb-4 text-xs">
                  <div>
                    <p className="font-medium text-ink">{formatDateRu(date)}</p>
                    <p className="mt-0.5 text-ink-muted tabular-nums">
                      {minutesToTime(startMinute)} – {minutesToTime(endMinute)} ({durationHours} ч)
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium text-ink tabular-nums">
                      {guestsCount} {pluralRu(guestsCount, ['гость', 'гостя', 'гостей'])}
                    </p>
                    <p className="mt-0.5 text-ink-muted">Усадьба СМОЛА</p>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between text-ink-muted">
                    <span>
                      Баня ({durationHours} ч × {formatRub(pricing.hourlyRate)})
                    </span>
                    <span className="font-medium text-ink tabular-nums">
                      {formatRub(pricing.basePriceTotal)}
                    </span>
                  </div>
                  {pricing.extraGuestsTotal > 0 && (
                    <div className="flex justify-between text-ink-muted">
                      <span>Доп. гости ({pricing.extraGuestsCount} чел.)</span>
                      <span className="font-medium text-ink tabular-nums">
                        {formatRub(pricing.extraGuestsTotal)}
                      </span>
                    </div>
                  )}
                  {pricing.addonsBreakdown.map((a) => (
                    <div key={a.addonId} className="flex justify-between text-ink-muted">
                      <span className="truncate pr-3">
                        {a.title}
                        {a.quantity > 1 ? ` × ${a.quantity}` : ''}
                      </span>
                      <span className="shrink-0 font-medium text-ink tabular-nums">
                        {formatRub(a.lineTotal)}
                      </span>
                    </div>
                  ))}
                  {pricing.discountTotal > 0 && (
                    <div className="flex justify-between text-emerald-muted">
                      <span>
                        Промокод <span className="font-mono">{pricing.appliedPromoCode}</span>
                      </span>
                      <span className="font-medium tabular-nums">
                        −{formatRub(pricing.discountTotal)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-ink/10 pt-2.5 text-sm font-semibold text-ink">
                    <span>Итого</span>
                    <span className="text-base text-amber-bright tabular-nums">
                      {formatRub(pricing.grandTotal)}
                    </span>
                  </div>
                </div>

                <form onSubmit={handleSubmit} className="flex flex-col gap-3.5 pt-1">
                  <div>
                    <label htmlFor="booking-name" className="mb-1 block text-xs text-ink-muted">
                      Имя
                    </label>
                    <input
                      id="booking-name"
                      name="name"
                      autoComplete="name"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Алексей"
                      className="min-h-[46px] w-full rounded-[14px] border border-ink/15 bg-obsidian/75 px-3.5 text-sm text-ink placeholder:text-ink-dim focus:border-amber focus:outline-none focus:ring-2 focus:ring-amber/20"
                    />
                  </div>

                  <div>
                    <label htmlFor="booking-phone" className="mb-1 block text-xs text-ink-muted">
                      Телефон
                    </label>
                    <input
                      id="booking-phone"
                      name="phone"
                      type="tel"
                      autoComplete="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(formatPhoneInputMask(e.target.value))}
                      placeholder="+7 (913) 000-00-00"
                      className="min-h-[46px] w-full rounded-[14px] border border-ink/15 bg-obsidian/75 px-3.5 text-sm text-ink tabular-nums placeholder:text-ink-dim focus:border-amber focus:outline-none focus:ring-2 focus:ring-amber/20"
                    />
                  </div>

                  {!showComment ? (
                    <button
                      type="button"
                      onClick={() => setShowComment(true)}
                      className="self-start py-1 text-xs text-ink-muted underline-offset-4 hover:text-ink hover:underline"
                    >
                      + Пожелание к визиту
                    </button>
                  ) : (
                    <div>
                      <label htmlFor="booking-comment" className="mb-1 block text-xs text-ink-muted">
                        Пожелание
                      </label>
                      <textarea
                        id="booking-comment"
                        rows={2}
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        placeholder="Например, погорячее парную"
                        className="w-full rounded-[14px] border border-ink/15 bg-obsidian/75 p-3 text-sm text-ink placeholder:text-ink-dim focus:border-amber focus:outline-none focus:ring-2 focus:ring-amber/20"
                      />
                    </div>
                  )}

                  {submitError && (
                    <p role="alert" className="text-xs text-terracotta">
                      {submitError}
                    </p>
                  )}

                  <MagneticButton
                    type="submit"
                    variant="primary"
                    sheen
                    disabled={submitting || holdStatus === 'error'}
                    className="min-h-[48px] w-full rounded-full px-6 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <span>
                      {submitting ? 'Оформляем...' : `Забронировать · ${formatRub(pricing.grandTotal)}`}
                    </span>
                    {!submitting && <FlyoutArrow className="h-4 w-4" strokeWidth={2} />}
                  </MagneticButton>
                </form>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
