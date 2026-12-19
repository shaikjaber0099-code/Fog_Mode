import { useEffect, useState } from 'react';

export type FogTheme = 'light' | 'dark' | 'signal';

const ORDER: FogTheme[] = ['light', 'dark', 'signal'];
export const THEME_LABEL: Record<FogTheme, string> = {
  light: 'Platform at Dawn',
  dark: 'Night Platform',
  signal: 'Signal Lamp',
};

export function useTheme() {
  const [theme, setTheme] = useState<FogTheme>(() => {
    if (typeof window === 'undefined') return 'light';
    const saved = localStorage.getItem('fog-mode-theme');
    if (saved === 'light' || saved === 'dark' || saved === 'signal') return saved;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    if (theme === 'dark' || theme === 'signal') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('fog-mode-theme', theme);
  }, [theme]);

  function cycleTheme(): FogTheme {
    const next = ORDER[(ORDER.indexOf(theme) + 1) % ORDER.length];
    setTheme(next);
    return next;
  }

  return {
    theme,
    dark: theme !== 'light',
    label: THEME_LABEL[theme],
    setTheme,
    cycleTheme,
    toggle: cycleTheme,
  };
}
