import { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, Pressable, TextInput } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as LocalAuthentication from 'expo-local-authentication';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppTheme } from '@/src/theme-context';
import { useSecurity } from '@/src/security-context';
import { radius, spacing } from '@/src/theme';

export default function LockScreen() {
  const { colors } = useAppTheme();
  const { verifyPin, unlock, config } = useSecurity();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [bioSupported, setBioSupported] = useState(false);
  const styles = useMemo(() => makeStyles(colors), [colors]);

  useEffect(() => {
    (async () => {
      const hasHw = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      setBioSupported(hasHw && enrolled);
      if (config.biometricEnabled && hasHw && enrolled) {
        tryBiometric();
      }
    })();
  }, []); // eslint-disable-line

  const tryBiometric = async () => {
    try {
      const r = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Unlock Bike Fuel Tracker',
        fallbackLabel: 'Use PIN',
      });
      if (r.success) unlock();
    } catch {}
  };

  const submit = async (next: string) => {
    if (next.length === 4) {
      const ok = await verifyPin(next);
      if (ok) {
        setPin('');
        setError('');
        unlock();
      } else {
        setError('Incorrect PIN');
        setPin('');
      }
    }
  };

  const onDigit = (d: string) => {
    setError('');
    const next = (pin + d).slice(0, 4);
    setPin(next);
    submit(next);
  };
  const onBack = () => { setError(''); setPin(pin.slice(0, -1)); };

  return (
    <View style={styles.overlay}>
      <SafeAreaView style={{ flex: 1, width: '100%' }}>
        <View style={styles.content}>
          <MaterialCommunityIcons name="lock-outline" size={56} color={colors.brandSecondary} />
          <Text style={styles.title}>Enter PIN</Text>
          <Text style={styles.sub}>Bike Fuel Tracker is locked</Text>

          <View style={styles.dots}>
            {[0, 1, 2, 3].map((i) => (
              <View
                key={i}
                style={[styles.dot, i < pin.length && styles.dotFilled]}
                testID={`lock-dot-${i}`}
              />
            ))}
          </View>

          {!!error && <Text style={styles.err} testID="lock-error">{error}</Text>}

          <View style={styles.pad}>
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
              <Pressable
                key={d}
                style={styles.key}
                onPress={() => onDigit(d)}
                testID={`lock-key-${d}`}
              >
                <Text style={styles.keyText}>{d}</Text>
              </Pressable>
            ))}
            <Pressable
              style={styles.key}
              onPress={config.biometricEnabled && bioSupported ? tryBiometric : undefined}
              testID="lock-key-bio"
            >
              {config.biometricEnabled && bioSupported ? (
                <MaterialCommunityIcons name="fingerprint" size={28} color={colors.brandSecondary} />
              ) : (
                <Text style={styles.keyText}> </Text>
              )}
            </Pressable>
            <Pressable style={styles.key} onPress={() => onDigit('0')} testID="lock-key-0">
              <Text style={styles.keyText}>0</Text>
            </Pressable>
            <Pressable style={styles.key} onPress={onBack} testID="lock-key-back">
              <MaterialCommunityIcons name="backspace-outline" size={24} color={colors.onSurface} />
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const makeStyles = (colors: any) => StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: colors.surface,
    zIndex: 9999,
    elevation: 20,
  },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  title: { color: colors.onSurface, fontSize: 22, fontWeight: '700', marginTop: spacing.md },
  sub: { color: colors.muted, marginTop: 4 },
  dots: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.xl },
  dot: {
    width: 14, height: 14, borderRadius: 7,
    borderWidth: 2, borderColor: colors.borderStrong, backgroundColor: 'transparent',
  },
  dotFilled: { backgroundColor: colors.brandSecondary, borderColor: colors.brandSecondary },
  err: { color: colors.error, marginTop: spacing.md, fontWeight: '600' },
  pad: {
    marginTop: spacing.xxl,
    width: 260,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  key: {
    width: 72, height: 72, borderRadius: 36,
    backgroundColor: colors.surfaceSecondary,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: colors.border,
  },
  keyText: { color: colors.onSurface, fontSize: 24, fontWeight: '600' },
});
