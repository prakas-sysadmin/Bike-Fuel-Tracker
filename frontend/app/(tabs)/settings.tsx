import { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Modal } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radius, spacing } from '@/src/theme';
import { clearAll, getSettings, saveSettings } from '@/src/storage';
import { Settings } from '@/src/types';

const CURRENCIES = ['₹', '$', '€', '£', '¥'];
const FUEL_TYPES = ['Petrol', 'Diesel', 'Premium', 'CNG'];

export default function SettingsScreen() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [showCurrency, setShowCurrency] = useState(false);
  const [showFuel, setShowFuel] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [toast, setToast] = useState<string>('');

  const load = useCallback(async () => {
    const s = await getSettings();
    setSettings(s);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const update = async (patch: Partial<Settings>) => {
    if (!settings) return;
    const next = { ...settings, ...patch };
    setSettings(next);
    await saveSettings(next);
    setToast('Saved');
    setTimeout(() => setToast(''), 1500);
  };

  const onReset = async () => {
    await clearAll();
    setConfirmReset(false);
    load();
    setToast('All data cleared');
    setTimeout(() => setToast(''), 2000);
  };

  if (!settings) return <SafeAreaView style={styles.safe} />;

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>Settings</Text>

        <Section title="Preferences">
          <Row
            icon="currency-usd"
            label="Currency"
            value={settings.currency}
            onPress={() => setShowCurrency(true)}
            testID="row-currency"
          />
          <Row
            icon="fuel"
            label="Fuel Type"
            value={settings.fuelType}
            onPress={() => setShowFuel(true)}
            testID="row-fuel"
          />
          <Row icon="map-marker-distance" label="Distance Unit" value={settings.distanceUnit} testID="row-distance" />
          <Row icon="beaker-outline" label="Volume Unit" value={settings.volumeUnit} testID="row-volume" />
        </Section>

        <Section title="Appearance">
          <Row icon="theme-light-dark" label="Theme" value="Dark (default)" testID="row-theme" />
        </Section>

        <Section title="Data">
          <Row
            icon="delete-sweep-outline"
            label="Clear All Data"
            value=""
            danger
            onPress={() => setConfirmReset(true)}
            testID="row-reset"
          />
        </Section>

        <Section title="About">
          <View style={styles.aboutCard}>
            <MaterialCommunityIcons name="motorbike" size={28} color={colors.brandSecondary} />
            <Text style={styles.aboutTitle}>Bike Fuel Tracker</Text>
            <Text style={styles.aboutSub}>v1.0 • Offline-first mileage log</Text>
          </View>
        </Section>
      </ScrollView>

      {/* Currency picker */}
      <PickerModal
        visible={showCurrency}
        title="Select Currency"
        options={CURRENCIES}
        current={settings.currency}
        onSelect={(v) => { update({ currency: v }); setShowCurrency(false); }}
        onClose={() => setShowCurrency(false)}
        testIdPrefix="currency"
      />
      <PickerModal
        visible={showFuel}
        title="Select Fuel Type"
        options={FUEL_TYPES}
        current={settings.fuelType}
        onSelect={(v) => { update({ fuelType: v }); setShowFuel(false); }}
        onClose={() => setShowFuel(false)}
        testIdPrefix="fuel"
      />

      {/* Confirm reset */}
      <Modal transparent visible={confirmReset} animationType="fade" onRequestClose={() => setConfirmReset(false)}>
        <View style={styles.backdrop}>
          <View style={styles.modal}>
            <MaterialCommunityIcons name="alert-circle-outline" size={36} color={colors.error} />
            <Text style={styles.modalTitle}>Clear all fuel data?</Text>
            <Text style={styles.modalSub}>This will permanently delete all entries and settings.</Text>
            <View style={styles.modalRow}>
              <Pressable testID="cancel-reset" style={[styles.modalBtn, styles.modalCancel]} onPress={() => setConfirmReset(false)}>
                <Text style={{ color: colors.onSurface, fontWeight: '600' }}>Cancel</Text>
              </Pressable>
              <Pressable testID="confirm-reset" style={[styles.modalBtn, { backgroundColor: colors.error }]} onPress={onReset}>
                <Text style={{ color: '#fff', fontWeight: '700' }}>Clear</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {!!toast && (
        <View style={styles.toast} testID="settings-toast"><Text style={styles.toastText}>{toast}</Text></View>
      )}
    </SafeAreaView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ marginTop: spacing.lg }}>
      <Text style={styles.sectionTitle}>{title.toUpperCase()}</Text>
      <View style={styles.sectionCard}>{children}</View>
    </View>
  );
}

