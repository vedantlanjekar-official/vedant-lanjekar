import { useCallback, useEffect, useState } from 'react';
import { applyTheme, getTheme, resolveTheme, setTheme, toggleTheme, type Theme } from '../lib/theme';

/** Keeps React state in sync with `data-theme` on <html>. */
export function useTheme() {
  const [theme, setThemeState] = useState<Theme>(() => (typeof document !== 'undefined' ? getTheme() : 'dark'));

  useEffect(() => {
    applyTheme(resolveTheme());
    setThemeState(getTheme());

    const onCustom = (e: Event) => setThemeState((e as CustomEvent<Theme>).detail);
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'vl-theme' && (e.newValue === 'light' || e.newValue === 'dark')) {
        applyTheme(e.newValue);
        setThemeState(e.newValue);
      }
    };
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const onSystem = () => {
      if (!localStorage.getItem('vl-theme')) {
        const next = resolveTheme();
        applyTheme(next);
        setThemeState(next);
      }
    };

    window.addEventListener('vl:theme', onCustom);
    window.addEventListener('storage', onStorage);
    mq.addEventListener('change', onSystem);
    return () => {
      window.removeEventListener('vl:theme', onCustom);
      window.removeEventListener('storage', onStorage);
      mq.removeEventListener('change', onSystem);
    };
  }, []);

  const set = useCallback((t: Theme) => {
    setTheme(t);
    setThemeState(t);
  }, []);

  const toggle = useCallback(() => {
    setThemeState((t) => toggleTheme(t));
  }, []);

  return { theme, setTheme: set, toggleTheme: toggle, isLight: theme === 'light' };
}
