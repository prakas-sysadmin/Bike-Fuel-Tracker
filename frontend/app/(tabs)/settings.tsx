import { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Modal, TextInput } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as LocalAuthentication from 'expo-local-authentication';
import { radius, spacing } from '@/src/theme';
import { useAppTheme, ThemeMode } from '@/src/theme-context';
import { useSecurity, LockPolicy } from '@/src/security-context';
import { clearAll, getSettings, saveSettings } from '@/src/storage';
import { Settings } from '@/src/types';
import { exportBackup, importBackup } from '@/src/backup';

const CURRENCIES = ['₹', '$', '€', '£', '¥'];
const FUEL_TYPES = ['Petrol', 'Diesel', 'Premium', 'CNG'];
const THEME_LABEL: Record<ThemeMode, string> = { system: 'System', light: 'Light', dark: 'Dark' };
const POLICY_LABEL: Record<LockPolicy, string> = { off: 'Off', launch: 'Every launch', background: 'After background' };

export default function SettingsScreen() {
  const router = useRouter();
  const { colors, mode: themeMode, setMode } = useAppTheme();
  const security = useSecurity();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const [settings, setSettings] = useState<Settings | null>(null);
  const [pickerType, setPickerType] = useState<null | 'currency' | 'fuel' | 'theme' | 'lock' | 'background'>(null);
  const [pinModal, setPinModal] = useState<null | 'set' | 'confirm' | 'change'>(null);
  const [pinEntry, setPinEntry] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [pinErr, setPinErr] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [toast, setToast] = useState('');
  const [bioAvailable, setBioAvailable] = useState(false);

  const load = useCallback(async () => {
    const s = await getSettings();
    setSettings(s);
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  useEffect(() => {
    (async () => {
      const hw = await LocalAuthentication.hasHardwareAsync();
      const en = await LocalAuthentication.isEnrolledAsync();
      setBioAvailable(hw && en);
    })();
  }, []);

  const showToast = (m: string) => { setToast(m); setTimeout(() => setToast(''), 2000); };

  const update = async (patch: Partial<Settings>) => {
    if (!settings) return;
    const next = { ...settings, ...patch };
    setSettings(next);
    await saveSettings(next);
    showToast('Saved');
  };

  const onReset = async () => {
    await clearAll();
    setConfirmReset(false);
    load();
    showToast('All data cleared');
  };

  const openPinSet = () => {
    setPinEntry(''); setPinConfirm(''); setPinErr('');
    setPinModal('set');
  };

  const savePin = async () => {
    if (pinModal === 'set') {
      if (pinEntry.length !== 4) { setPinErr('PIN must be 4 digits'); return; }
      setPinModal('confirm');
      return;
    }
    if (pinModal === 'confirm') {
      if (pinConfirm !== pinEntry) { setPinErr('PINs do not match'); return; }
      await security.setPin(pinEntry);
      await security.setPolicy('launch');
      setPinModal(null);
      showToast('PIN set — lock enabled');
    }
  };

  const onDisableLock = async () => {
    await security.clearPin();
    showToast('Lock disabled');
  };

  const onExport = async () => {
    try {
      await exportBackup();
      showToast('Backup shared');
    } catch (e: any) {
      showToast('Export failed');
    }
  };
  const onImport = async () => {
    try {
      const r = await importBackup();
      showToast(r.message);
      load();
    } catch {
      showToast('Import failed');
    }
  };

  if (!settings) return <SafeAreaView style={styles.safe} />;

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>Settings</Text>

        {/* Preferences */}
        <Section title="Preferences" colors={colors} styles={styles}>
          <Row testID="row-currency" icon="currency-usd" label="Currency" value={settings.currency} onPress={() => setPickerType('currency')} styles={styles} colors={colors} />
          <Row testID="row-fuel" icon="fuel" label="Fuel Type" value={settings.fuelType} onPress={() => setPickerType('fuel')} styles={styles} colors={colors} />
          <Row testID="row-distance" icon="map-marker-distance" label="Distance Unit" value={settings.distanceUnit} styles={styles} colors={colors} />
          <Row testID="row-volume" icon="beaker-outline" label="Volume Unit" value={settings.volumeUnit} last styles={styles} colors={colors} />
        </Section>

        {/* Appearance */}
        <Section title="Appearance" colors={colors} styles={styles}>
          <Row testID="row-theme" icon="theme-light-dark" label="Theme" value={THEME_LABEL[themeMode]} onPress={() => setPickerType('theme')} last styles={styles} colors={colors} />
        </Section>

        {/* Security */}
        <Section title="Security" colors={colors} styles={styles}>
          {!security.hasPin ? (
            <Row testID="row-set-pin" icon="lock-plus-outline" label="Set PIN" value="Off" onPress={openPinSet} last styles={styles} colors={colors} />
          ) : (
            <>
              <Row testID="row-lock-policy" icon="lock-outline" label="Lock Policy" value={POLICY_LABEL[security.config.policy]} onPress={() => setPickerType('lock')} styles={styles} colors={colors} />
              {security.config.policy === 'background' && (
                <Row testID="row-lock-timeout" icon="timer-outline" label="Background Timeout" value={`${security.config.backgroundMinutes} min`} onPress={() => setPickerType('background')} styles={styles} colors={colors} />
              )}
              <Toggle
                testID="row-biometric"
                icon="fingerprint"
                label={bioAvailable ? 'Biometric Unlock' : 'Biometric (not available)'}
                value={security.config.biometricEnabled}
                disabled={!bioAvailable}
                onChange={(v) => security.setBiometric(v)}
                styles={styles}
                colors={colors}
              />
              <Row testID="row-disable-lock" icon="lock-open-variant-outline" label="Disable Lock & Remove PIN" value="" danger onPress={onDisableLock} last styles={styles} colors={colors} />
            </>
          )}
        </Section>

        {/* Reminders */}
        <Section title="Reminders" colors={colors} styles={styles}>
          <Row
            testID="row-reminders"
            icon="bell-outline"
            label="Refuel / Service / Insurance / PUC"
            value="Manage"
            onPress={() => router.push('/reminders')}
            last
            styles={styles}
            colors={colors}
          />
        </Section>

        {/* Data */}
        <Section title="Data" colors={colors} styles={styles}>
          <Row testID="row-backup" icon="cloud-upload-outline" label="Backup (Share JSON)" value="" onPress={onExport} styles={styles} colors={colors} />
          <Row testID="row-restore" icon="cloud-download-outline" label="Restore from file" value="" onPress={onImport} styles={styles} colors={colors} />
          <Row testID="row-reset" icon="delete-sweep-outline" label="Clear All Data" value="" danger onPress={() => setConfirmReset(true)} last styles={styles} colors={colors} />
        </Section>

        <Section title="About" colors={colors} styles={styles}>
          <View style={styles.aboutCard}>
            <MaterialCommunityIcons name="motorbike" size={28} color={colors.brandSecondary} />
            <Text style={styles.aboutTitle}>Bike Fuel Tracker</Text>
            <Text style={styles.aboutSub}>v1.1 · Offline-first mileage log</Text>
          </View>
        </Section>
      </ScrollView>

      {/* Currency / Fuel / Theme / Lock / Background picker */}
      <PickerModal
        visible={pickerType === 'currency'}
        title="Select Currency"
        options={CURRENCIES}
        current={settings.currency}
        onSelect={(v) => { update({ currency: v }); setPickerType(null); }}
        onClose={() => setPickerType(null)}
        testIdPrefix="currency"
        styles={styles} colors={colors}
      />
      <PickerModal
        visible={pickerType === 'fuel'}
        title="Select Fuel Type"
        options={FUEL_TYPES}
        current={settings.fuelType}
        onSelect={(v) => { update({ fuelType: v }); setPickerType(null); }}
        onClose={() => setPickerType(null)}
        testIdPrefix="fuel"
        styles={styles} colors={colors}
      />
      <PickerModal
        visible={pickerType === 'theme'}
        title="Select Theme"
        options={['system', 'light', 'dark']}
        current={themeMode}
        labels={THEME_LABEL as any}
        onSelect={(v) => { setMode(v as ThemeMode); setPickerType(null); showToast('Theme applied'); }}
        onClose={() => setPickerType(null)}
        testIdPrefix="theme"
        styles={styles} colors={colors}
      />
      <PickerModal
        visible={pickerType === 'lock'}
        title="Lock Policy"
        options={['off', 'launch', 'background']}
        current={security.config.policy}
        labels={POLICY_LABEL as any}
        onSelect={async (v) => { await security.setPolicy(v as LockPolicy); setPickerType(null); showToast('Policy updated'); }}
        onClose={() => setPickerType(null)}
        testIdPrefix="policy"
        styles={styles} colors={colors}
      />
      <PickerModal
        visible={pickerType === 'background'}
        title="Lock after (minutes)"
        options={['1', '5', '15', '30']}
        current={String(security.config.backgroundMinutes)}
        onSelect={async (v) => { await security.setBackgroundMinutes(Number(v)); setPickerType(null); showToast('Timeout updated'); }}
        onClose={() => setPickerType(null)}
        testIdPrefix="bg-min"
        styles={styles} colors={colors}
      />

      {/* PIN modal */}
      <Modal transparent visible={!!pinModal} animationType="fade" onRequestClose={() => setPinModal(null)}>
        <View style={styles.backdrop}>
          <View style={styles.modal}>
            <MaterialCommunityIcons name="lock-outline" size={32} color={colors.brandSecondary} />
            <Text style={styles.modalTitle}>
              {pinModal === 'set' ? 'Set a 4-digit PIN' : 'Re-enter PIN'}
            </Text>
            <TextInput
              value={pinModal === 'set' ? pinEntry : pinConfirm}
              onChangeText={(t) => {
                const digits = t.replace(/[^0-9]/g, '').slice(0, 4);
                if (pinModal === 'set') setPinEntry(digits);
                else setPinConfirm(digits);
                setPinErr('');
              }}
              keyboardType="number-pad"
              secureTextEntry
              maxLength={4}
              style={styles.pinInput}
              testID="pin-input"
              autoFocus
            />
            {!!pinErr && <Text style={styles.err}>{pinErr}</Text>}
            <View style={styles.modalRow}>
              <Pressable style={[styles.modalBtn, styles.modalCancel]} onPress={() => setPinModal(null)} testID="pin-cancel">
                <Text style={{ color: colors.onSurface, fontWeight: '600' }}>Cancel</Text>
              </Pressable>
              <Pressable style={[styles.modalBtn, { backgroundColor: colors.brandSecondary }]} onPress={savePin} testID="pin-next">
                <Text style={{ color: colors.onBrandSecondary, fontWeight: '700' }}>
                  {pinModal === 'set' ? 'Next' : 'Confirm'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Reset confirm */}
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

function Section({ title, children, styles }: any) {
  return (
    <View style={{ marginTop: spacing.lg }}>
      <Text style={styles.sectionTitle}>{title.toUpperCase()}</Text>
      <View style={styles.sectionCard}>{children}</View>
    </View>
  );
}

function Row({ icon, label, value, onPress, danger, testID, last, styles, colors }: any) {
  return (
    <Pressable onPress={onPress} style={[styles.row, last && { borderBottomWidth: 0 }]} testID={testID}>
      <MaterialCommunityIcons name={icon} size={20} color={danger ? colors.error : colors.brandPrimary} />
      <Text style={[styles.rowLabel, danger && { color: colors.error }]}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
      {onPress && <MaterialCommunityIcons name="chevron-right" size={20} color={colors.muted} />}
    </Pressable>
  );
}

function Toggle({ icon, label, value, onChange, disabled, testID, styles, colors }: any) {
  return (
    <Pressable
      onPress={() => !disabled && onChange(!value)}
      style={[styles.row, disabled && { opacity: 0.5 }]}
      testID={testID}
    >
      <MaterialCommunityIcons name={icon} size={20} color={colors.brandPrimary} />
      <Text style={styles.rowLabel}>{label}</Text>
      <View
        style={[
          styles.switchTrack,
          value && { backgroundColor: colors.brandSecondary, borderColor: colors.brandSecondary },
        ]}
      >
        <View style={[styles.switchThumb, value && { transform: [{ translateX: 18 }] }]} />
      </View>
    </Pressable>
  );
}

function PickerModal({ visible, title, options, current, onSelect, onClose, testIdPrefix, labels, styles, colors }: any) {
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.modal} onPress={(e) => e.stopPropagation()}>
          <Text style={styles.modalTitle}>{title}</Text>
          {options.map((o: string) => {
            const active = o === current;
            const lbl = labels?.[o] ?? o;
            return (
              <Pressable
                key={o}
                testID={`${testIdPrefix}-opt-${o}`}
                onPress={() => onSelect(o)}
                style={[styles.optRow, active && { backgroundColor: colors.brandTertiary }]}
              >
                <Text style={[styles.optText, active && { color: colors.brandSecondary, fontWeight: '700' }]}>{lbl}</Text>
                {active && <MaterialCommunityIcons name="check" size={20} color={colors.brandSecondary} />}
              </Pressable>
            );
          })}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const makeStyles = (colors: any) => StyleSheet.create({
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
  switchTrack: {
    width: 42, height: 24, borderRadius: 12,
    backgroundColor: colors.surfaceTertiary,
    borderWidth: 1, borderColor: colors.border,
    justifyContent: 'center',
    padding: 2,
  },
  switchThumb: {
    width: 18, height: 18, borderRadius: 9,
    backgroundColor: '#fff',
  },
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
  modalTitle: { color: colors.onSurface, fontSize: 16, fontWeight: '700', marginTop: spacing.sm, marginBottom: spacing.sm },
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
  pinInput: {
    backgroundColor: colors.surfaceTertiary,
    borderRadius: radius.md,
    color: colors.onSurface,
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: 12,
    textAlign: 'center',
    paddingVertical: 12,
    paddingHorizontal: spacing.lg,
    marginTop: spacing.md,
    width: 200,
    borderWidth: 1,
    borderColor: colors.border,
  },
  err: { color: colors.error, marginTop: spacing.sm, fontWeight: '600' },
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
