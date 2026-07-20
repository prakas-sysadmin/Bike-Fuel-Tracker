import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { getEntries, saveEntries, getSettings, saveSettings } from './storage';
import { FuelEntry, Settings } from './types';

type BackupPayload = {
  app: 'BikeFuelTracker';
  version: 1;
  exportedAt: string;
  entries: FuelEntry[];
  settings: Settings;
};

export async function exportBackup(): Promise<string> {
  const [entries, settings] = await Promise.all([getEntries(), getSettings()]);
  const payload: BackupPayload = {
    app: 'BikeFuelTracker',
    version: 1,
    exportedAt: new Date().toISOString(),
    entries,
    settings,
  };
  const stamp = new Date().toISOString().slice(0, 10);
  const path = `${FileSystem.cacheDirectory}bike-fuel-backup-${stamp}.json`;
  await FileSystem.writeAsStringAsync(path, JSON.stringify(payload, null, 2));
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(path, {
      mimeType: 'application/json',
      dialogTitle: 'Save Bike Fuel backup',
      UTI: 'public.json',
    });
  }
  return path;
}

export async function importBackup(): Promise<{ ok: boolean; count?: number; message: string }> {
  const res = await DocumentPicker.getDocumentAsync({
    type: ['application/json', '*/*'],
    copyToCacheDirectory: true,
  });
  if (res.canceled || !res.assets?.[0]) return { ok: false, message: 'Cancelled' };
  const uri = res.assets[0].uri;
  const text = await FileSystem.readAsStringAsync(uri);
  let payload: BackupPayload;
  try {
    payload = JSON.parse(text);
  } catch {
    return { ok: false, message: 'Invalid JSON file' };
  }
  if (payload.app !== 'BikeFuelTracker' || !Array.isArray(payload.entries)) {
    return { ok: false, message: 'Not a Bike Fuel Tracker backup' };
  }
  await saveEntries(payload.entries);
  if (payload.settings) await saveSettings(payload.settings);
  return { ok: true, count: payload.entries.length, message: `Restored ${payload.entries.length} entries` };
}
