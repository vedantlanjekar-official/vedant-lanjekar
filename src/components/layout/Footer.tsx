import { useLayoutEffect, useRef } from 'react';
import { ArrowUp } from 'lucide-react';
import { identity } from '../../data/profile';
import { gsap, prefersReducedMotion, scrollToId } from '../../lib/motion';
import { Magnetic } from '../interactions/Magnetic';
import styles from './Footer.module.css';

export function Footer() {
  const root = useRef<HTMLElement>(null);
  const tagline = useRef<HTMLParagraphElement>(null);
  const row = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        tagline.current,
        { opacity: 0, y: 28 },
        {
          opacity: 1,
          y: 0,
          duration: 1.1,
          ease: 'power3.out',
          scrollTrigger: { trigger: root.current, start: 'top 90%', once: true },
        },
      );
      gsap.fromTo(
        row.current,
        { opacity: 0, y: 16 },
        {
          opacity: 1,
          y: 0,
          duration: 0.9,
          delay: 0.15,
          ease: 'power3.out',
          scrollTrigger: { trigger: root.current, start: 'top 90%', once: true },
        },
      );
    }, root);
    return () => ctx.revert();
  }, []);

  return (
    <footer ref={root} className={styles.footer}>
      <div className={`container ${styles.inner}`}>
        <p ref={tagline} className={styles.tagline}>
          {identity.tagline}
        </p>
        <div ref={row} className={styles.row}>
          <span className="t-mono">© {new Date().getFullYear()} Vedant Lanjekar</span>
          <span className="t-mono">{identity.headline}</span>
          <Magnetic>
            <button type="button" className={styles.top} onClick={() => scrollToId('top')}>
              <span className="t-mono">Back to top</span>
              <ArrowUp size={14} aria-hidden="true" />
            </button>
          </Magnetic>
        </div>
      </div>
    </footer>
  );
}
