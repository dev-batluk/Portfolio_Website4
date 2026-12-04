'use client';

import React, { useRef, useState } from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';

export function Reveal({
  children,
  delay = 0,
  className = '',
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.16 }}
      transition={{ duration: 0.65, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function ParallaxImage({
  src,
  alt,
  className = '',
  imgClassName = '',
}: {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });
  const y = useTransform(scrollYProgress, [0, 1], ['-6%', '6%']);

  return (
    <div ref={ref} className={`overflow-hidden ${className}`}>
      <motion.img
        src={src}
        alt={alt}
        style={shouldReduceMotion ? undefined : { y, scale: 1.12 }}
        className={`h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.15] ${imgClassName}`}
      />
    </div>
  );
}

export function SpotlightCard({
  children,
  className = '',
  contentClassName = '',
  tilt = true,
}: {
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
  tilt?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const [active, setActive] = useState(false);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const rotX = useMotionValue(0);
  const rotY = useMotionValue(0);

  const springRotX = useSpring(rotX, { stiffness: 260, damping: 24 });
  const springRotY = useSpring(rotY, { stiffness: 260, damping: 24 });

  const surfaceGlow = useMotionTemplate`radial-gradient(260px circle at ${mouseX}px ${mouseY}px, rgba(222, 122, 53, 0.14), transparent 72%)`;
  const borderBeam = useMotionTemplate`radial-gradient(190px circle at ${mouseX}px ${mouseY}px, rgba(240, 154, 78, 0.62), transparent 68%)`;

  const updatePoint = (clientX: number, clientY: number) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    mouseX.set(x);
    mouseY.set(y);
    setActive(true);

    if (tilt && !shouldReduceMotion) {
      const nx = (x / rect.width - 0.5) * 2;
      const ny = (y / rect.height - 0.5) * 2;
      rotY.set(Math.max(-3.2, Math.min(3.2, nx * 3.2)));
      rotX.set(Math.max(-3.2, Math.min(3.2, -ny * 3.2)));
    }
  };

  const reset = () => {
    setActive(false);
    rotX.set(0);
    rotY.set(0);
  };

  return (
    <motion.div
      ref={ref}
      onMouseMove={(e) => updatePoint(e.clientX, e.clientY)}
      onMouseLeave={reset}
      onTouchStart={(e) => {
        const t = e.touches[0];
        if (t) updatePoint(t.clientX, t.clientY);
      }}
      onTouchEnd={reset}
      onTouchCancel={reset}
      style={
        tilt && !shouldReduceMotion
          ? {
              rotateX: springRotX,
              rotateY: springRotY,
              transformPerspective: 950,
            }
          : undefined
      }
      whileTap={shouldReduceMotion ? undefined : { scale: 0.99 }}
      className={`relative overflow-hidden transition-colors duration-300 ${className}`}
    >
      {/* Surface ambient glow */}
      {!shouldReduceMotion && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: active ? 1 : 0,
            background: surfaceGlow,
          }}
        />
      )}

      {/* Contour Border Beam */}
      {!shouldReduceMotion && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] p-px transition-opacity duration-300"
          style={{
            opacity: active ? 1 : 0,
            background: borderBeam,
            WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
            WebkitMaskComposite: 'xor',
            maskComposite: 'exclude',
          }}
        />
      )}

      <div className={`relative z-10 h-full ${contentClassName}`}>{children}</div>
    </motion.div>
  );
}
