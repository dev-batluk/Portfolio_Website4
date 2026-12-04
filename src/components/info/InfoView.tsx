'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown, Clock, Copy, Navigation, Phone } from 'lucide-react';
import type { MediaItemRow, SettingsRow, SiteContentRow } from '@/db/schema';
import { FlyoutArrow, MagneticButton } from '@/components/ui/MagneticButton';
import { Reveal } from '@/components/ui/Reveal';
import { MaskTextReveal } from '@/components/ui/ScrollText';
import { normalizePhone } from '@/lib/format';

const DarkMap = dynamic(() => import('./DarkMap').then((m) => m.DarkMap), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-slate-dark text-xs text-ink-muted">
      Загрузка карты...
    </div>
  ),
});

export function InfoView({
  settings,
  entryMedia,
  rules,
}: {
  settings: SettingsRow;
  entryMedia: MediaItemRow[];
  rules: SiteContentRow[];
}) {
  const [openRuleId, setOpenRuleId] = useState<number | null>(rules[0]?.id ?? null);
  const [copied, setCopied] = useState(false);

  const lat = settings.coordinatesLat;
  const lng = settings.coordinatesLng;
  const coordsLabel = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;

  const yandexUrl = `https://yandex.ru/maps/?rtext=~${lat},${lng}&rtt=auto`;
  const dgisUrl = `https://2gis.ru/routeSearch/rsType/car/to/${lng},${lat}`;
  const cleanTel = normalizePhone(settings.contactPhone);

  const copyCoords = async () => {
    try {
      await navigator.clipboard.writeText(coordsLabel);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 pt-20 pb-16 sm:px-8 sm:pt-24 sm:pb-24">
      <div className="mb-8">
        <MaskTextReveal
          text="Как добраться"
          as="h1"
          className="font-sculpt text-4xl text-ink sm:text-6xl"
        />
      </div>

      {/* Map + bar anchored below */}
      <Reveal delay={0.06}>
        <section className="cedar-panel overflow-hidden rounded-[22px]">
          <div className="h-[340px] w-full sm:h-[440px]">
            <DarkMap
              lat={lat}
              lng={lng}
              brandName={settings.brandName}
              address={settings.address}
            />
          </div>

          <div className="flex flex-col gap-4 border-t border-ink/10 bg-obsidian/70 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div>
              <p className="text-sm font-semibold text-ink sm:text-base">
                {settings.city}, {settings.address}
              </p>
              <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
                {settings.workingHoursLabel}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <MagneticButton
                href={yandexUrl}
                target="_blank"
                rel="noopener noreferrer"
                variant="primary"
                sheen
                className="min-h-[42px] rounded-full px-4 py-2 text-xs"
              >
                <Navigation className="h-3.5 w-3.5" />
                <span>Яндекс Навигатор</span>
              </MagneticButton>
              <a
                href={dgisUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="liquid-glass-subtle group inline-flex min-h-[42px] items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium text-ink transition hover:border-amber/40"
              >
                <span>2ГИС</span>
                <FlyoutArrow className="h-3.5 w-3.5 text-amber-bright" strokeWidth={1.8} />
              </a>
              <button
                type="button"
                onClick={copyCoords}
                className="liquid-glass-subtle inline-flex min-h-[42px] items-center gap-1.5 rounded-full px-3.5 py-2 text-xs text-ink-muted transition hover:border-amber/40 hover:text-ink"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-muted" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span className={copied ? 'text-emerald-muted' : 'font-mono text-[11px]'}>
                  {copied ? 'Скопировано' : coordsLabel}
                </span>
              </button>
            </div>
          </div>
        </section>
      </Reveal>

      {/* Entry & Parking */}
      {entryMedia.length > 0 && (
        <section className="mt-14 border-t border-ink/10 pt-10">
          <Reveal className="mb-6 flex items-baseline justify-between">
            <h2 className="font-sculpt text-3xl text-ink sm:text-4xl">Въезд и парковка</h2>
            <span className="text-xs text-ink-muted tabular-nums">4 места у ворот</span>
          </Reveal>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            {entryMedia.map((item, idx) => (
              <Reveal key={item.id} delay={idx * 0.08}>
                <div className="group space-y-2.5">
                  <div className="h-[230px] overflow-hidden rounded-[20px] border border-ink/10 bg-slate-dark shadow-[inset_0_1px_0_rgba(247,240,230,0.14)] sm:h-[280px]">
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="photo-grade h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                    />
                  </div>
                  <p className="border-t border-ink/10 pt-2 text-sm font-medium text-ink transition-colors group-hover:text-amber-bright">
                    {item.title}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* Rules + Direct Contacts */}
      <section className="mt-16 grid grid-cols-1 gap-10 border-t border-ink/10 pt-12 lg:grid-cols-12">
        <Reveal className="lg:col-span-8">
          <MaskTextReveal
            text="Правила"
            as="h2"
            className="mb-6 font-sculpt text-3xl text-ink sm:text-4xl"
          />

          <div className="divide-y divide-ink/10 border-y border-ink/10">
            {rules.map((rule) => {
              const isOpen = openRuleId === rule.id;
              return (
                <div
                  key={rule.id}
                  className={`transition-colors ${
                    isOpen ? 'border-l-2 border-l-amber pl-4' : 'pl-0'
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenRuleId(isOpen ? null : rule.id)}
                    className="flex min-h-[54px] w-full items-center justify-between gap-4 py-4 text-left transition-colors hover:text-amber-bright focus-visible:outline-2 focus-visible:outline-amber"
                  >
                    <span className="text-sm font-medium text-ink sm:text-base">
                      {rule.title}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-ink-muted transition-transform duration-300 ${
                        isOpen ? 'rotate-180 text-amber-bright' : ''
                      }`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25 }}
                        className="overflow-hidden"
                      >
                        <p className="pb-5 text-xs leading-relaxed text-ink-muted sm:text-sm">
                          {rule.body}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </Reveal>

        <Reveal delay={0.1} className="lg:col-span-4">
          <div className="cedar-panel space-y-4 rounded-[22px] p-5.5">
            <h3 className="font-sculpt text-2xl text-ink">Контакты</h3>

            <div className="divide-y divide-ink/10 border-t border-ink/10">
              <a
                href={`tel:${cleanTel}`}
                className="flex min-h-[48px] items-center gap-3 py-3.5 transition hover:text-amber-bright"
              >
                <Phone className="h-4 w-4 text-amber-bright" strokeWidth={1.6} />
                <div>
                  <p className="text-sm font-semibold text-ink tabular-nums">
                    {settings.contactPhone}
                  </p>
                  <p className="text-[11px] text-ink-muted">Администратор</p>
                </div>
              </a>

              <div className="flex items-center gap-3 py-3.5">
                <Clock className="h-4 w-4 text-ink-dim" strokeWidth={1.6} />
                <p className="text-xs font-medium text-ink tabular-nums">
                  {settings.workingHoursLabel}
                </p>
              </div>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
