import { useEffect, useState } from 'react';
import { GetSetting, SetSetting } from '../../wailsjs/go/bindings/SettingsAPI';

export type ThemeMode = 'dark' | 'light';

export function useTheme() {
  const [theme, setTheme] = useState<ThemeMode>('dark');

  useEffect(() => {
    GetSetting('theme', 'dark')
      .then((saved) => {
        const mode: ThemeMode = saved === 'light' ? 'light' : 'dark';
        setTheme(mode);
        applyThemeClass(mode);
      })
      .catch(() => applyThemeClass('dark'));
  }, []);

  const toggleTheme = () => {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    applyThemeClass(next);
    SetSetting('theme', next).catch(() => {});
  };

  return { theme, toggleTheme };
}

function applyThemeClass(mode: ThemeMode) {
  const root = document.documentElement;
  if (mode === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}
