import AsyncStorage from '@react-native-async-storage/async-storage';
import { FuelEntry, Settings, ComputedEntry } from './types';

const ENTRIES_KEY = 'bft.entries.v1';
const SETTINGS_KEY = 'bft.settings.v1';

const DEFAULT_SETTINGS: Settings = {
  currency: '₹',
  distanceUnit: 'KM',
  volumeUnit: 'L',
  fuelType: 'Petrol',
};

export async function getEntries(): Promise<FuelEntry[]> {
  const raw = await AsyncStorage.getItem(ENTRIES_KEY);
  if (!raw) return [];
  try {
    const arr: FuelEntry[] = JSON.parse(raw);
    return arr.sort((a, b) => {
      const da = `${a.date}T${a.time}`;
      const db = `${b.date}T${b.time}`;
      return da.localeCompare(db);
    });
  } catch {
    return [];
  }
}

export async function saveEntries(entries: FuelEntry[]): Promise<void> {
  await AsyncStorage.setItem(ENTRIES_KEY, JSON.stringify(entries));
}

export async function addEntry(entry: FuelEntry): Promise<void> {
  const entries = await getEntries();
  entries.push(entry);
  await saveEntries(entries);
}

export async function updateEntry(id: string, patch: Partial<FuelEntry>): Promise<void> {
  const entries = await getEntries();
  const idx = entries.findIndex((e) => e.id === id);
  if (idx >= 0) {
    entries[idx] = { ...entries[idx], ...patch };
    await saveEntries(entries);
  }
}

export async function deleteEntry(id: string): Promise<void> {
  const entries = await getEntries();
  const next = entries.filter((e) => e.id !== id);
  await saveEntries(next);
}

export async function getSettings(): Promise<Settings> {
  const raw = await AsyncStorage.getItem(SETTINGS_KEY);
  if (!raw) return DEFAULT_SETTINGS;
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(s: Settings): Promise<void> {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}

export async function clearAll(): Promise<void> {
  await AsyncStorage.multiRemove([ENTRIES_KEY, SETTINGS_KEY]);
}

// Compute distance & mileage; entries assumed sorted asc (oldest first)
export function computeDerived(entries: FuelEntry[]): ComputedEntry[] {
  const sorted = [...entries].sort((a, b) => {
    const da = `${a.date}T${a.time}`;
    const db = `${b.date}T${b.time}`;
    return da.localeCompare(db);
  });
  return sorted.map((e, i) => {
    if (i === 0) return { ...e, distanceTravelled: null, mileage: null };
    const prev = sorted[i - 1];
    const distance = e.odometer - prev.odometer;
    const mileage = prev.liters > 0 ? distance / prev.liters : null;
    return { ...e, distanceTravelled: distance, mileage };
  });
}

export function newId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}
