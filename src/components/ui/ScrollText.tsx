'use client';

import { useRef } from 'react';
import {
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useTransform,
  type MotionValue,
} from 'framer-motion';

export function MaskTextReveal({
  text,
  as: Tag = 'h2',
  className = '',
  delay = 0,
}: {
  text: string;
  as?: 'h1' | 'h2' | 'h3' | 'p';
  className?: string;
  delay?: number;
}) {
  const containerRef = useRef<HTMLHeadingElement & HTMLParagraphElement>(null);
  const inView = useInView(containerRef, { once: true, amount: 0.05 });
  const shouldReduceMotion = useReducedMotion();
  const words = text.trim().split(/\s+/);
  const isHeroHeading = Tag === 'h1';
  const visible = isHeroHeading || inView;

  if (shouldReduceMotion) {
    return <Tag className={className}>{text}</Tag>;
  }

  return (
    <Tag ref={containerRef} className={className}>
      {words.map((word, idx) => (
        <span
          key={`${word}-${idx}`}
          className="inline-block overflow-hidden pb-[0.08em] align-bottom"
        >
          <motion.span
            initial={{ y: '105%', opacity: 0 }}
            animate={visible ? { y: '0%', opacity: 1 } : { y: '105%', opacity: 0 }}
            transition={{
              duration: 0.58,
              delay: delay + idx * 0.045,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="inline-block will-change-transform"
          >
            {word}
          </motion.span>
          {idx < words.length - 1 ? '\u00A0' : ''}
        </span>
      ))}
    </Tag>
  );
}

function InkWord({
  word,
  progress,
  range,
  hasSpace,
}: {
  word: string;
  progress: MotionValue<number>;
  range: [number, number];
  hasSpace: boolean;
}) {
  const opacity = useTransform(progress, range, [0.3, 1]);
  return (
    <motion.span style={{ opacity }} className="inline-block will-change-[opacity]">
      {word}
      {hasSpace ? '\u00A0' : ''}
    </motion.span>
  );
}

export function ScrollInkText({
  text,
  className = '',
}: {
  text: string;
  className?: string;
}) {
  const ref = useRef<HTMLParagraphElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const words = text.trim().split(/\s+/);

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start 0.92', 'end 0.58'],
  });

  if (shouldReduceMotion) {
    return (
      <p ref={ref} className={className}>
        {text}
      </p>
    );
  }

  return (
    <p ref={ref} className={className}>
      {words.map((word, idx) => {
        const start = (idx / words.length) * 0.78;
        const end = Math.min(1, start + 0.28);
        return (
          <InkWord
            key={`${word}-${idx}`}
            word={word}
            progress={scrollYProgress}
            range={[start, end]}
            hasSpace={idx < words.length - 1}
          />
        );
      })}
    </p>
  );
}

export function ScrollHairline({ className = '' }: { className?: string }) {
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion) {
    return <div className={`h-px bg-ink/12 ${className}`} />;
  }

  return (
    <motion.div
      aria-hidden="true"
      initial={{ scaleX: 0, opacity: 0.3 }}
      whileInView={{ scaleX: 1, opacity: 1 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      className={`h-px origin-left bg-ink/14 ${className}`}
    />
  );
}
