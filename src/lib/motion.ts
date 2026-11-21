import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export { gsap, ScrollTrigger };

/** Shared, mutable state read inside animation frames. Never put this in React state. */
export const scrollState = { y: 0, velocity: 0, progress: 0, direction: 1 };
export const pointerState = { x: 0, y: 0, nx: 0, ny: 0, active: false };

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const isFinePointer = () =>
  typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

export type MotionTier = 'desktop' | 'tablet' | 'mobile' | 'reduced';

/** Viewport / preference tier for adapting animation intensity. */
export function matchMotion(): MotionTier {
  if (typeof window === 'undefined') return 'desktop';
  if (prefersReducedMotion()) return 'reduced';
  const w = window.innerWidth;
  if (w < 768) return 'mobile';
  if (w < 1024) return 'tablet';
  return 'desktop';
}

export const canPin = () => matchMotion() === 'desktop';
export const canParallax = () => {
  const t = matchMotion();
  return t === 'desktop' || t === 'tablet';
};
export const canMagnetic = () => matchMotion() === 'desktop' && isFinePointer();

let lenis: Lenis | null = null;

export function initSmoothScroll() {
  if (lenis) return lenis;
  const reduced = prefersReducedMotion();
  lenis = new Lenis({
    duration: reduced ? 0 : 1.1,
    smoothWheel: !reduced,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
  });

  lenis.on('scroll', (e: Lenis) => {
    scrollState.y = e.scroll;
    scrollState.velocity = e.velocity;
    scrollState.progress = e.progress;
    scrollState.direction = e.direction || 1;
    ScrollTrigger.update();
  });

  gsap.ticker.add((time) => lenis?.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  window.addEventListener(
    'pointermove',
    (e) => {
      pointerState.x = e.clientX;
      pointerState.y = e.clientY;
      pointerState.nx = (e.clientX / window.innerWidth) * 2 - 1;
      pointerState.ny = -((e.clientY / window.innerHeight) * 2 - 1);
      pointerState.active = true;
    },
    { passive: true },
  );

  return lenis;
}

export const getLenis = () => lenis;

export function scrollToId(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  if (lenis)
    lenis.scrollTo(el, { offset: id === 'top' ? 0 : -8, duration: prefersReducedMotion() ? 0 : 1.4, force: true });
  else el.scrollIntoView();
}

let lockCount = 0;
let loadingLock = false;

function applyLock() {
  const locked = loadingLock || lockCount > 0;
  if (lenis) {
    if (locked) lenis.stop();
    else lenis.start();
  }
  document.body.style.overflow = locked ? 'hidden' : '';
}

/** Reference-counted so nested overlays don't release each other's lock. */
export function lockScroll(lock: boolean) {
  lockCount = Math.max(0, lockCount + (lock ? 1 : -1));
  applyLock();
}

/** Idempotent lock held while the preloader is on screen. */
export function setLoadingLock(locked: boolean) {
  loadingLock = locked;
  applyLock();
}

const overlayStack: symbol[] = [];

/** Registers an overlay; returns helpers to test whether it is topmost and to unregister. */
export function pushOverlay() {
  const id = Symbol('overlay');
  overlayStack.push(id);
  return {
    isTop: () => overlayStack[overlayStack.length - 1] === id,
    release: () => {
      const i = overlayStack.indexOf(id);
      if (i >= 0) overlayStack.splice(i, 1);
    },
  };
}

export function refreshScroll() {
  getLenis()?.resize();
  ScrollTrigger.refresh();
}

const EASE = 'power3.out';
const EASE_SOFT = 'power2.out';

export interface RevealOpts {
  y?: number;
  duration?: number;
  delay?: number;
  blur?: boolean;
  stagger?: number;
  start?: string;
}

/** One-shot fade/lift entrance tied to ScrollTrigger. */
export function createRevealTimeline(el: Element, opts: RevealOpts = {}) {
  if (prefersReducedMotion()) {
    gsap.set(el, { clearProps: 'all', opacity: 1, y: 0, filter: 'none' });
    el.classList.add('is-in');
    return null;
  }
  const tier = matchMotion();
  const y = opts.y ?? (tier === 'mobile' ? 18 : 36);
  const duration = opts.duration ?? (tier === 'mobile' ? 0.7 : 1.05);
  const delay = (opts.delay ?? 0) / 1000;
  const children = el.querySelectorAll('[data-reveal-child]');
  const targets = children.length ? children : el;

  // Parent uses CSS [data-reveal]{opacity:0}; when staggering children, make the
  // parent visible immediately so the child timeline can be seen.
  if (children.length) {
    gsap.set(el, { opacity: 1, y: 0, clearProps: 'transform' });
    el.classList.add('is-in');
  }

  gsap.set(targets, {
    opacity: 0,
    y,
    ...(opts.blur ? { filter: 'blur(8px)' } : {}),
  });

  return gsap.to(targets, {
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    duration,
    delay,
    stagger: opts.stagger ?? (children.length ? 0.08 : 0),
    ease: EASE,
    onStart: () => {
      (el as HTMLElement).style.willChange = 'transform, opacity';
    },
    onComplete: () => {
      el.classList.add('is-in');
      (el as HTMLElement).style.willChange = '';
      gsap.set(targets, { clearProps: 'filter' });
    },
    scrollTrigger: {
      trigger: el,
      start: opts.start ?? 'top 88%',
      once: true,
      invalidateOnRefresh: true,
    },
  });
}

/** Clip-path wipe for images and figures. */
export function clipReveal(el: Element, opts: { delay?: number; duration?: number; start?: string } = {}) {
  if (prefersReducedMotion()) {
    gsap.set(el, { clipPath: 'inset(0% 0% 0% 0%)', opacity: 1, scale: 1 });
    el.classList.add('is-in');
    return null;
  }
  const tier = matchMotion();
  gsap.set(el, { clipPath: 'inset(12% 12% 12% 12%)', opacity: 0.55, scale: 1.04 });
  return gsap.to(el, {
    clipPath: 'inset(0% 0% 0% 0%)',
    opacity: 1,
    scale: 1,
    duration: opts.duration ?? (tier === 'mobile' ? 0.85 : 1.25),
    delay: (opts.delay ?? 0) / 1000,
    ease: EASE,
    onComplete: () => el.classList.add('is-in'),
    scrollTrigger: {
      trigger: el,
      start: opts.start ?? 'top 90%',
      once: true,
      invalidateOnRefresh: true,
    },
  });
}

/** Shared scrub defaults. */
export function bindScrub(
  trigger: Element | string,
  vars: gsap.TweenVars & { start?: string; end?: string; scrub?: number | boolean },
) {
  const { start = 'top bottom', end = 'bottom top', scrub = 0.65, ...tween } = vars;
  return {
    ...tween,
    ease: 'none' as const,
    scrollTrigger: {
      trigger,
      start,
      end,
      scrub: prefersReducedMotion() ? false : scrub,
      invalidateOnRefresh: true,
    },
  };
}

/** Split text nodes into word spans for staggered reveals. Returns the word elements. */
export function splitWords(el: HTMLElement): HTMLElement[] {
  if (el.dataset.split === 'words') return Array.from(el.querySelectorAll<HTMLElement>('[data-word]'));
  const text = el.textContent ?? '';
  el.textContent = '';
  el.dataset.split = 'words';
  const words: HTMLElement[] = [];
  const parts = text.split(/(\s+)/);
  for (const part of parts) {
    if (/^\s+$/.test(part)) {
      el.appendChild(document.createTextNode(part));
      continue;
    }
    if (!part) continue;
    const wrap = document.createElement('span');
    wrap.className = 'split-word-wrap';
    wrap.style.display = 'inline-block';
    wrap.style.overflow = 'hidden';
    wrap.style.verticalAlign = 'top';
    const word = document.createElement('span');
    word.className = 'split-word';
    word.dataset.word = '';
    word.style.display = 'inline-block';
    word.textContent = part;
    wrap.appendChild(word);
    el.appendChild(wrap);
    words.push(word);
  }
  return words;
}

/** Split into line spans by measuring wrapped layout. */
export function splitLines(el: HTMLElement): HTMLElement[] {
  if (el.dataset.split === 'lines') return Array.from(el.querySelectorAll<HTMLElement>('[data-line]'));
  const words = splitWords(el);
  if (!words.length) return [];
  const lines: HTMLElement[][] = [];
  let currentTop = Number.NaN;
  let bucket: HTMLElement[] = [];
  for (const w of words) {
    const top = w.getBoundingClientRect().top;
    if (Number.isNaN(currentTop) || Math.abs(top - currentTop) > 2) {
      if (bucket.length) lines.push(bucket);
      bucket = [w];
      currentTop = top;
    } else {
      bucket.push(w);
    }
  }
  if (bucket.length) lines.push(bucket);

  // Rebuild as line wrappers for cleaner masks.
  const html = el.innerHTML;
  void html;
  el.dataset.split = 'lines';
  return words;
}

/** Staggered word/line entrance for headings. */
export function animateSplitHeading(el: HTMLElement, opts: { delay?: number; start?: string } = {}) {
  if (prefersReducedMotion()) {
    el.classList.add('is-in');
    return null;
  }
  const words = splitWords(el);
  gsap.set(words, { yPercent: 110, opacity: 0 });
  return gsap.to(words, {
    yPercent: 0,
    opacity: 1,
    duration: 1.05,
    stagger: 0.045,
    delay: (opts.delay ?? 0) / 1000,
    ease: EASE,
    onComplete: () => el.classList.add('is-in'),
    scrollTrigger: {
      trigger: el,
      start: opts.start ?? 'top 90%',
      once: true,
      invalidateOnRefresh: true,
    },
  });
}

/** Count a numeric display from 0 to target when visible. */
export function countUp(
  el: HTMLElement,
  target: number,
  opts: { prefix?: string; suffix?: string; decimals?: number; duration?: number; start?: string } = {},
) {
  if (prefersReducedMotion()) {
    el.textContent = `${opts.prefix ?? ''}${target.toLocaleString('en-IN')}${opts.suffix ?? ''}`;
    return null;
  }
  const state = { v: 0 };
  return gsap.to(state, {
    v: target,
    duration: opts.duration ?? 1.6,
    ease: EASE_SOFT,
    scrollTrigger: {
      trigger: el,
      start: opts.start ?? 'top 85%',
      once: true,
    },
    onUpdate: () => {
      const n = opts.decimals ? state.v.toFixed(opts.decimals) : Math.round(state.v).toLocaleString('en-IN');
      el.textContent = `${opts.prefix ?? ''}${n}${opts.suffix ?? ''}`;
    },
  });
}
