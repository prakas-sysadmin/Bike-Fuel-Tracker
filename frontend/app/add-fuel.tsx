import { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import DateTimePicker from '@react-native-community/datetimepicker';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { radius, spacing } from '@/src/theme';
import { useAppTheme } from '@/src/theme-context';
import { addEntry, getEntries, newId, updateEntry } from '@/src/storage';
import { FuelEntry } from '@/src/types';

export default function AddFuelScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const editingId = typeof params.id === 'string' ? params.id : undefined;
  const isEdit = !!editingId;
  const { colors } = useAppTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const [dateObj, setDateObj] = useState(new Date());
  const [timeObj, setTimeObj] = useState(new Date());
  const [showDate, setShowDate] = useState(false);
  const [showTime, setShowTime] = useState(false);

  const [pricePerLiter, setPricePerLiter] = useState('');
  const [amountPaid, setAmountPaid] = useState('');
  const [liters, setLiters] = useState('');
  const [odometer, setOdometer] = useState('');
  const [petrolPump, setPetrolPump] = useState('');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [prevMaxOdo, setPrevMaxOdo] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const entries = await getEntries();
      if (isEdit) {
        const e = entries.find((x) => x.id === editingId);
        if (e) {
          setDateObj(new Date(`${e.date}T${e.time}:00`));
          setTimeObj(new Date(`${e.date}T${e.time}:00`));
          setPricePerLiter(String(e.pricePerLiter));
          setAmountPaid(String(e.amountPaid));
          setLiters(String(e.liters));
          setOdometer(String(e.odometer));
          setPetrolPump(e.petrolPump ?? '');
          setLocation(e.location ?? '');
          setNotes(e.notes ?? '');
        }
        // For edit, prev max is odometer of previous chronological entry
        const sorted = [...entries].sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`));
        const idx = sorted.findIndex((x) => x.id === editingId);
        setPrevMaxOdo(idx > 0 ? sorted[idx - 1].odometer : 0);
      } else {
        const maxOdo = entries.reduce((m, e) => Math.max(m, e.odometer), 0);
        setPrevMaxOdo(maxOdo);
      }
    })();
  }, [editingId, isEdit]);

  // Auto-calc liters when price & amount are entered
  const autoLiters = useMemo(() => {
    const p = parseFloat(pricePerLiter);
    const a = parseFloat(amountPaid);
    if (p > 0 && a > 0) return (a / p).toFixed(2);
    return '';
  }, [pricePerLiter, amountPaid]);

  useEffect(() => {
    if (autoLiters && !liters) setLiters(autoLiters);
  }, [autoLiters]); // eslint-disable-line

  const validate = () => {
    const e: Record<string, string> = {};
    const p = parseFloat(pricePerLiter);
    const a = parseFloat(amountPaid);
    const l = parseFloat(liters);
    const o = parseFloat(odometer);
    if (!(p > 0)) e.pricePerLiter = 'Enter valid price';
    if (!(a > 0)) e.amountPaid = 'Amount must be > 0';
    if (!(l > 0)) e.liters = 'Liters must be > 0';
    if (!(o > 0)) e.odometer = 'Enter odometer';
    else if (o < prevMaxOdo) e.odometer = `Must be ≥ ${prevMaxOdo}`;
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const onSave = async () => {
    if (!validate()) return;
    setSaving(true);
    const isoDate = dateObj.toISOString().slice(0, 10);
    const hh = String(timeObj.getHours()).padStart(2, '0');
    const mm = String(timeObj.getMinutes()).padStart(2, '0');
    const entry: FuelEntry = {
      id: isEdit ? editingId! : newId(),
      date: isoDate,
      time: `${hh}:${mm}`,
      pricePerLiter: parseFloat(pricePerLiter),
      amountPaid: parseFloat(amountPaid),
      liters: parseFloat(liters),
      odometer: parseFloat(odometer),
      petrolPump: petrolPump || undefined,
      location: location || undefined,
      notes: notes || undefined,
      createdAt: Date.now(),
    };
    if (isEdit) {
      await updateEntry(editingId!, entry);
    } else {
      await addEntry(entry);
    }
    setSaving(false);
    router.back();
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} testID="close-add-fuel" hitSlop={10}>
          <MaterialCommunityIcons name="close" size={26} color={colors.onSurface} />
        </Pressable>
        <Text style={styles.title}>{isEdit ? 'Edit Refill' : 'Add Fuel Entry'}</Text>
        <View style={{ width: 26 }} />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          testID="add-fuel-scroll"
        >
          {/* Date + Time */}
          <View style={styles.row2}>
            <Pressable
              testID="date-picker-btn"
              style={styles.pickerBox}
              onPress={() => setShowDate(true)}
            >
              <Text style={styles.labelSm}>DATE</Text>
              <Text style={styles.pickerVal}>{dateObj.toLocaleDateString()}</Text>
            </Pressable>
            <Pressable
              testID="time-picker-btn"
              style={styles.pickerBox}
              onPress={() => setShowTime(true)}
            >
              <Text style={styles.labelSm}>TIME</Text>
              <Text style={styles.pickerVal}>
                {timeObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </Text>
            </Pressable>
          </View>
          {showDate && (
            <DateTimePicker
              value={dateObj}
              mode="date"
              display={Platform.OS === 'ios' ? 'inline' : 'default'}
              onChange={(_, d) => {
                setShowDate(Platform.OS === 'ios');
                if (d) setDateObj(d);
              }}
              maximumDate={new Date()}
            />
          )}
          {showTime && (
            <DateTimePicker
              value={timeObj}
              mode="time"
              display="default"
              onChange={(_, d) => {
                setShowTime(false);
                if (d) setTimeObj(d);
              }}
            />
          )}

          <Field
            label="Fuel Price per Liter"
            icon="currency-inr"
            value={pricePerLiter}
            onChangeText={setPricePerLiter}
            error={errors.pricePerLiter}
            keyboardType="decimal-pad"
            testID="input-price-per-liter"
            placeholder="e.g., 105.50"
            styles={styles}
            colors={colors}
          />
          <Field
            label="Total Amount Paid"
            icon="cash"
            value={amountPaid}
            onChangeText={setAmountPaid}
            error={errors.amountPaid}
            keyboardType="decimal-pad"
            testID="input-amount-paid"
            placeholder="e.g., 500"
            styles={styles}
            colors={colors}
          />
          <Field
            label={`Liters Filled ${autoLiters && !liters ? '(auto)' : ''}`}
            icon="fuel"
            value={liters}
            onChangeText={setLiters}
            error={errors.liters}
            keyboardType="decimal-pad"
            testID="input-liters"
            placeholder={autoLiters || 'e.g., 4.75'}
            styles={styles}
            colors={colors}
          />
          <Field
            label={`Current Odometer (KM) ${prevMaxOdo > 0 ? `— min ${prevMaxOdo}` : ''}`}
            icon="speedometer"
            value={odometer}
            onChangeText={setOdometer}
            error={errors.odometer}
            keyboardType="decimal-pad"
            testID="input-odometer"
            placeholder="e.g., 12235"
            styles={styles}
            colors={colors}
          />
          <Field
            label="Petrol Pump (Optional)"
            icon="gas-station"
            value={petrolPump}
            onChangeText={setPetrolPump}
            testID="input-pump"
            placeholder="e.g., HP Shell"
            styles={styles}
            colors={colors}
          />
          <Field
            label="Location (Optional)"
            icon="map-marker-outline"
            value={location}
            onChangeText={setLocation}
            testID="input-location"
            placeholder="e.g., MG Road"
            styles={styles}
            colors={colors}
          />
          <Field
            label="Notes (Optional)"
            icon="note-text-outline"
            value={notes}
            onChangeText={setNotes}
            testID="input-notes"
            placeholder="Any remarks"
            multiline
            styles={styles}
            colors={colors}
          />

          <Pressable
            testID="save-fuel-btn"
            style={[styles.saveBtn, saving && { opacity: 0.6 }]}
            disabled={saving}
            onPress={onSave}
          >
            <MaterialCommunityIcons name="check-circle" size={22} color={colors.onBrandSecondary} />
            <Text style={styles.saveText}>{isEdit ? 'Update Entry' : 'Save Entry'}</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({
  label,
  icon,
  value,
  onChangeText,
  error,
  keyboardType,
  placeholder,
  testID,
  multiline,
  styles,
  colors,
}: {
  label: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  value: string;
  onChangeText: (v: string) => void;
  error?: string;
  keyboardType?: 'default' | 'decimal-pad' | 'number-pad';
  placeholder?: string;
  testID?: string;
  multiline?: boolean;
  styles: any;
  colors: any;
}) {
  return (
    <View style={{ marginBottom: spacing.md }}>
      <Text style={styles.labelSm}>{label.toUpperCase()}</Text>
      <View
        style={[
          styles.inputWrap,
          !!error && { borderColor: colors.error },
          multiline && { alignItems: 'flex-start' },
        ]}
      >
        <MaterialCommunityIcons name={icon} size={20} color={colors.muted} />
        <TextInput
          testID={testID}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          keyboardType={keyboardType || 'default'}
          style={[styles.input, multiline && { minHeight: 80, textAlignVertical: 'top' }]}
          multiline={multiline}
        />
      </View>
      {!!error && <Text style={styles.errText}>{error}</Text>}
    </View>
  );
}

const makeStyles = (colors: any) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  title: { color: colors.onSurface, fontSize: 18, fontWeight: '700' },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  row2: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.md },
  pickerBox: {
    flex: 1,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  labelSm: { color: colors.muted, fontSize: 11, letterSpacing: 1, marginBottom: 6 },
  pickerVal: { color: colors.onSurface, fontSize: 15, fontWeight: '600' },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    color: colors.onSurface,
    fontSize: 15,
    paddingVertical: Platform.OS === 'ios' ? 14 : 10,
  },
  errText: { color: colors.error, fontSize: 12, marginTop: 4, marginLeft: 4 },
  saveBtn: {
    marginTop: spacing.xl,
    backgroundColor: colors.brandSecondary,
    borderRadius: radius.pill,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  saveText: { color: colors.onBrandSecondary, fontSize: 16, fontWeight: '700' },
});
