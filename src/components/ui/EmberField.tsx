'use client';

import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';

interface Ember {
  x: number;
  y: number;
  r: number;
  vy: number;
  swayAmp: number;
  swaySpeed: number;
  phase: number;
  flickerSpeed: number;
  alpha: number;
  depth: 'far' | 'mid' | 'near';
}

function createEmberSprite(size: number, near: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const half = size / 2;
  const g = ctx.createRadialGradient(half, half, 0, half, half, half);
  if (near) {
    g.addColorStop(0, 'rgba(255, 212, 160, 0.78)');
    g.addColorStop(0.35, 'rgba(240, 154, 78, 0.45)');
    g.addColorStop(1, 'rgba(222, 122, 53, 0)');
  } else {
    g.addColorStop(0, 'rgba(255, 224, 180, 1)');
    g.addColorStop(0.45, 'rgba(222, 122, 53, 0.72)');
    g.addColorStop(1, 'rgba(222, 122, 53, 0)');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

export function EmberField({
  className = '',
  density = 'normal',
  active = true,
}: {
  className?: string;
  density?: 'subtle' | 'normal' | 'rich';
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
    const embers: Ember[] = [];

    const sharpSprite = createEmberSprite(48, false);
    const bokehSprite = createEmberSprite(64, true);

    const pointerImpulse = { vx: 0, vy: 0 };
    let lastPointer: { x: number; y: number } | null = null;
    let lastScrollY = window.scrollY;
    let scrollImpulse = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(220, Math.floor(rect.width * 0.75));
      height = Math.max(220, Math.floor(rect.height * 0.75));
      canvas.width = width;
      canvas.height = height;
    };

    const seed = () => {
      embers.length = 0;
      const total = density === 'subtle' ? 12 : density === 'rich' ? 28 : 20;
      const nearCount = density === 'subtle' ? 2 : density === 'rich' ? 4 : 3;

      for (let i = 0; i < total; i++) {
        const isNear = i < nearCount;
        const isFar = !isNear && i % 2 === 0;
        const depth: Ember['depth'] = isNear ? 'near' : isFar ? 'far' : 'mid';

        embers.push({
          x: Math.random() * width,
          y: Math.random() * height,
          r: isNear
            ? 2.6 + Math.random() * 2.2
            : isFar
              ? 0.55 + Math.random() * 0.65
              : 0.95 + Math.random() * 1.15,
          vy: isNear
            ? 0.28 + Math.random() * 0.2
            : isFar
              ? 0.1 + Math.random() * 0.14
              : 0.18 + Math.random() * 0.22,
          swayAmp: isNear ? 0.35 + Math.random() * 0.35 : 0.18 + Math.random() * 0.32,
          swaySpeed: 0.008 + Math.random() * 0.014,
          phase: Math.random() * Math.PI * 2,
          flickerSpeed: 0.025 + Math.random() * 0.04,
          alpha: isNear
            ? 0.2 + Math.random() * 0.16
            : isFar
              ? 0.16 + Math.random() * 0.22
              : 0.28 + Math.random() * 0.34,
          depth,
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

    const handlePointer = (clientX: number, clientY: number) => {
      if (lastPointer) {
        const dx = clientX - lastPointer.x;
        const dy = clientY - lastPointer.y;
        pointerImpulse.vx = Math.max(-2.4, Math.min(2.4, pointerImpulse.vx + dx * 0.028));
        pointerImpulse.vy = Math.max(-1.8, Math.min(1.8, pointerImpulse.vy + dy * 0.02));
      }
      lastPointer = { x: clientX, y: clientY };
    };

    const onMouseMove = (e: MouseEvent) => handlePointer(e.clientX, e.clientY);
    const onTouchMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t) handlePointer(t.clientX, t.clientY);
    };
    const onTouchEnd = () => {
      lastPointer = null;
    };
    const onScroll = () => {
      const dy = window.scrollY - lastScrollY;
      lastScrollY = window.scrollY;
      scrollImpulse = Math.max(-3.5, Math.min(3.5, scrollImpulse + dy * 0.02));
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

      pointerImpulse.vx *= 0.94;
      pointerImpulse.vy *= 0.94;
      scrollImpulse *= 0.92;

      ctx.clearRect(0, 0, width, height);
      for (const e of embers) {
        const depthFactor = e.depth === 'near' ? 1.35 : e.depth === 'mid' ? 0.8 : 0.35;

        e.y -=
          e.vy +
          Math.abs(scrollImpulse) * 0.2 * depthFactor -
          pointerImpulse.vy * 0.2 * depthFactor;
        e.x +=
          Math.sin(tick * e.swaySpeed + e.phase) * e.swayAmp +
          pointerImpulse.vx * 0.3 * depthFactor;

        if (e.y < -18) {
          e.y = height + 18;
          e.x = Math.random() * width;
        } else if (e.y > height + 24) {
          e.y = -14;
        }
        if (e.x < -18) e.x = width + 18;
        if (e.x > width + 18) e.x = -18;

        const fadeEdge = Math.min(1, e.y / 110) * Math.min(1, (height - e.y) / 70);
        const flicker = 0.78 + Math.sin(tick * e.flickerSpeed + e.phase) * 0.22;
        const a = e.alpha * Math.max(0.14, fadeEdge) * flicker;

        const haloRadius = e.depth === 'near' ? e.r * 4.5 : e.r * 3.2;
        const sprite = e.depth === 'near' ? bokehSprite : sharpSprite;
        ctx.globalAlpha = a;
        ctx.drawImage(sprite, e.x - haloRadius, e.y - haloRadius, haloRadius * 2, haloRadius * 2);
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
  }, [active, density, shouldReduceMotion]);

  if (shouldReduceMotion) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
}
