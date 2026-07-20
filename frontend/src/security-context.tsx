import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AppState, AppStateStatus, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

// Web fallback: SecureStore isn't available on web, use AsyncStorage.
const isWeb = Platform.OS === 'web';
const secureGet = async (k: string): Promise<string | null> => {
  if (isWeb) return AsyncStorage.getItem(k);
  return SecureStore.getItemAsync(k).catch(() => null);
};
const secureSet = async (k: string, v: string): Promise<void> => {
  if (isWeb) { await AsyncStorage.setItem(k, v); return; }
  await SecureStore.setItemAsync(k, v);
};
const secureDelete = async (k: string): Promise<void> => {
  if (isWeb) { await AsyncStorage.removeItem(k); return; }
  await SecureStore.deleteItemAsync(k).catch(() => {});
};

export type LockPolicy = 'off' | 'launch' | 'background';

type SecurityConfig = {
  policy: LockPolicy;
  biometricEnabled: boolean;
  backgroundMinutes: number; // used when policy === 'background'
};

const CFG_KEY = 'bft.security.cfg.v1';
const PIN_KEY = 'bft.security.pin.v1';
const DEFAULT_CFG: SecurityConfig = { policy: 'off', biometricEnabled: false, backgroundMinutes: 5 };

type Ctx = {
  config: SecurityConfig;
  isLocked: boolean;
  hasPin: boolean;
  setPolicy: (p: LockPolicy) => Promise<void>;
  setBiometric: (v: boolean) => Promise<void>;
  setBackgroundMinutes: (m: number) => Promise<void>;
  setPin: (pin: string) => Promise<void>;
  clearPin: () => Promise<void>;
  verifyPin: (pin: string) => Promise<boolean>;
  unlock: () => void;
  lock: () => void;
};

const SecurityCtx = createContext<Ctx | null>(null);

export function SecurityProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<SecurityConfig>(DEFAULT_CFG);
  const [hasPin, setHasPin] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [ready, setReady] = useState(false);
  const [lastBackground, setLastBackground] = useState<number | null>(null);

  useEffect(() => {
    (async () => {
      const raw = await AsyncStorage.getItem(CFG_KEY);
      const cfg: SecurityConfig = raw ? { ...DEFAULT_CFG, ...JSON.parse(raw) } : DEFAULT_CFG;
      setConfig(cfg);
      const pin = await secureGet(PIN_KEY);
      setHasPin(!!pin);
      if ((cfg.policy === 'launch' || cfg.policy === 'background') && !!pin) {
        setIsLocked(true);
      }
      setReady(true);
    })();
  }, []);

  const persist = useCallback(async (next: SecurityConfig) => {
    setConfig(next);
    await AsyncStorage.setItem(CFG_KEY, JSON.stringify(next));
  }, []);

  const setPolicy = useCallback(async (p: LockPolicy) => {
    await persist({ ...config, policy: p });
    if (p === 'off') setIsLocked(false);
  }, [config, persist]);

  const setBiometric = useCallback(async (v: boolean) => {
    await persist({ ...config, biometricEnabled: v });
  }, [config, persist]);

  const setBackgroundMinutes = useCallback(async (m: number) => {
    await persist({ ...config, backgroundMinutes: m });
  }, [config, persist]);

  const setPin = useCallback(async (pin: string) => {
    await secureSet(PIN_KEY, pin);
    setHasPin(true);
  }, []);

  const clearPin = useCallback(async () => {
    await secureDelete(PIN_KEY);
    setHasPin(false);
    setIsLocked(false);
    await persist({ ...config, policy: 'off', biometricEnabled: false });
  }, [config, persist]);

  const verifyPin = useCallback(async (pin: string) => {
    const stored = await secureGet(PIN_KEY);
    return !!stored && stored === pin;
  }, []);

  const unlock = useCallback(() => setIsLocked(false), []);
  const lock = useCallback(() => setIsLocked(true), []);

  // App state — background lock
  useEffect(() => {
    if (!ready) return;
    const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'background' || state === 'inactive') {
        setLastBackground(Date.now());
      } else if (state === 'active' && lastBackground && hasPin && config.policy === 'background') {
        const elapsed = (Date.now() - lastBackground) / 60000;
        if (elapsed >= config.backgroundMinutes) setIsLocked(true);
      }
    });
    return () => sub.remove();
  }, [ready, lastBackground, hasPin, config]);

  if (!ready) return null;

  return (
    <SecurityCtx.Provider
      value={{ config, isLocked, hasPin, setPolicy, setBiometric, setBackgroundMinutes, setPin, clearPin, verifyPin, unlock, lock }}
    >
      {children}
    </SecurityCtx.Provider>
  );
}

export function useSecurity(): Ctx {
  const ctx = useContext(SecurityCtx);
  if (!ctx) throw new Error('useSecurity must be inside SecurityProvider');
  return ctx;
}