function Row({
  icon, label, value, onPress, danger, testID,
}: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  label: string;
  value: string;
  onPress?: () => void;
  danger?: boolean;
  testID?: string;
}) {
  return (
    <Pressable onPress={onPress} style={styles.row} testID={testID}>
      <MaterialCommunityIcons name={icon} size={20} color={danger ? colors.error : colors.brandPrimary} />
      <Text style={[styles.rowLabel, danger && { color: colors.error }]}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
      {onPress && <MaterialCommunityIcons name="chevron-right" size={20} color={colors.muted} />}
    </Pressable>
  );
}

function PickerModal({
  visible, title, options, current, onSelect, onClose, testIdPrefix,
}: {
  visible: boolean;
  title: string;
  options: string[];
  current: string;
  onSelect: (v: string) => void;
  onClose: () => void;
  testIdPrefix: string;
}) {
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.modal} onPress={(e) => e.stopPropagation()}>
          <Text style={styles.modalTitle}>{title}</Text>
          {options.map((o) => {
            const active = o === current;
            return (
              <Pressable
                key={o}
                testID={`${testIdPrefix}-opt-${o}`}
                onPress={() => onSelect(o)}
                style={[styles.optRow, active && { backgroundColor: colors.brandTertiary }]}
              >
                <Text style={[styles.optText, active && { color: colors.brandSecondary, fontWeight: '700' }]}>{o}</Text>
                {active && <MaterialCommunityIcons name="check" size={20} color={colors.brandSecondary} />}
              </Pressable>
            );
          })}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  scroll: { padding: spacing.lg, paddingBottom: 100 },
  title: { color: colors.onSurface, fontSize: 22, fontWeight: '700' },
  sectionTitle: { color: colors.muted, fontSize: 11, letterSpacing: 1, marginBottom: spacing.sm },
  sectionCard: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.md,
  },
  rowLabel: { color: colors.onSurface, fontSize: 15, fontWeight: '500', flex: 1 },
  rowValue: { color: colors.brandSecondary, fontSize: 14, fontWeight: '600' },
  aboutCard: { alignItems: 'center', padding: spacing.xl },
  aboutTitle: { color: colors.onSurface, fontWeight: '700', marginTop: spacing.sm, fontSize: 16 },
  aboutSub: { color: colors.muted, fontSize: 12, marginTop: 4 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', padding: spacing.xl },
  modal: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  modalTitle: { color: colors.onSurface, fontSize: 16, fontWeight: '700', marginBottom: spacing.md },
  modalSub: { color: colors.muted, textAlign: 'center', marginTop: 6 },
  modalRow: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.lg, width: '100%' },
  modalBtn: { flex: 1, paddingVertical: 12, borderRadius: radius.pill, alignItems: 'center' },
  modalCancel: { backgroundColor: colors.surfaceTertiary },
  optRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
    borderRadius: radius.md,
    marginTop: 4,
  },
  optText: { color: colors.onSurface, fontSize: 16 },
  toast: {
    position: 'absolute',
    bottom: 90,
    alignSelf: 'center',
    backgroundColor: colors.brandTertiary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
  },
  toastText: { color: colors.brandSecondary, fontWeight: '700' },
});
