'use client';

import { useRef, useState } from 'react';
import {
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import { ArrowDown } from 'lucide-react';
import { EmberField } from '@/components/ui/EmberField';
import { FlyoutArrow, MagneticButton } from '@/components/ui/MagneticButton';
import { SteamLayer } from '@/components/ui/SteamLayer';

interface ScrollPortalProps {
  brandName: string;
  city: string;
  address: string;
  weekdayPrice: number;
}

export function ScrollPortal({
  brandName,
  city,
  address,
}: ScrollPortalProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion();

  const [vis, setVis] = useState({ a1: true, a2: false, a3: false, a4: false });

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end end'],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 26,
    mass: 0.3,
  });

  // 3D scene tilt from mouse or touch (only active at hero start)
  const normX = useMotionValue(0);
  const normY = useMotionValue(0);

  // Active act gating: keep only visible act(s) active to preserve 60 FPS
  useMotionValueEvent(smoothProgress, 'change', (v) => {
    if (v > 0.12) {
      normX.set(0);
      normY.set(0);
    }
    const next = {
      a1: v < 0.31,
      a2: v >= 0.13 && v <= 0.57,
      a3: v >= 0.41 && v <= 0.83,
      a4: v >= 0.67,
    };
    setVis((prev) =>
      prev.a1 === next.a1 && prev.a2 === next.a2 && prev.a3 === next.a3 && prev.a4 === next.a4
        ? prev
        : next
    );
  });

  const tiltY = useSpring(useTransform(normX, [-1, 1], [-2.4, 2.4]), {
    stiffness: 180,
    damping: 26,
  });
  const tiltX = useSpring(useTransform(normY, [-1, 1], [2.0, -2.0]), {
    stiffness: 180,
    damping: 26,
  });
  const shiftX = useSpring(useTransform(normX, [-1, 1], [-9, 9]), {
    stiffness: 180,
    damping: 26,
  });
  const shiftY = useSpring(useTransform(normY, [-1, 1], [-7, 7]), {
    stiffness: 180,
    damping: 26,
  });
  const titleShiftX = useSpring(useTransform(normX, [-1, 1], [-14, 14]), {
    stiffness: 160,
    damping: 24,
  });

  const handlePointer = (clientX: number, clientY: number) => {
    if (shouldReduceMotion || smoothProgress.get() > 0.12) return;
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const nx = ((clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((clientY - rect.top) / rect.height - 0.5) * 2;
    normX.set(Math.max(-1, Math.min(1, nx)));
    normY.set(Math.max(-1, Math.min(1, ny)));
  };

  const resetPointer = () => {
    normX.set(0);
    normY.set(0);
  };

  // Act 1: GPU fly-through into the glowing glass doorway
  const act1Scale = useTransform(smoothProgress, [0, 0.28], [1.04, 2.05]);
  const act1Opacity = useTransform(smoothProgress, [0.18, 0.29], [1, 0]);
  const titleY = useTransform(smoothProgress, [0, 0.23], [0, 74]);
  const titleOpacity = useTransform(smoothProgress, [0.09, 0.22], [0.96, 0]);
  const hud1Opacity = useTransform(smoothProgress, [0, 0.14], [1, 0]);
  const thresholdGlowOpacity = useTransform(smoothProgress, [0.1, 0.2, 0.29], [0, 0.65, 0]);

  // Act 2: Lounge GPU scale-up + opacity from doorway center
  const act2PortalScale = useTransform(smoothProgress, [0.15, 0.26], [0.54, 1]);
  const act2PortalRadius = useTransform(smoothProgress, [0.15, 0.25], [24, 0]);
  const act2Opacity = useTransform(smoothProgress, [0.14, 0.22, 0.46, 0.55], [0, 1, 1, 0]);
  const act2InnerScale = useTransform(smoothProgress, [0.24, 0.54], [1.0, 1.08]);
  const act2TextOpacity = useTransform(smoothProgress, [0.22, 0.28, 0.44, 0.5], [0, 1, 1, 0]);
  const act2TextY = useTransform(smoothProgress, [0.22, 0.29], [20, 0]);

  // Act 3: Steam room & stove GPU portal
  const act3PortalScale = useTransform(smoothProgress, [0.43, 0.54], [0.56, 1]);
  const act3PortalRadius = useTransform(smoothProgress, [0.43, 0.53], [24, 0]);
  const act3Opacity = useTransform(smoothProgress, [0.42, 0.5, 0.72, 0.81], [0, 1, 1, 0]);
  const act3InnerScale = useTransform(smoothProgress, [0.52, 0.8], [1.0, 1.08]);
  const act3TextOpacity = useTransform(smoothProgress, [0.5, 0.56, 0.7, 0.76], [0, 1, 1, 0]);
  const act3TextY = useTransform(smoothProgress, [0.5, 0.57], [20, 0]);

  // Act 4: Siberian Chan outdoors GPU portal
  const act4PortalScale = useTransform(smoothProgress, [0.69, 0.8], [0.56, 1]);
  const act4PortalRadius = useTransform(smoothProgress, [0.69, 0.79], [24, 0]);
  const act4Opacity = useTransform(smoothProgress, [0.68, 0.77], [0, 1]);
  const act4InnerScale = useTransform(smoothProgress, [0.76, 1], [1.06, 1]);
  const act4TextOpacity = useTransform(smoothProgress, [0.76, 0.83], [0, 1]);
  const act4TextY = useTransform(smoothProgress, [0.76, 0.83], [20, 0]);

  if (shouldReduceMotion) {
    return (
      <section className="mx-auto max-w-6xl space-y-6 px-4 pt-20 pb-12 sm:px-8">
        <div className="relative aspect-[16/9] overflow-hidden rounded-[22px] border border-ink/12">
          <img
            src="/images/portal-facade.webp"
            alt="Фасад бани СМОЛА"
            className="h-full w-full object-cover"
          />
          <div className="editorial-vignette absolute inset-0" />
          <div className="absolute inset-x-0 bottom-0 p-6 sm:p-10">
            <h1 className="font-display text-4xl font-bold tracking-wider text-ink sm:text-6xl">
              {brandName}
            </h1>
            <p className="mt-2 text-sm text-ink/90">
              {city}, {address}
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section ref={containerRef} className="relative h-[420vh] w-full bg-obsidian">
      <div
        ref={stageRef}
        onMouseMove={(e) => handlePointer(e.clientX, e.clientY)}
        onMouseLeave={resetPointer}
        onTouchMove={(e) => {
          const t = e.touches[0];
          if (t) handlePointer(t.clientX, t.clientY);
        }}
        onTouchEnd={resetPointer}
        style={{ touchAction: 'pan-y' }}
        className="sticky top-0 h-dvh w-full overflow-hidden bg-obsidian"
      >
        {/* ACT 1: DEPTH HERO FACADE & DOORWAY FLY-THROUGH */}
        <motion.div
          style={{
            opacity: act1Opacity,
            visibility: vis.a1 ? 'visible' : 'hidden',
          }}
          className="absolute inset-0 overflow-hidden"
        >
          <div aria-hidden="true" className="mobile-portal-sky pointer-events-none absolute inset-0 sm:hidden" />

          <motion.div
            style={{
              scale: act1Scale,
              rotateX: tiltX,
              rotateY: tiltY,
              x: shiftX,
              y: shiftY,
              transformPerspective: 1100,
            }}
            className="absolute inset-0 origin-[50%_50%] will-change-transform sm:origin-[50%_64%]"
          >
            <div className="absolute inset-x-0 top-[20%] h-[min(96vw,48dvh)] sm:inset-0 sm:h-full">
              <div className="mobile-portal-fade absolute inset-0">
                <img
                  src="/images/portal-facade.webp"
                  alt="Фасад приватной бани СМОЛА в сосновом бору"
                  className="absolute inset-0 h-full w-full object-cover object-center"
                />
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[#120D0A]/14" />
              </div>

              {/* Living hearth pulse inside glass cabin doorway (pure gradient, zero blur filter) */}
              <div
                aria-hidden="true"
                className="animate-hearth pointer-events-none absolute top-[69%] left-1/2 h-36 w-36 -translate-x-1/2 -translate-y-1/2 rounded-full sm:h-56 sm:w-56"
                style={{
                  background:
                    'radial-gradient(circle, rgba(240, 154, 78, 0.52) 0%, rgba(222, 122, 53, 0.2) 38%, rgba(222, 122, 53, 0) 70%)',
                }}
              />

              {/* Monumental title sandwiched behind roof ridge */}
              <motion.div
                style={{ y: titleY, x: titleShiftX, opacity: titleOpacity }}
                className="pointer-events-none absolute inset-x-0 top-[9%] flex justify-center will-change-transform sm:top-[11%]"
              >
                <h1 className="font-display text-[16.2vw] leading-none font-bold tracking-[0.05em] text-ink uppercase select-none drop-shadow-[0_14px_40px_rgba(18,13,10,0.65)] sm:text-[12.5vw] sm:tracking-[0.06em] md:text-[11.2vw]">
                  {brandName}
                </h1>
              </motion.div>

              <img
                src="/images/portal-facade-roof.png"
                alt=""
                aria-hidden="true"
                className="mobile-portal-roof-fade pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
              />
            </div>
          </motion.div>

          {/* Warm threshold bloom during doorway pass-through (pure radial gradient) */}
          <motion.div
            aria-hidden="true"
            style={{ opacity: thresholdGlowOpacity }}
            className="pointer-events-none absolute inset-0"
          >
            <div
              className="absolute top-[50%] left-1/2 h-[70vh] w-[65vw] -translate-x-1/2 -translate-y-1/2 rounded-full sm:top-[60%]"
              style={{
                background:
                  'radial-gradient(circle, rgba(240, 154, 78, 0.34) 0%, rgba(222, 122, 53, 0.12) 45%, rgba(222, 122, 53, 0) 74%)',
              }}
            />
          </motion.div>

          <EmberField density="rich" active={vis.a1} className="z-[5]" />
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,#120D0A_0%,#120D0A_24%,rgba(18,13,10,0.42)_40%,transparent_56%)] sm:bg-gradient-to-t sm:from-obsidian sm:via-obsidian/35 sm:to-transparent" />

          <motion.div
            style={{ opacity: hud1Opacity }}
            className="absolute inset-x-0 bottom-24 z-10 mx-auto flex max-w-6xl flex-col gap-3.5 px-5 sm:flex-row sm:items-end sm:justify-between sm:gap-4 sm:px-10"
          >
            <div>
              <p className="font-sculpt text-[28px] leading-[1.12] text-ink sm:text-5xl sm:leading-tight">
                Баня на дровах в сосновом бору
              </p>
              <p className="mt-1.5 text-xs tracking-wide text-ink/82 sm:text-sm">
                {city} · {address}
              </p>
            </div>
            <div className="liquid-glass-subtle inline-flex items-center gap-2 self-start rounded-full px-4 py-2 text-xs text-ink sm:self-end">
              <ArrowDown
                className="animate-scroll-cue h-3.5 w-3.5 text-amber-bright"
                strokeWidth={1.7}
              />
              <span>Листайте</span>
            </div>
          </motion.div>
        </motion.div>

        {/* ACT 2: LOUNGE */}
        <motion.div
          style={{
            opacity: act2Opacity,
            visibility: vis.a2 ? 'visible' : 'hidden',
          }}
          className="bg-obsidian absolute inset-0 flex flex-col justify-center gap-6 overflow-hidden px-4 pt-16 pb-24 sm:block sm:bg-transparent sm:p-0"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[38%] left-1/2 h-[340px] w-[340px] -translate-x-1/2 -translate-y-1/2 rounded-full sm:hidden"
            style={{
              background:
                'radial-gradient(circle, rgba(222, 122, 53, 0.14) 0%, rgba(222, 122, 53, 0) 68%)',
            }}
          />

          <motion.div
            style={{
              scale: act2PortalScale,
              borderRadius: act2PortalRadius,
            }}
            className="relative aspect-[5/4] max-h-[45dvh] w-full shrink-0 origin-center overflow-hidden will-change-transform sm:absolute sm:inset-0 sm:aspect-auto sm:h-full sm:max-h-none sm:origin-[50%_62%]"
          >
            <div className="relative h-full w-full overflow-hidden rounded-[22px] border border-ink/14 shadow-[0_24px_60px_-16px_rgba(0,0,0,0.85)] sm:rounded-none sm:border-0 sm:shadow-none">
              <motion.div
                style={{ scale: act2InnerScale, transformOrigin: '50% 48%' }}
                className="absolute inset-0 will-change-transform"
              >
                <img
                  src="/images/portal-lounge.webp"
                  alt="Кедровая комната отдыха с дровяным камином"
                  className="absolute inset-0 h-full w-full object-cover object-[30%_center] brightness-[1.24] contrast-[1.04] sm:object-center sm:brightness-100 sm:contrast-100"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 hidden bg-[#120D0A]/12 sm:block"
                />
                <div
                  aria-hidden="true"
                  className="animate-hearth pointer-events-none absolute bottom-[12%] left-[12%] h-44 w-44 rounded-full sm:bottom-[18%] sm:left-[14%] sm:h-80 sm:w-80"
                  style={{
                    background:
                      'radial-gradient(circle, rgba(240, 154, 78, 0.42) 0%, rgba(222, 122, 53, 0.14) 44%, rgba(222, 122, 53, 0) 70%)',
                  }}
                />
              </motion.div>
            </div>
          </motion.div>
          <div className="pointer-events-none absolute inset-0 hidden bg-gradient-to-t from-obsidian via-obsidian/40 to-transparent sm:block" />

          <motion.div
            style={{ opacity: act2TextOpacity, y: act2TextY }}
            className="relative z-10 w-full px-1 sm:absolute sm:inset-x-0 sm:bottom-24 sm:mx-auto sm:max-w-6xl sm:px-10"
          >
            <h2 className="font-sculpt text-[32px] leading-[1.08] text-ink sm:text-6xl sm:leading-none">
              Гостиная у камина
            </h2>
            <p className="mt-2 text-sm text-ink/85 sm:mt-2.5 sm:text-base">
              Кедр, живой огонь и самовар на алтайских травах
            </p>
          </motion.div>
        </motion.div>

        {/* ACT 3: STEAM ROOM & STOVE */}
        <motion.div
          style={{
            opacity: act3Opacity,
            visibility: vis.a3 ? 'visible' : 'hidden',
          }}
          className="bg-obsidian absolute inset-0 flex flex-col justify-center gap-6 overflow-hidden px-4 pt-16 pb-24 sm:block sm:bg-transparent sm:p-0"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[38%] left-1/2 h-[340px] w-[340px] -translate-x-1/2 -translate-y-1/2 rounded-full sm:hidden"
            style={{
              background:
                'radial-gradient(circle, rgba(222, 122, 53, 0.14) 0%, rgba(222, 122, 53, 0) 68%)',
            }}
          />

          <motion.div
            style={{
              scale: act3PortalScale,
              borderRadius: act3PortalRadius,
            }}
            className="relative aspect-[5/4] max-h-[45dvh] w-full shrink-0 origin-center overflow-hidden will-change-transform sm:absolute sm:inset-0 sm:aspect-auto sm:h-full sm:max-h-none sm:origin-[50%_62%]"
          >
            <div className="relative h-full w-full overflow-hidden rounded-[22px] border border-ink/14 shadow-[0_24px_60px_-16px_rgba(0,0,0,0.85)] sm:rounded-none sm:border-0 sm:shadow-none">
              <motion.div
                style={{ scale: act3InnerScale, transformOrigin: '50% 45%' }}
                className="absolute inset-0 will-change-transform"
              >
                <img
                  src="/images/fedor/arch-01.webp"
                  alt="Подача воды на раскалённую каменку в парной"
                  className="absolute inset-0 h-full w-full object-cover object-[58%_center] brightness-[1.04] sm:object-center sm:brightness-100"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 hidden bg-[#120D0A]/14 sm:block"
                />
              </motion.div>
            </div>
          </motion.div>
          <SteamLayer intensity="dense" active={vis.a3} className="z-[4] opacity-40 sm:opacity-100" />
          <div className="pointer-events-none absolute inset-0 hidden bg-gradient-to-t from-obsidian via-obsidian/45 to-transparent sm:block" />

          <motion.div
            style={{ opacity: act3TextOpacity, y: act3TextY }}
            className="relative z-10 w-full px-1 sm:absolute sm:inset-x-0 sm:bottom-24 sm:mx-auto sm:max-w-6xl sm:px-10"
          >
            <h2 className="font-sculpt text-[32px] leading-[1.08] text-ink sm:text-6xl sm:leading-none">
              Липовая парная
            </h2>
            <p className="mt-2 text-sm text-ink/85 sm:mt-2.5 sm:text-base">
              Чугунные ядра, закрытая каменка и мягкий пар
            </p>
          </motion.div>
        </motion.div>

        {/* ACT 4: SIBERIAN CHAN */}
        <motion.div
          style={{
            opacity: act4Opacity,
            visibility: vis.a4 ? 'visible' : 'hidden',
          }}
          className="bg-obsidian absolute inset-0 flex flex-col justify-center gap-6 overflow-hidden px-4 pt-16 pb-24 sm:block sm:bg-transparent sm:p-0"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[38%] left-1/2 h-[340px] w-[340px] -translate-x-1/2 -translate-y-1/2 rounded-full sm:hidden"
            style={{
              background:
                'radial-gradient(circle, rgba(222, 122, 53, 0.14) 0%, rgba(222, 122, 53, 0) 68%)',
            }}
          />

          <motion.div
            style={{
              scale: act4PortalScale,
              borderRadius: act4PortalRadius,
            }}
            className="relative aspect-[5/4] max-h-[45dvh] w-full shrink-0 origin-center overflow-hidden will-change-transform sm:absolute sm:inset-0 sm:aspect-auto sm:h-full sm:max-h-none sm:origin-[50%_62%]"
          >
            <div className="relative h-full w-full overflow-hidden rounded-[22px] border border-ink/14 shadow-[0_24px_60px_-16px_rgba(0,0,0,0.85)] sm:rounded-none sm:border-0 sm:shadow-none">
              <motion.div
                style={{ scale: act4InnerScale, transformOrigin: '50% 50%' }}
                className="absolute inset-0 will-change-transform"
              >
                <img
                  src="/images/portal-chan.webp"
                  alt="Сибирский банный чан на дровах под открытым небом"
                  className="absolute inset-0 h-full w-full object-cover object-[46%_58%] brightness-[1.34] contrast-[1.08] saturate-[1.08] sm:object-center sm:brightness-[1.12] sm:contrast-[1.04] sm:saturate-100"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 hidden bg-[#120D0A]/14 sm:block"
                />
              </motion.div>
            </div>
          </motion.div>
          <SteamLayer intensity="dense" active={vis.a4} className="z-[4] opacity-45 sm:opacity-100" />
          <EmberField density="subtle" active={vis.a4} className="z-[5]" />
          <div className="pointer-events-none absolute inset-0 hidden bg-gradient-to-t from-obsidian via-obsidian/45 to-transparent sm:block" />

          <motion.div
            style={{ opacity: act4TextOpacity, y: act4TextY }}
            className="relative z-10 flex w-full flex-col gap-4 px-1 sm:absolute sm:inset-x-0 sm:bottom-24 sm:mx-auto sm:max-w-6xl sm:flex-row sm:items-end sm:justify-between sm:gap-5 sm:px-10"
          >
            <div>
              <h2 className="font-sculpt text-[32px] leading-[1.08] text-ink sm:text-6xl sm:leading-none">
                Сибирский чан
              </h2>
              <p className="mt-2 text-sm text-ink/85 sm:mt-2.5 sm:text-base">
                Горячий хвойный отвар под открытым небом
              </p>
            </div>

            <MagneticButton
              href="/booking"
              variant="primary"
              sheen
              className="min-h-[48px] self-start rounded-full px-6 py-2.5 text-sm sm:self-end"
            >
              <span>Выбрать время</span>
              <FlyoutArrow className="h-4 w-4" strokeWidth={2} />
            </MagneticButton>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
