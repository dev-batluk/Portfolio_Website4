'use client';

import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';

interface SteamPuff {
  x: number;
  y: number;
  rx: number;
  ry: number;
  vy: number;
  vx: number;
  phase: number;
  alpha: number;
  warm: boolean;
}

function createSteamSprite(size: number, warm: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const half = size / 2;
  const g = ctx.createRadialGradient(half, half, 0, half, half, half);
  if (warm) {
    g.addColorStop(0, 'rgba(247, 232, 212, 1)');
    g.addColorStop(0.55, 'rgba(232, 214, 194, 0.42)');
    g.addColorStop(1, 'rgba(232, 214, 194, 0)');
  } else {
    g.addColorStop(0, 'rgba(247, 240, 230, 1)');
    g.addColorStop(0.5, 'rgba(247, 240, 230, 0.38)');
    g.addColorStop(1, 'rgba(247, 240, 230, 0)');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

/**
 * Multi-layered organic Canvas steam wisps using pre-baked sprites at 0.4x resolution for 60 FPS.
 */
export function SteamLayer({
  className = '',
  intensity = 'normal',
  active = true,
}: {
  className?: string;
  intensity?: 'normal' | 'dense';
  active?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (shouldReduceMotion || !active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let visible = true;
    let width = 0;
    let height = 0;
    const puffs: SteamPuff[] = [];

    const coolSprite = createSteamSprite(128, false);
    const warmSprite = createSteamSprite(128, true);

    const wind = { vx: 0, vy: 0 };
    let lastPt: { x: number; y: number } | null = null;
    let lastScrollY = window.scrollY;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(160, Math.floor(rect.width * 0.4));
      height = Math.max(160, Math.floor(rect.height * 0.4));
      canvas.width = width;
      canvas.height = height;
    };

    const seed = () => {
      puffs.length = 0;
      const count = intensity === 'dense' ? 18 : 12;
      for (let i = 0; i < count; i++) {
        const sizeScale = 0.75 + Math.random() * 0.85;
        puffs.push({
          x: width * (0.12 + Math.random() * 0.76),
          y: height * (0.28 + Math.random() * 0.78),
          rx: Math.min(width * 0.34, 96) * sizeScale,
          ry: Math.min(height * 0.24, 66) * sizeScale,
          vy: 0.1 + Math.random() * 0.14,
          vx: (Math.random() - 0.5) * 0.12,
          phase: Math.random() * Math.PI * 2,
          alpha: intensity === 'dense' ? 0.08 + Math.random() * 0.09 : 0.05 + Math.random() * 0.07,
          warm: i % 4 === 0,
        });
      }
    };

    resize();
    seed();

    const ro = new ResizeObserver(() => resize());
    ro.observe(canvas);

    const io = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    io.observe(canvas);

    const pushWind = (clientX: number, clientY: number) => {
      if (lastPt) {
        const dx = clientX - lastPt.x;
        const dy = clientY - lastPt.y;
        wind.vx = Math.max(-1.4, Math.min(1.4, wind.vx + dx * 0.014));
        wind.vy = Math.max(-1.0, Math.min(1.0, wind.vy + dy * 0.009));
      }
      lastPt = { x: clientX, y: clientY };
    };

    const onMouseMove = (e: MouseEvent) => pushWind(e.clientX, e.clientY);
    const onTouchMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t) pushWind(t.clientX, t.clientY);
    };
    const onTouchEnd = () => {
      lastPt = null;
    };
    const onScroll = () => {
      const dy = window.scrollY - lastScrollY;
      lastScrollY = window.scrollY;
      wind.vy = Math.max(-1.2, Math.min(1.2, wind.vy - dy * 0.006));
    };

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });

    let tick = 0;
    let cancelled = false;
    const render = () => {
      if (cancelled) return;
      rafId = requestAnimationFrame(render);
      if (!visible) return;
      tick++;

      wind.vx *= 0.95;
      wind.vy *= 0.94;

      ctx.clearRect(0, 0, width, height);

      for (const p of puffs) {
        p.y -= p.vy - wind.vy * 0.3;
        p.x += p.vx + Math.sin(tick * 0.009 + p.phase) * 0.16 + wind.vx * 0.4;

        if (p.y < -p.ry * 1.4) {
          p.y = height + p.ry * 0.6;
          p.x = width * (0.14 + Math.random() * 0.72);
        } else if (p.y > height + p.ry * 1.4) {
          p.y = height * 0.4;
        }
        if (p.x < -p.rx) p.x = width + p.rx * 0.6;
        if (p.x > width + p.rx) p.x = -p.rx * 0.6;

        const lifeTop = Math.min(1, Math.max(0, (p.y + p.ry * 0.5) / (height * 0.45)));
        const lifeBottom = Math.min(
          1,
          Math.max(0, (height + p.ry * 0.6 - p.y) / (height * 0.35))
        );
        const alpha = p.alpha * lifeTop * lifeBottom;
        if (alpha <= 0.002) continue;

        ctx.globalAlpha = alpha;
        ctx.drawImage(p.warm ? warmSprite : coolSprite, p.x - p.rx, p.y - p.ry, p.rx * 2, p.ry * 2);
      }
      ctx.globalAlpha = 1;
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('scroll', onScroll);
    };
  }, [active, intensity, shouldReduceMotion]);

  if (shouldReduceMotion) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
}
