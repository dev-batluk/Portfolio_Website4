'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useMotionValue, useReducedMotion } from 'framer-motion';
import { Check, Copy, Hand, RotateCcw } from 'lucide-react';
import type { SteamPromoConfigRow } from '@/db/schema';
import { FlyoutArrow, MagneticButton } from '@/components/ui/MagneticButton';
import { Reveal } from '@/components/ui/Reveal';
import { MaskTextReveal } from '@/components/ui/ScrollText';

interface StaticBead {
  x: number;
  y: number;
  r: number;
  stretch: number;
  alpha: number;
}

interface DripBead {
  x: number;
  y: number;
  r: number;
  vy: number;
  wobblePhase: number;
}

interface SparkParticle {
  id: number;
  dx: number;
  dy: number;
  size: number;
}

const GRID_COLS = 18;
const GRID_ROWS = 12;

export function SteamWipeCard({ config }: { config: SteamPromoConfigRow }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const fogCanvasRef = useRef<HTMLCanvasElement>(null);
  const dropCanvasRef = useRef<HTMLCanvasElement>(null);
  const wipedCellsRef = useRef<Uint8Array>(new Uint8Array(GRID_COLS * GRID_ROWS));
  const wipedCountRef = useRef(0);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const isDrawingRef = useRef(false);
  const evapRafRef = useRef<number>(0);
  const evapSafetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
  const hasInteractedRef = useRef(false);

  const staticBeadsRef = useRef<StaticBead[]>([]);
  const dripsRef = useRef<DripBead[]>([]);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const isVisibleRef = useRef(true);

  const shouldReduceMotion = useReducedMotion();

  const [revealed, setRevealed] = useState(false);
  const revealedRef = useRef(false);
  const [evaporated, setEvaporated] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [wipePct, setWipePct] = useState(0);
  const [imageLoaded, setImageLoaded] = useState(false);

  // Water-ring cursor tracker (mouse only, 0 re-renders)
  const cursorX = useMotionValue(-200);
  const cursorY = useMotionValue(-200);
  const [cursorActive, setCursorActive] = useState(false);
  const [cursorDiameter, setCursorDiameter] = useState(84);

  // Promo copy + ember burst
  const [copiedPromo, setCopiedPromo] = useState(false);
  const [sparks, setSparks] = useState<SparkParticle[]>([]);

  const drawRefractiveDroplet = useCallback(
    (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, stretch: number, alpha: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, stretch);

      ctx.beginPath();
      ctx.arc(r * 0.22, r * 0.34, r * 1.12, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(6, 4, 2, ${alpha * 0.55})`;
      ctx.fill();

      const g = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.08, 0, 0, r);
      g.addColorStop(0, `rgba(255, 250, 242, ${alpha * 0.14})`);
      g.addColorStop(0.68, `rgba(220, 208, 194, ${alpha * 0.26})`);
      g.addColorStop(1, `rgba(247, 240, 230, ${alpha * 0.72})`);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, r * 0.14, r * 0.72, 0.25, Math.PI - 0.25);
      ctx.strokeStyle = `rgba(255, 232, 198, ${alpha * 0.65})`;
      ctx.lineWidth = Math.max(0.6, r * 0.18);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(-r * 0.34, -r * 0.34, Math.max(0.55, r * 0.24), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.95, alpha + 0.3)})`;
      ctx.fill();

      ctx.restore();
    },
    []
  );

  const renderFogLayer = useCallback((w: number, h: number) => {
    const fogCanvas = fogCanvasRef.current;
    if (!fogCanvas) return;
    const ctx = fogCanvas.getContext('2d');
    if (!ctx) return;

    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = '#211813';
    ctx.fillRect(0, 0, w, h);

    // Cross-browser frosted blur via downscaled offscreen buffer (<1ms, works on Safari/Firefox/Chrome)
    if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0) {
      const tiny = document.createElement('canvas');
      tiny.width = 72;
      tiny.height = 42;
      const tctx = tiny.getContext('2d');
      if (tctx) {
        tctx.imageSmoothingEnabled = true;
        tctx.imageSmoothingQuality = 'high';
        const img = imgRef.current;
        const scale = Math.max(tiny.width / img.naturalWidth, tiny.height / img.naturalHeight);
        const dw = img.naturalWidth * scale;
        const dh = img.naturalHeight * scale;
        tctx.drawImage(img, (tiny.width - dw) / 2, (tiny.height - dh) / 2, dw, dh);

        ctx.save();
        ctx.globalAlpha = 0.78;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(tiny, 0, 0, w, h);
        ctx.restore();
      }
    }

    const baseMist = ctx.createRadialGradient(w * 0.5, h * 0.48, 30, w * 0.5, h * 0.5, w * 0.78);
    baseMist.addColorStop(0, 'rgba(232, 224, 212, 0.52)');
    baseMist.addColorStop(0.55, 'rgba(196, 184, 172, 0.45)');
    baseMist.addColorStop(1, 'rgba(34, 24, 19, 0.68)');
    ctx.fillStyle = baseMist;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 20; i++) {
      const cx = ((i * 67 + 19) % 100) * 0.01 * w;
      const cy = ((i * 43 + 11) % 100) * 0.01 * h;
      const rad = Math.max(w, h) * (0.14 + (i % 5) * 0.045);
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
      g.addColorStop(0, i % 2 === 0 ? 'rgba(247, 240, 230, 0.14)' : 'rgba(170, 155, 142, 0.12)');
      g.addColorStop(1, 'rgba(247, 240, 230, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }

    const microCount = w < 520 ? 750 : 1250;
    for (let i = 0; i < microCount; i++) {
      const mx = Math.random() * w;
      const my = Math.random() * h;
      const mr = 0.65 + Math.random() * 1.3;
      const ma = 0.12 + Math.random() * 0.24;
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(252, 246, 238, ${ma})`;
      ctx.fill();
    }
  }, []);

  const seedDroplets = useCallback((w: number, h: number) => {
    const count = w < 520 ? 50 : 80;
    const beads: StaticBead[] = [];
    for (let i = 0; i < count; i++) {
      const big = i % 6 === 0;
      beads.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: big ? 3.1 + Math.random() * 2.8 : 1.3 + Math.random() * 1.7,
        stretch: big ? 1.18 + Math.random() * 0.24 : 1.06,
        alpha: big ? 0.55 + Math.random() * 0.28 : 0.34 + Math.random() * 0.24,
      });
    }
    staticBeadsRef.current = beads;

    dripsRef.current = Array.from({ length: 4 }, (_, i) => ({
      x: w * (0.2 + i * 0.2) + (Math.random() - 0.5) * 40,
      y: Math.random() * (h * 0.4),
      r: 2.8 + Math.random() * 1.6,
      vy: 0.18 + Math.random() * 0.16,
      wobblePhase: Math.random() * Math.PI * 2,
    }));
  }, []);

  const resetGlass = useCallback(() => {
    cancelAnimationFrame(evapRafRef.current);
    if (evapSafetyTimerRef.current) {
      clearTimeout(evapSafetyTimerRef.current);
      evapSafetyTimerRef.current = null;
    }

    const fog = fogCanvasRef.current;
    const drop = dropCanvasRef.current;
    const container = containerRef.current;
    if (!fog || !drop || !container) return;

    const rect = container.getBoundingClientRect();
    const w = Math.max(300, Math.floor(rect.width));
    const h = Math.max(220, Math.floor(rect.height));

    lastSizeRef.current = { w, h };
    fog.width = w;
    fog.height = h;
    drop.width = w;
    drop.height = h;

    const brushR = Math.max(32, Math.min(50, w * 0.08));
    setCursorDiameter(Math.round(brushR * 2));

    wipedCellsRef.current = new Uint8Array(GRID_COLS * GRID_ROWS);
    wipedCountRef.current = 0;
    revealedRef.current = false;
    hasInteractedRef.current = false;
    lastPointRef.current = null;
    isDrawingRef.current = false;

    setWipePct(0);
    setRevealed(false);
    setEvaporated(false);
    setHasInteracted(false);

    seedDroplets(w, h);
    renderFogLayer(w, h);
  }, [renderFogLayer, seedDroplets]);

  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = config.imageUrl;
    img.onload = () => {
      imgRef.current = img;
      setImageLoaded(true);
      if (!revealedRef.current && !hasInteractedRef.current) {
        resetGlass();
      }
    };
    img.onerror = () => {
      if (!revealedRef.current && !hasInteractedRef.current) {
        resetGlass();
      }
    };
  }, [config.imageUrl, resetGlass]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const ro = new ResizeObserver((entries) => {
      if (revealedRef.current || hasInteractedRef.current) return;
      const entry = entries[0];
      if (!entry) return;
      const nextW = Math.floor(entry.contentRect.width);
      const nextH = Math.floor(entry.contentRect.height);
      const dw = Math.abs(nextW - lastSizeRef.current.w);
      const dh = Math.abs(nextH - lastSizeRef.current.h);
      if (dw > 16 || dh > 16) {
        resetGlass();
      }
    });
    ro.observe(container);

    const io = new IntersectionObserver(
      (entries) => {
        isVisibleRef.current = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    io.observe(container);

    return () => {
      ro.disconnect();
      io.disconnect();
    };
  }, [resetGlass]);

  useEffect(() => {
    return () => {
      cancelAnimationFrame(evapRafRef.current);
      if (evapSafetyTimerRef.current) {
        clearTimeout(evapSafetyTimerRef.current);
      }
    };
  }, []);

  // Trigger radial wave evaporation when 42% threshold reached or button clicked
  const triggerEvaporation = useCallback(() => {
    if (revealedRef.current) return;
    revealedRef.current = true;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    setRevealed(true);
    setCursorActive(false);

    const drop = dropCanvasRef.current;
    if (drop) {
      const dctx = drop.getContext('2d');
      dctx?.clearRect(0, 0, drop.width, drop.height);
    }

    const fog = fogCanvasRef.current;
    if (!fog || shouldReduceMotion) {
      if (fog) {
        const ctx = fog.getContext('2d');
        ctx?.clearRect(0, 0, fog.width, fog.height);
      }
      setEvaporated(true);
      return;
    }

    const ctx = fog.getContext('2d');
    if (!ctx) {
      setEvaporated(true);
      return;
    }

    const w = fog.width;
    const h = fog.height;
    const maxRadius = Math.hypot(w / 2, h / 2) * 1.18;
    const start = performance.now();
    const duration = 620;

    if (evapSafetyTimerRef.current) clearTimeout(evapSafetyTimerRef.current);
    evapSafetyTimerRef.current = setTimeout(() => {
      ctx.clearRect(0, 0, w, h);
      setEvaporated(true);
      evapSafetyTimerRef.current = null;
    }, 760);

    const animateWave = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const r = eased * maxRadius;

      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      const grad = ctx.createRadialGradient(
        w / 2,
        h / 2,
        Math.max(0, r * 0.55),
        w / 2,
        h / 2,
        Math.max(1, r)
      );
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(0.75, 'rgba(0,0,0,0.88)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, Math.max(1, r), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (progress < 1) {
        evapRafRef.current = requestAnimationFrame(animateWave);
      } else {
        if (evapSafetyTimerRef.current) {
          clearTimeout(evapSafetyTimerRef.current);
          evapSafetyTimerRef.current = null;
        }
        ctx.clearRect(0, 0, w, h);
        setEvaporated(true);
      }
    };

    evapRafRef.current = requestAnimationFrame(animateWave);
  }, [shouldReduceMotion]);

  // Live droplet & gravity drip loop — stops immediately on reveal
  useEffect(() => {
    if (revealed || evaporated) return;
    let rafId = 0;
    let frame = 0;

    const tick = () => {
      rafId = requestAnimationFrame(tick);
      if (!isVisibleRef.current || revealedRef.current) return;
      frame++;

      const fog = fogCanvasRef.current;
      const drop = dropCanvasRef.current;
      if (!fog || !drop) return;
      const dctx = drop.getContext('2d');
      const fctx = fog.getContext('2d');
      if (!dctx || !fctx) return;

      const w = drop.width;
      const h = drop.height;
      dctx.clearRect(0, 0, w, h);

      for (const b of staticBeadsRef.current) {
        drawRefractiveDroplet(dctx, b.x, b.y, b.r, b.stretch, b.alpha);
      }

      // Only carve clear trails once user starts wiping; before interaction, drips glisten over frost cleanly
      if (hasInteractedRef.current) {
        fctx.save();
        fctx.globalCompositeOperation = 'destination-out';
        for (const drip of dripsRef.current) {
          drip.y += drip.vy;
          drip.x += Math.sin(frame * 0.04 + drip.wobblePhase) * 0.12;

          if (drip.y > h + 12) {
            drip.y = -8;
            drip.x = 24 + Math.random() * (w - 48);
          }

          const trailGrad = fctx.createRadialGradient(
            drip.x,
            drip.y,
            drip.r * 0.15,
            drip.x,
            drip.y,
            drip.r * 1.45
          );
          trailGrad.addColorStop(0, 'rgba(0,0,0,0.95)');
          trailGrad.addColorStop(1, 'rgba(0,0,0,0)');
          fctx.fillStyle = trailGrad;
          fctx.beginPath();
          fctx.arc(drip.x, drip.y, drip.r * 1.45, 0, Math.PI * 2);
          fctx.fill();

          drawRefractiveDroplet(dctx, drip.x, drip.y, drip.r, 1.35, 0.85);
        }
        fctx.restore();
      } else {
        for (const drip of dripsRef.current) {
          drip.y += drip.vy;
          drip.x += Math.sin(frame * 0.04 + drip.wobblePhase) * 0.12;
          if (drip.y > h + 12) {
            drip.y = -8;
            drip.x = 24 + Math.random() * (w - 48);
          }
          drawRefractiveDroplet(dctx, drip.x, drip.y, drip.r, 1.35, 0.82);
        }
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [drawRefractiveDroplet, revealed, evaporated]);

  const eraseAt = (x: number, y: number) => {
    const fog = fogCanvasRef.current;
    if (!fog || revealedRef.current) return;
    const ctx = fog.getContext('2d');
    if (!ctx) return;

    if (!hasInteractedRef.current) {
      hasInteractedRef.current = true;
      setHasInteracted(true);
    }

    const brushRadius = Math.max(32, Math.min(50, fog.width * 0.08));
    const prev = lastPointRef.current ?? { x, y };
    const dist = Math.hypot(x - prev.x, y - prev.y);
    const steps = Math.max(1, Math.ceil(dist / 8));

    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';

    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const px = prev.x + (x - prev.x) * t;
      const py = prev.y + (y - prev.y) * t;

      const grad = ctx.createRadialGradient(px, py, brushRadius * 0.12, px, py, brushRadius);
      grad.addColorStop(0, 'rgba(0, 0, 0, 1)');
      grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.88)');
      grad.addColorStop(0.85, 'rgba(0, 0, 0, 0.35)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(
        px,
        py,
        brushRadius * (0.94 + Math.random() * 0.14),
        brushRadius * (0.9 + Math.random() * 0.16),
        Math.random() * Math.PI,
        0,
        Math.PI * 2
      );
      ctx.fill();

      staticBeadsRef.current = staticBeadsRef.current.filter(
        (b) => Math.hypot(b.x - px, b.y - py) > brushRadius * 0.72
      );

      if (s === steps && Math.random() < 0.18 && dripsRef.current.length < 10) {
        dripsRef.current.push({
          x: px + (Math.random() - 0.5) * 14,
          y: py + brushRadius * 0.35,
          r: 2.6 + Math.random() * 1.4,
          vy: 0.24 + Math.random() * 0.22,
          wobblePhase: Math.random() * Math.PI * 2,
        });
      }

      const colMin = Math.max(0, Math.floor(((px - brushRadius * 0.68) / fog.width) * GRID_COLS));
      const colMax = Math.min(
        GRID_COLS - 1,
        Math.floor(((px + brushRadius * 0.68) / fog.width) * GRID_COLS)
      );
      const rowMin = Math.max(0, Math.floor(((py - brushRadius * 0.68) / fog.height) * GRID_ROWS));
      const rowMax = Math.min(
        GRID_ROWS - 1,
        Math.floor(((py + brushRadius * 0.68) / fog.height) * GRID_ROWS)
      );

      for (let r = rowMin; r <= rowMax; r++) {
        for (let c = colMin; c <= colMax; c++) {
          const idx = r * GRID_COLS + c;
          if (wipedCellsRef.current[idx] === 0) {
            wipedCellsRef.current[idx] = 1;
            wipedCountRef.current += 1;
          }
        }
      }
    }
    ctx.restore();

    lastPointRef.current = { x, y };
    const pct = Math.round((wipedCountRef.current / (GRID_COLS * GRID_ROWS)) * 100);
    setWipePct(pct);
    if (pct >= 42) {
      triggerEvaporation();
    }
  };

  const getLocalPoint = (clientX: number, clientY: number) => {
    const canvas = fogCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handleCopyPromo = async () => {
    try {
      await navigator.clipboard.writeText(config.promoCode);
      setCopiedPromo(true);
      if (!shouldReduceMotion) {
        const now = Date.now();
        setSparks(
          Array.from({ length: 16 }, (_, i) => {
            const angle = (i / 16) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
            const dist = 34 + Math.random() * 44;
            return {
              id: now + i,
              dx: Math.cos(angle) * dist,
              dy: Math.sin(angle) * dist,
              size: 3 + Math.random() * 3.5,
            };
          })
        );
        setTimeout(() => setSparks([]), 700);
      }
      setTimeout(() => setCopiedPromo(false), 2200);
    } catch {
      // Clipboard blocked
    }
  };

  if (!config.isEnabled) return null;

  const discountBadge =
    config.discountType === 'percent'
      ? `−${config.discountValue}%`
      : `−${config.discountValue.toLocaleString('ru-RU')} ₽`;

  return (
    <section className="relative z-10 mx-auto max-w-6xl px-4 pt-16 pb-16 sm:px-8 sm:pt-20 sm:pb-24">
      <div className="mb-6 flex flex-col gap-2 border-t border-ink/12 pt-10 sm:flex-row sm:items-end sm:justify-between">
        <MaskTextReveal
          text="Запотевшее стекло"
          as="h2"
          className="font-sculpt text-3xl text-ink sm:text-5xl"
        />
        <span className="text-xs font-medium text-ink-muted tabular-nums">
          {revealed ? 'Скидка открыта' : `${Math.min(100, Math.round((wipePct / 42) * 100))}%`}
        </span>
      </div>

      <Reveal delay={0.08}>
        <div
          ref={containerRef}
          className={`relative flex min-h-[340px] w-full flex-col overflow-hidden rounded-[22px] border bg-slate-dark transition-all duration-700 sm:block sm:aspect-[16/9] sm:min-h-0 ${
            revealed
              ? 'border-amber/40 shadow-[inset_0_1px_0_rgba(247,240,230,0.18),0_22px_56px_-18px_rgba(222,122,53,0.34)]'
              : 'border-ink/14 shadow-[inset_0_1px_0_rgba(247,240,230,0.14),0_18px_40px_-18px_rgba(4,3,2,0.8)]'
          }`}
        >
          {/* Crisp revealed image */}
          <img
            src={config.imageUrl}
            alt={config.headline}
            className={`photo-grade absolute inset-0 h-full w-full object-cover transition-transform duration-1000 ${
              revealed ? 'scale-100' : 'scale-[1.03]'
            } ${imageLoaded ? 'opacity-100' : 'opacity-85'}`}
          />
          <div className="editorial-vignette pointer-events-none absolute inset-0" />

          {/* Diagonal glass sheen sweep on evaporation */}
          {revealed && !shouldReduceMotion && (
            <motion.div
              aria-hidden="true"
              initial={{ x: '-120%', opacity: 0.7 }}
              animate={{ x: '160%', opacity: 0 }}
              transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-ink/25 to-transparent"
            />
          )}

          {/* Underlay offer — locked to z-0 behind fog, promoted to z-20 on reveal */}
          <div
            className={`relative flex flex-1 flex-col justify-between gap-6 p-4 sm:absolute sm:inset-0 sm:gap-0 sm:p-9 ${
              revealed ? 'z-20' : 'z-0 pointer-events-none'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="liquid-glass-subtle rounded-full px-3 py-1 text-xs font-semibold text-amber-bright tabular-nums sm:px-3.5">
                {discountBadge}
              </span>
              {revealed && (
                <button
                  type="button"
                  onClick={resetGlass}
                  className="liquid-glass-subtle inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-[11px] text-ink/85 transition hover:border-amber/40 hover:text-ink sm:min-h-[36px] sm:px-3.5 sm:text-xs"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Запотеть снова
                </button>
              )}
            </div>

            <div className="space-y-3.5 sm:space-y-4">
              <div className="max-w-lg space-y-1.5">
                <h3 className="font-sculpt text-2xl leading-[1.12] text-ink sm:text-5xl sm:leading-tight">
                  {config.headline}
                </h3>
                <p className="text-xs leading-relaxed text-ink/85 sm:text-sm">
                  {config.subheadline}
                </p>
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
                <div className="relative flex w-full sm:inline-flex sm:w-auto">
                  <button
                    type="button"
                    onClick={handleCopyPromo}
                    title="Скопировать промокод"
                    className="liquid-glass group inline-flex min-h-[44px] w-full items-center justify-between gap-2.5 rounded-full px-4 py-2 transition hover:border-amber/50 active:scale-[0.97] sm:min-h-[46px] sm:w-auto sm:justify-start"
                  >
                    <span className="font-mono text-sm font-semibold tracking-widest text-amber-bright uppercase">
                      {config.promoCode}
                    </span>
                    <span className="inline-flex items-center gap-1 border-l border-ink/15 pl-2.5 text-[11px] text-ink-muted transition group-hover:text-ink">
                      {copiedPromo ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-muted" />
                          <span className="text-emerald-muted">Скопировано</span>
                        </>
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </span>
                  </button>

                  {sparks.map((s) => (
                    <motion.span
                      key={s.id}
                      aria-hidden="true"
                      initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
                      animate={{ x: s.dx, y: s.dy, opacity: 0, scale: 0.2 }}
                      transition={{ duration: 0.62, ease: [0.22, 1, 0.36, 1] }}
                      style={{ width: s.size, height: s.size }}
                      className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-bright shadow-[0_0_8px_rgba(240,154,78,0.9)]"
                    />
                  ))}
                </div>

                <MagneticButton
                  href={`/booking?promo=${encodeURIComponent(config.promoCode)}`}
                  variant="primary"
                  sheen
                  className="min-h-[44px] w-full rounded-full px-5 py-2 text-xs sm:min-h-[46px] sm:w-auto sm:px-6 sm:text-sm"
                >
                  <span>Применить к брони</span>
                  <FlyoutArrow className="h-4 w-4" strokeWidth={2} />
                </MagneticButton>
              </div>
            </div>
          </div>

          {/* Fog & Micro-Beads Canvas */}
          <canvas
            ref={fogCanvasRef}
            onPointerEnter={(e) => {
              if (revealedRef.current || e.pointerType !== 'mouse') return;
              const rect = e.currentTarget.getBoundingClientRect();
              cursorX.set(e.clientX - rect.left);
              cursorY.set(e.clientY - rect.top);
              setCursorActive(true);
            }}
            onPointerLeave={() => {
              setCursorActive(false);
            }}
            onPointerDown={(e) => {
              if (revealedRef.current) return;
              isDrawingRef.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              if (e.pointerType === 'mouse') {
                const rect = e.currentTarget.getBoundingClientRect();
                cursorX.set(e.clientX - rect.left);
                cursorY.set(e.clientY - rect.top);
                setCursorActive(true);
              } else {
                setCursorActive(false);
              }
              const pt = getLocalPoint(e.clientX, e.clientY);
              lastPointRef.current = pt;
              eraseAt(pt.x, pt.y);
            }}
            onPointerMove={(e) => {
              if (revealedRef.current) return;
              if (e.pointerType === 'mouse') {
                const rect = e.currentTarget.getBoundingClientRect();
                cursorX.set(e.clientX - rect.left);
                cursorY.set(e.clientY - rect.top);
              }
              if (!isDrawingRef.current) return;
              const pt = getLocalPoint(e.clientX, e.clientY);
              eraseAt(pt.x, pt.y);
            }}
            onPointerUp={() => {
              isDrawingRef.current = false;
              lastPointRef.current = null;
            }}
            onPointerCancel={() => {
              isDrawingRef.current = false;
              lastPointRef.current = null;
              setCursorActive(false);
            }}
            className={`absolute inset-0 z-10 h-full w-full touch-none transition-opacity duration-500 ${
              evaporated
                ? 'pointer-events-none opacity-0'
                : revealed
                  ? 'pointer-events-none opacity-95'
                  : 'cursor-none opacity-100'
            }`}
            aria-label="Запотевшее стекло с промокодом"
          />

          {/* Refractive Water Droplets & Gravity Drips Canvas */}
          <canvas
            ref={dropCanvasRef}
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 z-10 h-full w-full transition-opacity duration-500 ${
              revealed ? 'opacity-0' : 'opacity-100'
            }`}
          />

          {/* Tactile Water-Ring Cursor (mouse only) */}
          {!revealed && !shouldReduceMotion && cursorActive && (
            <motion.div
              aria-hidden="true"
              style={{
                x: cursorX,
                y: cursorY,
                width: cursorDiameter,
                height: cursorDiameter,
                marginLeft: -cursorDiameter / 2,
                marginTop: -cursorDiameter / 2,
              }}
              className="pointer-events-none absolute top-0 left-0 z-20 rounded-full border border-ink/50 bg-ink/[0.06] shadow-[inset_0_2px_6px_rgba(255,255,255,0.28),0_0_18px_rgba(240,154,78,0.18)]"
            />
          )}

          {/* Subtle glass hint badge */}
          {!revealed && !hasInteracted && (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
              <div className="liquid-glass inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs text-ink">
                <Hand className="h-3.5 w-3.5 text-amber-bright" />
                <span>Проведите, чтобы стереть пар</span>
              </div>
            </div>
          )}
        </div>
      </Reveal>

      {!revealed && (
        <div className="mt-3 flex justify-end">
          <button
            type="button"
            onClick={triggerEvaporation}
            className="liquid-glass-subtle min-h-[36px] rounded-full px-4 py-1.5 text-xs text-ink-muted transition hover:border-amber/45 hover:text-ink"
          >
            Стереть стекло
          </button>
        </div>
      )}
    </section>
  );
}
