import { createElement, useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import {
  animateSplitHeading,
  clipReveal,
  createRevealTimeline,
  gsap,
  prefersReducedMotion,
} from '../../lib/motion';

interface RevealProps {
  as?: keyof JSX.IntrinsicElements;
  delay?: number;
  className?: string;
  children: ReactNode;
  style?: CSSProperties;
  id?: string;
  /** Optional blur-to-sharp on enter. */
  blur?: boolean;
}

/** Fades and lifts its content into view once, via ScrollTrigger (CSS fallback for reduced motion). */
export function Reveal({ as = 'div', delay = 0, className, children, style, id, blur }: RevealProps) {
  const ref = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (prefersReducedMotion()) {
      el.classList.add('is-in');
      return;
    }
    const tween = createRevealTimeline(el, { delay, blur });
    return () => {
      tween?.scrollTrigger?.kill();
      tween?.kill();
    };
  }, [delay, blur]);

  return createElement(
    as,
    {
      ref,
      id,
      className,
      'data-reveal': '',
      style: { ...style, ['--reveal-delay' as string]: `${delay}ms` },
    },
    children,
  );
}

/** Masked line reveal for headings: text slides up from behind a clipping edge. */
export function MaskText({
  children,
  as = 'span',
  delay = 0,
  className,
}: {
  children: ReactNode;
  as?: keyof JSX.IntrinsicElements;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (prefersReducedMotion()) {
      el.classList.add('is-in');
      return;
    }
    const inner = el.querySelector(':scope > span');
    if (!inner) return;
    gsap.set(inner, { yPercent: 105 });
    const tween = gsap.to(inner, {
      yPercent: 0,
      duration: 1.15,
      delay: delay / 1000,
      ease: 'power3.out',
      onComplete: () => el.classList.add('is-in'),
      scrollTrigger: {
        trigger: el,
        start: 'top 90%',
        once: true,
        invalidateOnRefresh: true,
      },
    });
    return () => {
      tween.scrollTrigger?.kill();
      tween.kill();
    };
  }, [delay]);

  return createElement(
    as,
    {
      ref,
      className: ['line-mask', className].filter(Boolean).join(' '),
      style: { ['--reveal-delay' as string]: `${delay}ms` },
    },
    createElement('span', null, children),
  );
}

/** Clip-path wipe for images and media frames. */
export function ClipReveal({
  children,
  className,
  delay = 0,
  as = 'div',
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  as?: keyof JSX.IntrinsicElements;
}) {
  const ref = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const tween = clipReveal(el, { delay });
    return () => {
      tween?.scrollTrigger?.kill();
      tween?.kill();
    };
  }, [delay]);

  return createElement(as, { ref, className: ['clip-reveal', className].filter(Boolean).join(' ') }, children);
}

/** Word-split heading entrance for major titles. Children must be a plain string. */
export function SplitHeading({
  children,
  as = 'span',
  className,
  delay = 0,
}: {
  children: string;
  as?: keyof JSX.IntrinsicElements;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const tween = animateSplitHeading(el, { delay });
    return () => {
      tween?.scrollTrigger?.kill();
      tween?.kill();
    };
  }, [children, delay]);

  return createElement(as, { ref, className: ['split-heading', className].filter(Boolean).join(' ') }, children);
}
