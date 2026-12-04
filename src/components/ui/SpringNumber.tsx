'use client';

import { useEffect, useState } from 'react';
import { useMotionValueEvent, useReducedMotion, useSpring } from 'framer-motion';

export function SpringNumber({
  value,
  format = (v) => String(Math.round(v)),
  className = '',
}: {
  value: number;
  format?: (v: number) => string;
  className?: string;
}) {
  const shouldReduceMotion = useReducedMotion();
  const spring = useSpring(value, { stiffness: 180, damping: 24, mass: 0.45 });
  const [display, setDisplay] = useState(() => format(value));

  useEffect(() => {
    if (!shouldReduceMotion) {
      spring.set(value);
    }
  }, [value, spring, shouldReduceMotion]);

  useMotionValueEvent(spring, 'change', (latest) => {
    if (!shouldReduceMotion) {
      setDisplay(format(Math.round(latest)));
    }
  });

  return (
    <span className={`tabular-nums ${className}`}>
      {shouldReduceMotion ? format(value) : display}
    </span>
  );
}
