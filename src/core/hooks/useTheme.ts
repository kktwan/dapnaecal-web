import { useCallback, useEffect, useState } from 'react';
import { STORAGE_KEYS } from '../constants/storage';

export type Theme = 'light' | 'dark';

const readInitialTheme = (): Theme => {
  if (typeof window === 'undefined') return 'light';
  const saved = window.localStorage.getItem(STORAGE_KEYS.THEME);
  if (saved === 'light' || saved === 'dark') return saved;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

const applyTheme = (theme: Theme, instant = false) => {
  const root = document.documentElement;
  if (instant) root.classList.add('theme-switching');
  root.classList.toggle('dark', theme === 'dark');
  root.classList.toggle('light', theme === 'light');
  if (instant) {
    // 새 테마 색을 한 프레임에 즉시 반영한 뒤 transition 복구
    void window.getComputedStyle(root).opacity;
    requestAnimationFrame(() => root.classList.remove('theme-switching'));
  }
};

/** 라이트 / 다크 2단 테마 토글 (localStorage 저장 + html 클래스 즉시 동기화) */
export function useTheme() {
  const [theme, setThemeState] = useState<Theme>(readInitialTheme);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const setTheme = useCallback((next: Theme) => {
    window.localStorage.setItem(STORAGE_KEYS.THEME, next);
    applyTheme(next, true);
    setThemeState(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: Theme = prev === 'dark' ? 'light' : 'dark';
      window.localStorage.setItem(STORAGE_KEYS.THEME, next);
      applyTheme(next, true);
      return next;
    });
  }, []);

  return { theme, setTheme, toggleTheme };
}
