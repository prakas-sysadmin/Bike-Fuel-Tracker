import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ColorScheme, darkColors, lightColors } from './theme';

export type ThemeMode = 'system' | 'light' | 'dark';

type Ctx = {
  mode: ThemeMode;
  colors: ColorScheme;
  isDark: boolean;
  setMode: (m: ThemeMode) => Promise<void>;
};

const ThemeCtx = createContext<Ctx | null>(null);
const KEY = 'bft.theme.mode.v1';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('dark');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      const raw = await AsyncStorage.getItem(KEY);
      if (raw === 'light' || raw === 'dark' || raw === 'system') setModeState(raw);
      setReady(true);
    })();
  }, []);

  const setMode = useCallback(async (m: ThemeMode) => {
    setModeState(m);
    await AsyncStorage.setItem(KEY, m);
  }, []);

  const effective: 'light' | 'dark' = mode === 'system' ? (system === 'light' ? 'light' : 'dark') : mode;
  const colors = effective === 'light' ? lightColors : darkColors;

  if (!ready) return null;

  return (
    <ThemeCtx.Provider value={{ mode, colors, isDark: effective === 'dark', setMode }}>
      {children}
    </ThemeCtx.Provider>
  );
}

export function useAppTheme(): Ctx {
  const ctx = useContext(ThemeCtx);
  if (!ctx) throw new Error('useAppTheme must be inside ThemeProvider');
  return ctx;
}
