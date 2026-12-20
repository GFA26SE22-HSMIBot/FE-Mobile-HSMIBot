import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Appearance } from 'react-native';
import { Mode, palettes, readMode, THEME_KEY } from './palette';

export const ThemeContext = createContext<{
  dark: boolean;
  themed: <T extends object>(styles: T) => T;
  ink: (color: string) => string;
  surface: (color: string) => string;
  edge: (color: string) => string;
  toggleTheme: () => void;
}>({ ...palettes.light, toggleTheme: () => {} });

export const useAppTheme = () => useContext(ThemeContext);

export function ThemeProvider({ children }: React.PropsWithChildren) {
  const [mode, setMode] = useState<Mode | null>(null);
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(THEME_KEY).catch(() => null).then(value => {
      if (active) setMode(readMode(value));
    });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (mode) Appearance.setColorScheme?.(mode);
  }, [mode]);
  const toggleTheme = useCallback(() => {
    const next = mode === 'dark' ? 'light' : 'dark';
    setMode(next);
    // A storage failure must not prevent changing the current session.
    void AsyncStorage.setItem(THEME_KEY, next).catch(() => {});
  }, [mode]);

  if (!mode) return null;
  return <ThemeContext.Provider value={{ ...palettes[mode], toggleTheme }}>
    {children}
  </ThemeContext.Provider>;
}
