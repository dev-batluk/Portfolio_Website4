'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'framer-motion';

interface MagneticButtonProps {
  children: React.ReactNode;
  href?: string;
  onClick?: () => void;
  type?: 'button' | 'submit';
  disabled?: boolean;
  className?: string;
  target?: string;
  rel?: string;
  variant?: 'primary' | 'glass' | 'custom';
  sheen?: boolean;
}

/**
 * Dual diagonal arrow indicator: current arrow exits top-right while a twin enters from bottom-left.
 */
export function FlyoutArrow({
  className = 'h-4 w-4',
  strokeWidth = 2,
}: {
  className?: string;
  strokeWidth?: number;
}) {
  return (
    <span className="relative inline-flex items-center justify-center overflow-hidden">
      <ArrowUpRight
        className={`${className} transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-[120%] group-hover:-translate-y-[120%] group-active:translate-x-[120%] group-active:-translate-y-[120%]`}
        strokeWidth={strokeWidth}
      />
      <ArrowUpRight
        aria-hidden="true"
        className={`${className} absolute -translate-x-[120%] translate-y-[120%] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0 group-hover:translate-y-0 group-active:translate-x-0 group-active:translate-y-0`}
        strokeWidth={strokeWidth}
      />
    </span>
  );
}

export function MagneticButton({
  children,
  href,
  onClick,
  type = 'button',
  disabled = false,
  className = '',
  target,
  rel,
  variant = 'custom',
  sheen = false,
}: MagneticButtonProps) {
  const ref = useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const [hovered, setHovered] = useState(false);

  const outerX = useMotionValue(0);
  const outerY = useMotionValue(0);
  const innerX = useMotionValue(0);
  const innerY = useMotionValue(0);
  const glowX = useMotionValue(50);
  const glowY = useMotionValue(50);

  const springOuterX = useSpring(outerX, { stiffness: 260, damping: 18, mass: 0.25 });
  const springOuterY = useSpring(outerY, { stiffness: 260, damping: 18, mass: 0.25 });
  const springInnerX = useSpring(innerX, { stiffness: 280, damping: 16, mass: 0.2 });
  const springInnerY = useSpring(innerY, { stiffness: 280, damping: 16, mass: 0.2 });
  const springGlowX = useSpring(glowX, { stiffness: 320, damping: 28 });
  const springGlowY = useSpring(glowY, { stiffness: 320, damping: 28 });

  const surfaceGlowBg = useMotionTemplate`radial-gradient(110px circle at ${springGlowX}% ${springGlowY}%, rgba(255, 245, 232, 0.34), transparent 70%)`;
  const borderBeamBg = useMotionTemplate`radial-gradient(120px circle at ${springGlowX}% ${springGlowY}%, rgba(240, 154, 78, 0.72), transparent 68%)`;

  const updatePointer = (clientX: number, clientY: number) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const relX = clientX - rect.left - rect.width / 2;
    const relY = clientY - rect.top - rect.height / 2;

    outerX.set(Math.max(-8, Math.min(8, relX * 0.2)));
    outerY.set(Math.max(-6, Math.min(6, relY * 0.24)));
    innerX.set(Math.max(-11, Math.min(11, relX * 0.3)));
    innerY.set(Math.max(-8, Math.min(8, relY * 0.32)));

    glowX.set(Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100)));
    glowY.set(Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100)));
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (shouldReduceMotion || disabled) return;
    updatePointer(e.clientX, e.clientY);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (shouldReduceMotion || disabled) return;
    const touch = e.touches[0];
    if (!touch) return;
    setHovered(true);
    updatePointer(touch.clientX, touch.clientY);
  };

  const handleReset = () => {
    setHovered(false);
    outerX.set(0);
    outerY.set(0);
    innerX.set(0);
    innerY.set(0);
  };

  const variantClasses =
    variant === 'primary'
      ? 'btn-ember-cta text-obsidian font-semibold'
      : variant === 'glass'
        ? 'liquid-glass-subtle text-ink hover:border-amber/40'
        : '';

  const sheenClass = sheen && !disabled && !shouldReduceMotion ? 'btn-ember-sheen' : '';

  const content = (
    <motion.span
      style={shouldReduceMotion ? undefined : { x: springInnerX, y: springInnerY }}
      className="relative z-10 inline-flex items-center justify-center gap-1.5"
    >
      {children}
    </motion.span>
  );

  const glowLayer = !shouldReduceMotion && !disabled && (
    <>
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300"
        style={{
          opacity: hovered ? 1 : 0,
          background: surfaceGlowBg,
        }}
      />
      {variant !== 'primary' && (
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] p-px transition-opacity duration-300"
          style={{
            opacity: hovered ? 1 : 0,
            background: borderBeamBg,
            WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
            WebkitMaskComposite: 'xor',
            maskComposite: 'exclude',
          }}
        />
      )}
    </>
  );

  const sharedClasses = `group relative inline-flex items-center justify-center overflow-hidden transition-transform active:scale-[0.97] ${variantClasses} ${sheenClass} ${className}`;
  const wrapperClass = className.includes('w-full')
    ? className.includes('sm:w-auto')
      ? 'flex w-full sm:inline-flex sm:w-auto'
      : 'flex w-full'
    : 'inline-flex';

  return (
    <motion.div
      ref={ref}
      onMouseEnter={() => !disabled && setHovered(true)}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleReset}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleReset}
      onTouchCancel={handleReset}
      style={shouldReduceMotion ? undefined : { x: springOuterX, y: springOuterY }}
      className={wrapperClass}
    >
      {href ? (
        <Link href={href} target={target} rel={rel} className={sharedClasses}>
          {glowLayer}
          {content}
        </Link>
      ) : (
        <button
          type={type}
          disabled={disabled}
          onClick={onClick}
          className={sharedClasses}
        >
          {glowLayer}
          {content}
        </button>
      )}
    </motion.div>
  );
}
