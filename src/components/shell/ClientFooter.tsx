'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Clock, MapPin, Phone } from 'lucide-react';
import type { SettingsRow } from '@/db/schema';
import { normalizePhone } from '@/lib/format';

export function ClientFooter({ settings }: { settings: SettingsRow }) {
  const pathname = usePathname();
  const normalized = normalizePhone(settings.contactPhone);
  const telHref = `tel:${normalized}`;
  const isInfoPage = pathname === '/info';

  return (
    <footer className="relative overflow-hidden border-t border-ink/10 bg-[#140E0A] pt-12 pb-28 sm:pt-16 sm:pb-32">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -bottom-24 mx-auto h-64 max-w-4xl rounded-full"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(222, 122, 53, 0.14) 0%, rgba(222, 122, 53, 0) 68%)',
        }}
      />

      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-8">
        <div className="flex flex-col gap-6 border-b border-ink/10 pb-8 md:flex-row md:items-end md:justify-between">
          <div className="space-y-2.5">
            <p className="font-sculpt text-2xl leading-tight text-ink sm:text-3xl">
              Приватная баня на берёзовых дровах
            </p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-ink-muted sm:text-sm">
              {isInfoPage ? (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-amber-bright" strokeWidth={1.7} />
                  <span>
                    {settings.city}, {settings.address}
                  </span>
                </span>
              ) : (
                <Link
                  href="/info"
                  className="inline-flex items-center gap-1.5 transition hover:text-amber-bright"
                >
                  <MapPin className="h-3.5 w-3.5 text-amber-bright" strokeWidth={1.7} />
                  <span>
                    {settings.city}, {settings.address}
                  </span>
                </Link>
              )}
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-ink-dim" strokeWidth={1.7} />
                <span className="tabular-nums">{settings.workingHoursLabel}</span>
              </span>
            </div>
          </div>

          <a
            href={telHref}
            className="liquid-glass-subtle inline-flex min-h-[42px] items-center gap-2 self-start rounded-full px-4 text-xs font-medium text-ink tabular-nums transition hover:border-amber/40 hover:text-amber-bright md:self-end"
          >
            <Phone className="h-3.5 w-3.5 text-amber-bright" strokeWidth={1.7} />
            <span>{settings.contactPhone}</span>
          </a>
        </div>

        {/* Architectural brand watermark */}
        <div className="pt-7 text-center select-none">
          <p className="font-display text-[15vw] leading-[0.88] font-bold tracking-[0.08em] text-ink/[0.06] uppercase sm:text-[11vw] lg:text-[128px]">
            {settings.brandName}
          </p>
        </div>
      </div>
    </footer>
  );
}
