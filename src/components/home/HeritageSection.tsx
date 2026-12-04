'use client';

import Link from 'next/link';
import type { SettingsRow } from '@/db/schema';
import { FlyoutArrow } from '@/components/ui/MagneticButton';
import { ParallaxImage, Reveal, SpotlightCard } from '@/components/ui/Reveal';
import { MaskTextReveal, ScrollHairline, ScrollInkText } from '@/components/ui/ScrollText';
import { formatRub } from '@/lib/format';

export function HeritageSection({ settings }: { settings: SettingsRow }) {
  return (
    <section className="mx-auto max-w-6xl px-4 pt-20 pb-8 sm:px-8 sm:pt-28">
      <ScrollHairline />
      <div className="grid grid-cols-1 gap-8 pt-10 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <MaskTextReveal
            text="История и ремесло"
            as="h2"
            className="font-sculpt text-4xl leading-[1.05] text-ink sm:text-5xl"
          />
        </div>

        <div className="space-y-4 text-sm leading-relaxed text-ink/90 lg:col-span-7 sm:text-base">
          <ScrollInkText text="Культура новосибирской бани сложилась ещё в 1909 году, когда первые торговые бани Зиновия Фёдорова задали стандарт плотного, но лёгкого пара на берёзовых дровах." />
          <ScrollInkText text="В СМОЛЕ эта традиция перенесена в закрытую лесную усадьбу: чугунные ядра в каменке, мягкий пар без сухого жара и сборы пихты, полыни и чабреца." />
        </div>
      </div>

      {/* Parallax Photo Diptych */}
      <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-12">
        <Reveal delay={0.08} className="sm:col-span-7">
          <figure className="group space-y-3">
            <div className="relative overflow-hidden rounded-[20px] border border-ink/10 bg-slate-dark shadow-[inset_0_1px_0_rgba(247,240,230,0.14)]">
              <ParallaxImage
                src="/images/fedor/arch-09.webp"
                alt="Историческое здание сибирских бань начала XX века"
                className="aspect-[16/10]"
                imgClassName="grayscale contrast-110"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-obsidian/45 via-transparent to-transparent" />
            </div>
            <figcaption className="flex items-baseline justify-between gap-4 border-t border-ink/10 pt-2.5 text-xs">
              <span className="font-medium text-ink">Архитектура городских бань</span>
              <span className="text-[11px] text-ink-muted tabular-nums">1909</span>
            </figcaption>
          </figure>
        </Reveal>

        <Reveal delay={0.16} className="sm:col-span-5">
          <figure className="group space-y-3">
            <div className="relative overflow-hidden rounded-[20px] border border-ink/10 bg-slate-dark shadow-[inset_0_1px_0_rgba(247,240,230,0.14)]">
              <ParallaxImage
                src="/images/fedor/arch-03.webp"
                alt="Чугунные и каменные ядра в парной"
                className="aspect-[16/10] sm:aspect-[4/3]"
                imgClassName="photo-grade"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-obsidian/45 via-transparent to-transparent" />
            </div>
            <figcaption className="flex items-baseline justify-between gap-4 border-t border-ink/10 pt-2.5 text-xs">
              <span className="font-medium text-ink">Чугунные ядра каменки</span>
              <span className="text-[11px] text-ink-muted tabular-nums">85–95°C</span>
            </figcaption>
          </figure>
        </Reveal>
      </div>

      {/* 3-Column Editorial Principles */}
      <Reveal
        delay={0.1}
        className="mt-14 grid grid-cols-1 divide-y divide-ink/10 border-y border-ink/10 sm:grid-cols-3 sm:divide-x sm:divide-y-0"
      >
        <div className="group py-6 transition-colors sm:pr-7">
          <h3 className="font-sculpt text-2xl text-ink transition-colors group-hover:text-amber-bright">
            Печь
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-ink-muted sm:text-sm">
            Ядра из высоколегированного чугуна и габбро-диабаза держат ровный жар до пяти часов.
          </p>
        </div>

        <div className="group py-6 transition-colors sm:px-7">
          <h3 className="font-sculpt text-2xl text-ink transition-colors group-hover:text-amber-bright">
            Травы
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-ink-muted sm:text-sm">
            Запариваем свежие настои пихты, эвкалипта, полыни, чабреца и донника прямо перед заходом.
          </p>
        </div>

        <div className="group py-6 transition-colors sm:pl-7">
          <h3 className="font-sculpt text-2xl text-ink transition-colors group-hover:text-amber-bright">
            Усадьба
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-ink-muted tabular-nums sm:text-sm">
            Территория закрыта целиком под вашу компанию до {settings.maxGuests} гостей. От{' '}
            {formatRub(settings.weekdayHourlyPrice)}/ч.
          </p>
        </div>
      </Reveal>

      {/* Interactive Spotlight Quick Routes */}
      <Reveal delay={0.14} className="mt-10 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        {[
          { href: '/space', title: 'Пространство', sub: 'Парная, чан, гостиная' },
          { href: '/booking', title: 'Расписание', sub: 'Свободные окна на 60 дней' },
          { href: '/info', title: 'Маршрут', sub: settings.address },
        ].map((item) => (
          <Link key={item.href} href={item.href} className="group block">
            <SpotlightCard className="cedar-panel rounded-[20px] px-5 py-4.5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-ink transition-colors group-hover:text-amber-bright">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-muted">{item.sub}</p>
                </div>
                <FlyoutArrow
                  className="h-4 w-4 text-ink-muted transition-colors group-hover:text-amber-bright"
                  strokeWidth={1.8}
                />
              </div>
            </SpotlightCard>
          </Link>
        ))}
      </Reveal>
    </section>
  );
}
