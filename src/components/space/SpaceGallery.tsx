'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { MediaItemRow, SiteContentRow } from '@/db/schema';
import { Reveal, SpotlightCard } from '@/components/ui/Reveal';
import { MaskTextReveal } from '@/components/ui/ScrollText';

const ZONES = [
  { id: 'all', label: 'Всё' },
  { id: 'steam', label: 'Парная' },
  { id: 'chan', label: 'Чан' },
  { id: 'lounge', label: 'Гостиная' },
  { id: 'territory', label: 'Территория' },
] as const;

const ZONE_LABELS: Record<string, string> = {
  steam: 'Парная',
  chan: 'Чан и купели',
  lounge: 'Гостиная',
  territory: 'Территория',
  entry: 'Въезд',
};

const ZONE_ATMOSPHERE: Record<string, string> = {
  steam: '85–95°C · Массив липы',
  chan: '+41°C · Хвойный отвар',
  lounge: 'Живой камин · Кедр',
  territory: 'Закрытый сосновый бор',
};

export function SpaceGallery({
  media,
  included,
}: {
  media: MediaItemRow[];
  included: SiteContentRow[];
}) {
  const [activeZone, setActiveZone] = useState<(typeof ZONES)[number]['id']>('all');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const shouldReduceMotion = useReducedMotion();

  const galleryItems = useMemo(() => {
    const publicMedia = media.filter((m) => m.zone !== 'entry');
    if (activeZone === 'all') return publicMedia;
    return publicMedia.filter((m) => m.zone === activeZone);
  }, [media, activeZone]);

  const activePhoto = lightboxIndex !== null ? galleryItems[lightboxIndex] ?? null : null;

  const goPrev = useCallback(() => {
    setLightboxIndex((idx) => {
      if (idx === null || galleryItems.length === 0) return null;
      return (idx - 1 + galleryItems.length) % galleryItems.length;
    });
  }, [galleryItems.length]);

  const goNext = useCallback(() => {
    setLightboxIndex((idx) => {
      if (idx === null || galleryItems.length === 0) return null;
      return (idx + 1) % galleryItems.length;
    });
  }, [galleryItems.length]);

  const handleSelectZone = (zoneId: (typeof ZONES)[number]['id']) => {
    setActiveZone(zoneId);
    setLightboxIndex(null);
    if (typeof window !== 'undefined' && window.scrollY > 16) {
      window.requestAnimationFrame(() => {
        window.scrollTo({
          top: 0,
          behavior: shouldReduceMotion ? 'auto' : 'smooth',
        });
      });
    }
  };

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      if (e.key === 'ArrowLeft') goPrev();
      if (e.key === 'ArrowRight') goNext();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIndex, goPrev, goNext]);

  // Balanced 12-col span calculation: pairs sum to 12 ([7,5] then [5,7]), lone last card spans 12
  const getColSpanClass = (idx: number, total: number) => {
    const isLastOdd = total % 2 === 1 && idx === total - 1;
    if (isLastOdd) return 'sm:col-span-12';
    const pairIdx = Math.floor(idx / 2);
    const isFirstInPair = idx % 2 === 0;
    if (pairIdx % 2 === 0) {
      return isFirstInPair ? 'sm:col-span-7' : 'sm:col-span-5';
    }
    return isFirstInPair ? 'sm:col-span-5' : 'sm:col-span-7';
  };

  return (
    <LayoutGroup>
      <div className="mx-auto max-w-6xl px-4 pt-20 pb-16 [overflow-anchor:none] sm:px-8 sm:pt-24 sm:pb-24">
        <div className="mb-6">
          <MaskTextReveal
            text="Пространство"
            as="h1"
            className="font-sculpt text-4xl text-ink sm:text-6xl"
          />
        </div>

        {/* Clean sticky underline tab bar */}
        <div className="sticky top-14 z-20 -mx-4 mb-8 border-y border-ink/10 bg-[#140F0C]/90 px-4 backdrop-blur-2xl sm:-mx-8 sm:px-8">
          <div className="no-scrollbar flex items-center gap-5 overflow-x-auto sm:gap-7">
            {ZONES.map((z) => {
              const isActive = activeZone === z.id;
              return (
                <button
                  key={z.id}
                  type="button"
                  onClick={() => handleSelectZone(z.id)}
                  className={`relative min-h-[44px] shrink-0 py-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-amber sm:text-sm ${
                    isActive ? 'text-ink' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {z.label}
                  {isActive && (
                    <motion.span
                      layoutId="space-tab-underline"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className="absolute inset-x-0 bottom-0 h-[2px] bg-amber-bright shadow-[0_0_12px_rgba(240,154,78,0.65)]"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Zero-gap balanced 12-col editorial grid with smooth layout transitions */}
        <div className="grid min-h-[280px] grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-12">
          <AnimatePresence mode="popLayout">
            {galleryItems.map((item, idx) => {
              const colClass = getColSpanClass(idx, galleryItems.length);
              const isLightboxTarget = activePhoto?.id === item.id;
              const atmosphere = ZONE_ATMOSPHERE[item.zone];

              return (
                <motion.div
                  key={item.id}
                  layout={!shouldReduceMotion}
                  initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  className={colClass}
                >
                  <button
                    type="button"
                    onClick={() => setLightboxIndex(idx)}
                    className="group w-full text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber"
                  >
                    <div className="relative h-[240px] w-full overflow-hidden rounded-[20px] border border-ink/12 bg-slate-dark shadow-[inset_0_1px_0_rgba(247,240,230,0.14)] sm:h-[360px]">
                      {isLightboxTarget && !shouldReduceMotion ? (
                        <div className="h-full w-full bg-slate-dark" />
                      ) : (
                        <motion.div
                          layoutId={shouldReduceMotion ? undefined : `space-photo-${item.id}`}
                          className="h-full w-full"
                        >
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            loading={idx < 4 ? 'eager' : 'lazy'}
                            className="photo-grade h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.05]"
                          />
                        </motion.div>
                      )}

                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-obsidian/65 via-transparent to-transparent opacity-40 transition-opacity duration-300 group-hover:opacity-100" />

                      {atmosphere && (
                        <span className="liquid-glass-subtle pointer-events-none absolute bottom-3.5 left-3.5 translate-y-2 rounded-full px-3 py-1 text-[11px] font-medium text-ink opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                          {atmosphere}
                        </span>
                      )}
                    </div>

                    <div className="mt-3 flex items-baseline justify-between gap-3 border-t border-ink/10 pt-2.5">
                      <h2 className="truncate text-sm font-medium text-ink transition-colors group-hover:text-amber-bright sm:text-base">
                        {item.title}
                      </h2>
                      <span className="shrink-0 text-xs text-ink-muted">
                        {ZONE_LABELS[item.zone] ?? item.zone}
                      </span>
                    </div>
                  </button>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>

        {/* What's already included */}
        <section className="mt-20 border-t border-ink/10 pt-12">
          <div className="mb-8">
            <MaskTextReveal
              text="Что входит в аренду"
              as="h2"
              className="font-sculpt text-3xl text-ink sm:text-4xl"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {included.map((row) => (
              <Reveal key={row.id}>
                <SpotlightCard className="cedar-panel h-full rounded-[20px] p-5.5">
                  <h3 className="text-sm font-semibold text-ink sm:text-base">{row.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-muted sm:text-[13px]">
                    {row.body}
                  </p>
                </SpotlightCard>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Lightbox with seamless shared-element morph */}
        <AnimatePresence>
          {activePhoto && lightboxIndex !== null && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex flex-col bg-obsidian/94 backdrop-blur-2xl"
            >
              <div className="flex items-center justify-between border-b border-ink/10 px-4 py-3.5 sm:px-8">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-medium text-amber-bright tabular-nums">
                    {lightboxIndex + 1} / {galleryItems.length}
                  </span>
                  <span className="text-xs text-ink-muted">
                    {ZONE_LABELS[activePhoto.zone] ?? activePhoto.zone}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setLightboxIndex(null)}
                  aria-label="Закрыть просмотр"
                  className="liquid-glass-subtle flex h-10 w-10 items-center justify-center rounded-full text-ink transition hover:border-amber/45 hover:text-amber-bright"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="relative flex flex-1 items-center justify-center overflow-hidden px-4 py-6">
                <motion.div
                  key={activePhoto.id}
                  drag="x"
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.2}
                  onDragEnd={(_e, info) => {
                    if (info.offset.x < -60) goNext();
                    else if (info.offset.x > 60) goPrev();
                  }}
                  className="relative max-h-[72dvh] max-w-4xl cursor-grab active:cursor-grabbing"
                >
                  <motion.div
                    layoutId={shouldReduceMotion ? undefined : `space-photo-${activePhoto.id}`}
                    transition={{ type: 'spring', stiffness: 310, damping: 30 }}
                    className="overflow-hidden rounded-[20px] border border-ink/14 bg-slate-dark shadow-[0_24px_64px_rgba(4,3,2,0.85)]"
                  >
                    <img
                      src={activePhoto.imageUrl}
                      alt={activePhoto.title}
                      className="photo-grade max-h-[72dvh] w-auto object-contain select-none"
                      draggable={false}
                    />
                  </motion.div>
                </motion.div>

                {galleryItems.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={goPrev}
                      aria-label="Предыдущее фото"
                      className="liquid-glass-subtle absolute left-3 hidden h-11 w-11 items-center justify-center rounded-full text-ink transition hover:border-amber/45 hover:text-amber-bright sm:left-8 sm:flex"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                    <button
                      type="button"
                      onClick={goNext}
                      aria-label="Следующее фото"
                      className="liquid-glass-subtle absolute right-3 hidden h-11 w-11 items-center justify-center rounded-full text-ink transition hover:border-amber/45 hover:text-amber-bright sm:right-8 sm:flex"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </button>
                  </>
                )}
              </div>

              <div className="border-t border-ink/10 px-5 py-4 text-center sm:px-8">
                <p className="font-sculpt text-2xl text-ink">{activePhoto.title}</p>
                {activePhoto.caption && (
                  <p className="mt-1 text-xs text-ink-muted">{activePhoto.caption}</p>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </LayoutGroup>
  );
}
