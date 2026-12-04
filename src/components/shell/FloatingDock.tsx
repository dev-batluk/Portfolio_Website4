'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Calendar, Compass, Flame, MapPin } from 'lucide-react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'framer-motion';

const DOCK_ITEMS = [
  { href: '/', label: 'Главная', icon: Flame },
  { href: '/space', label: 'Пространство', icon: Compass },
  { href: '/booking', label: 'Бронь', icon: Calendar },
  { href: '/info', label: 'Инфо', icon: MapPin },
] as const;

export function FloatingDock() {
  const pathname = usePathname();
  const dockRef = useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const [hoveredHref, setHoveredHref] = useState<string | null>(null);
  const [beamVisible, setBeamVisible] = useState(false);

  const pointerX = useMotionValue(0);
  const smoothPointerX = useSpring(pointerX, { stiffness: 320, damping: 28 });
  const beamBackground = useMotionTemplate`radial-gradient(125px circle at ${smoothPointerX}px 6px, rgba(240, 154, 78, 0.28), transparent 74%)`;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (shouldReduceMotion) return;
    const rect = dockRef.current?.getBoundingClientRect();
    if (!rect) return;
    pointerX.set(e.clientX - rect.left);
    if (!beamVisible) setBeamVisible(true);
  };

  return (
    <nav
      aria-label="Основная навигация"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-3 sm:pb-5"
      style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
    >
      <div
        ref={dockRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => {
          setBeamVisible(false);
          setHoveredHref(null);
        }}
        className="pointer-events-auto relative flex items-center gap-1 overflow-hidden rounded-full border border-ink/12 bg-[#1C1410]/88 p-1.5 backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(247,240,230,0.16),0_16px_40px_rgba(6,4,2,0.72)]"
      >
        {/* Specular amber beam tracking cursor along dock */}
        {!shouldReduceMotion && (
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full transition-opacity duration-300"
            style={{
              opacity: beamVisible ? 1 : 0,
              background: beamBackground,
            }}
          />
        )}

        {DOCK_ITEMS.map((item) => {
          const isActive =
            item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
          const isHovered = hoveredHref === item.href;
          const Icon = item.icon;

          return (
            <motion.div
              key={item.href}
              whileTap={shouldReduceMotion ? undefined : { scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 450, damping: 28 }}
            >
              <Link
                href={item.href}
                onMouseEnter={() => setHoveredHref(item.href)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex min-h-[44px] min-w-[74px] flex-col items-center justify-center gap-0.5 rounded-full px-3 py-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber sm:min-w-[108px] sm:flex-row sm:gap-2 sm:px-4 ${
                  isActive ? 'text-ink' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {isHovered && !isActive && (
                  <motion.span
                    layoutId="dock-hover-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-ink/[0.06]"
                  />
                )}

                {isActive && (
                  <motion.span
                    layoutId="dock-active-tab"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    className="absolute inset-0 rounded-full border border-amber/30 bg-amber/[0.16] shadow-[inset_0_1px_0_rgba(247,240,230,0.14)]"
                  />
                )}

                <motion.span
                  animate={isHovered && !shouldReduceMotion ? { y: -1.5, scale: 1.08 } : { y: 0, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 380, damping: 24 }}
                  className="relative z-10 inline-flex"
                >
                  <Icon
                    className={`h-4 w-4 transition-colors ${
                      isActive || isHovered ? 'text-amber-bright' : ''
                    }`}
                    strokeWidth={1.65}
                  />
                </motion.span>
                <span className="relative z-10 text-[10px] font-medium tracking-wide sm:text-xs">
                  {item.label}
                </span>
              </Link>
            </motion.div>
          );
        })}
      </div>
    </nav>
  );
}
