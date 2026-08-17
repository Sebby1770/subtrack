'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Theme, applyTheme, readStoredTheme, resolveDark } from '@/lib/theme';

type ThemeContextValue = {
  theme: Theme;
  isDark: boolean;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'system',
  isDark: false,
  setTheme: () => {},
  toggleTheme: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>('system');
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const stored = readStoredTheme();
    setThemeState(stored);
    applyTheme(stored);
    setIsDark(resolveDark(stored));

    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onScheme = () => {
      const current = readStoredTheme();
      applyTheme(current);
      setIsDark(resolveDark(current));
    };
    mq.addEventListener('change', onScheme);

    const obs = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains('dark'));
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    return () => {
      mq.removeEventListener('change', onScheme);
      obs.disconnect();
    };
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      isDark,
      setTheme: (next) => {
        setThemeState(next);
        applyTheme(next);
        setIsDark(resolveDark(next));
      },
      toggleTheme: () => {
        const resolved = resolveDark(theme);
        const next: Theme = resolved ? 'light' : 'dark';
        setThemeState(next);
        applyTheme(next);
        setIsDark(next === 'dark');
      },
    }),
    [theme, isDark]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
