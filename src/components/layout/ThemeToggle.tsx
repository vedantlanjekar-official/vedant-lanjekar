import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../hooks/useTheme';
import styles from './ThemeToggle.module.css';

/** Compact sun/moon control; persists choice on <html data-theme>. */
export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggleTheme, isLight } = useTheme();

  return (
    <button
      type="button"
      className={[styles.toggle, className].filter(Boolean).join(' ')}
      onClick={toggleTheme}
      aria-label={isLight ? 'Switch to dark mode' : 'Switch to light mode'}
      title={isLight ? 'Dark mode' : 'Light mode'}
      data-theme={theme}
    >
      <span className={styles.track} aria-hidden="true">
        <Sun size={13} className={styles.sun} strokeWidth={1.75} />
        <Moon size={13} className={styles.moon} strokeWidth={1.75} />
        <span className={styles.thumb} />
      </span>
    </button>
  );
}
