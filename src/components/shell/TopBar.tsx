'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { FlyoutArrow, MagneticButton } from '@/components/ui/MagneticButton';
import { useAmbient } from './AmbientContext';

export function TopBar() {
  const pathname = usePathname();
  const { nearestSlot } = useAmbient();

  const slotHref = nearestSlot
    ? `/booking?date=${nearestSlot.date}&start=${nearestSlot.startMinute}`
    : '/booking';

  return (
    <header
      className="fixed inset-x-0 top-0 z-40 border-b border-ink/[0.08] bg-[#140F0C]/82 backdrop-blur-2xl shadow-[inset_0_-1px_0_rgba(247,240,230,0.06)]"
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
    >
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-8">
        <Link
          href="/"
          className="group inline-flex items-center gap-2 font-display text-xs font-semibold tracking-[0.22em] text-ink uppercase transition-all duration-300 hover:tracking-[0.28em] hover:text-amber-bright"
        >
          <span>СМОЛА</span>
        </Link>

        <div className="flex items-center gap-5">
          {nearestSlot && (
            <Link
              href={slotHref}
              className="group hidden items-center gap-2.5 text-xs text-ink-muted transition-colors hover:text-ink md:inline-flex"
            >
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="animate-ember-dot h-1.5 w-1.5 rounded-full bg-amber-bright"
                />
                <span>Ближайшее окно:</span>
              </span>
              <span className="relative font-medium text-ink tabular-nums">
                {nearestSlot.label}
                <span className="absolute inset-x-0 -bottom-0.5 h-px origin-left scale-x-0 bg-amber transition-transform duration-300 group-hover:scale-x-100" />
              </span>
            </Link>
          )}

          {pathname !== '/booking' && (
            <MagneticButton
              href={slotHref}
              variant="primary"
              sheen
              className="min-h-[36px] rounded-full px-4 py-1.5 text-xs"
            >
              <span>Забронировать</span>
              <FlyoutArrow className="h-3.5 w-3.5" strokeWidth={2} />
            </MagneticButton>
          )}
        </div>
      </div>
    </header>
  );
}
