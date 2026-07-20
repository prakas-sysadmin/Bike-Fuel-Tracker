import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, TextInput, Platform, Modal,
} from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useAppTheme } from '@/src/theme-context';
import { radius, spacing } from '@/src/theme';
import {
  Reminder, ReminderType, TYPE_META, cancelReminder, ensurePermission,
  getReminders, newReminderId, scheduleReminder,
} from '@/src/reminders';

const DEFAULT_TITLES: Record<ReminderType, string> = {
  refuel: 'Time to refuel',
  service: 'Bike service due',
  insurance: 'Insurance renewal',
  pollution: 'Pollution certificate renewal',
};

export default function RemindersScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const [items, setItems] = useState<Reminder[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [type, setType] = useState<ReminderType>('refuel');
  const [title, setTitle] = useState<string>(DEFAULT_TITLES.refuel);
  const [note, setNote] = useState('');
  const [when, setWhen] = useState<Date>(new Date(Date.now() + 24 * 60 * 60 * 1000));
  const [showDate, setShowDate] = useState(false);
  const [showTime, setShowTime] = useState(false);
  const [toast, setToast] = useState('');

  const load = useCallback(async () => {
    setItems((await getReminders()).sort((a, b) => a.triggerAt - b.triggerAt));
  }, []);

  useEffect(() => { load(); }, [load]);

  const onSelectType = (t: ReminderType) => {
    setType(t);
    setTitle(DEFAULT_TITLES[t]);
  };

  const onSave = async () => {
    const granted = await ensurePermission();
    if (!granted) {
      setToast('Notification permission denied');
      setTimeout(() => setToast(''), 2500);
      return;
    }
    if (when.getTime() <= Date.now()) {
      setToast('Choose a future date & time');
      setTimeout(() => setToast(''), 2500);
      return;
    }
    await scheduleReminder({
      id: newReminderId(),
      type,
      title,
      body: note || `Tap to open Bike Fuel Tracker`,
      triggerAt: when.getTime(),
    });
    setShowAdd(false);
    setNote('');
    setWhen(new Date(Date.now() + 24 * 60 * 60 * 1000));
    setType('refuel');
    setTitle(DEFAULT_TITLES.refuel);
    setToast('Reminder scheduled');
    setTimeout(() => setToast(''), 2000);
    load();
  };

  const remove = async (id: string) => {
    await cancelReminder(id);
    load();
  };

  const now = Date.now();

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10} testID="close-reminders">
          <MaterialCommunityIcons name="close" size={26} color={colors.onSurface} />
        </Pressable>
        <Text style={styles.title}>Reminders</Text>
        <Pressable onPress={() => setShowAdd(true)} hitSlop={10} testID="add-reminder-btn">
          <MaterialCommunityIcons name="plus" size={26} color={colors.brandSecondary} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {items.length === 0 ? (
          <View style={styles.empty}>
            <MaterialCommunityIcons name="bell-outline" size={48} color={colors.brandPrimary} />
            <Text style={styles.emptyTitle}>No reminders yet</Text>
            <Text style={styles.emptyText}>
              Add refuel, service, insurance, or pollution reminders — you&apos;ll get a notification.
            </Text>
            <Pressable style={styles.primaryBtn} onPress={() => setShowAdd(true)} testID="empty-add-reminder">
              <MaterialCommunityIcons name="plus" size={20} color={colors.onBrandSecondary} />
              <Text style={styles.primaryBtnText}>Add reminder</Text>
            </Pressable>
          </View>
        ) : (
          items.map((r) => {
            const meta = TYPE_META[r.type];
            const past = r.triggerAt < now;
            return (
              <View key={r.id} style={styles.card} testID={`reminder-${r.id}`}>
                <View style={[styles.iconBubble, { backgroundColor: colors.brandTertiary }]}>
                  <MaterialCommunityIcons name={meta.icon} size={22} color={meta.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle} numberOfLines={1}>{r.title}</Text>
                  <Text style={styles.cardSub}>
                    {new Date(r.triggerAt).toLocaleString()} {past ? '· fired' : ''}
                  </Text>
                  {!!r.body && <Text style={styles.cardBody} numberOfLines={2}>{r.body}</Text>}
                </View>
                <Pressable onPress={() => remove(r.id)} hitSlop={8} testID={`remove-reminder-${r.id}`}>
                  <MaterialCommunityIcons name="trash-can-outline" size={22} color={colors.error} />
                </Pressable>
              </View>
            );
          })
        )}
      </ScrollView>

      <Modal transparent visible={showAdd} animationType="slide" onRequestClose={() => setShowAdd(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>New Reminder</Text>
              <Pressable onPress={() => setShowAdd(false)} hitSlop={10} testID="close-add-reminder">
                <MaterialCommunityIcons name="close" size={22} color={colors.onSurface} />
              </Pressable>
            </View>

            <Text style={styles.labelSm}>TYPE</Text>
            <View style={styles.typeRow}>
              {(Object.keys(TYPE_META) as ReminderType[]).map((t) => {
                const active = type === t;
                const meta = TYPE_META[t];
                return (
                  <Pressable
                    key={t}
                    style={[styles.typeChip, active && { backgroundColor: colors.brandTertiary, borderColor: colors.brandPrimary }]}
                    onPress={() => onSelectType(t)}
                    testID={`type-${t}`}
                  >
                    <MaterialCommunityIcons name={meta.icon} size={16} color={active ? colors.brandSecondary : colors.onSurfaceTertiary} />
                    <Text style={[styles.typeText, active && { color: colors.brandSecondary, fontWeight: '700' }]}>
                      {meta.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.labelSm}>TITLE</Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              style={styles.input}
              placeholder="Reminder title"
              placeholderTextColor={colors.muted}
              testID="input-reminder-title"
            />

            <Text style={styles.labelSm}>NOTE (OPTIONAL)</Text>
            <TextInput
              value={note}
              onChangeText={setNote}
              style={styles.input}
              placeholder="Additional details"
              placeholderTextColor={colors.muted}
              testID="input-reminder-note"
            />

            <View style={styles.row2}>
              <Pressable style={styles.pickerBox} onPress={() => setShowDate(true)} testID="reminder-date-btn">
                <Text style={styles.labelSm}>DATE</Text>
                <Text style={styles.pickerVal}>{when.toLocaleDateString()}</Text>
              </Pressable>
              <Pressable style={styles.pickerBox} onPress={() => setShowTime(true)} testID="reminder-time-btn">
                <Text style={styles.labelSm}>TIME</Text>
                <Text style={styles.pickerVal}>
                  {when.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </Text>
              </Pressable>
            </View>
            {showDate && (
              <DateTimePicker
                value={when}
                mode="date"
                display={Platform.OS === 'ios' ? 'inline' : 'default'}
                minimumDate={new Date()}
                onChange={(_, d) => { setShowDate(Platform.OS === 'ios'); if (d) setWhen(mergeDate(when, d)); }}
              />
            )}
            {showTime && (
              <DateTimePicker
                value={when}
                mode="time"
                display="default"
                onChange={(_, d) => { setShowTime(false); if (d) setWhen(mergeTime(when, d)); }}
              />
            )}

            <Pressable style={styles.primaryBtn} onPress={onSave} testID="save-reminder-btn">
              <MaterialCommunityIcons name="bell-plus-outline" size={20} color={colors.onBrandSecondary} />
              <Text style={styles.primaryBtnText}>Schedule reminder</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {!!toast && (
        <View style={styles.toast} testID="reminders-toast">
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      )}
    </SafeAreaView>
  );
}

function mergeDate(base: Date, d: Date) {
  const n = new Date(base);
  n.setFullYear(d.getFullYear(), d.getMonth(), d.getDate());
  return n;
}
function mergeTime(base: Date, d: Date) {
  const n = new Date(base);
  n.setHours(d.getHours(), d.getMinutes(), 0, 0);
  return n;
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
  scroll: { padding: spacing.lg, paddingBottom: 60 },
  empty: { alignItems: 'center', padding: spacing.xxl },
  emptyTitle: { color: colors.onSurface, fontWeight: '700', fontSize: 16, marginTop: spacing.md },
  emptyText: { color: colors.muted, fontSize: 13, marginTop: 4, textAlign: 'center', marginBottom: spacing.lg },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  iconBubble: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { color: colors.onSurface, fontWeight: '700', fontSize: 14 },
  cardSub: { color: colors.muted, fontSize: 12, marginTop: 2 },
  cardBody: { color: colors.onSurfaceTertiary, fontSize: 12, marginTop: 4 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  modalTitle: { color: colors.onSurface, fontSize: 18, fontWeight: '700' },
  labelSm: { color: colors.muted, fontSize: 11, letterSpacing: 1, marginTop: spacing.md, marginBottom: 6 },
  typeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  typeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
  },
  typeText: { color: colors.onSurfaceTertiary, fontSize: 13 },
  input: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: Platform.OS === 'ios' ? 14 : 10,
    color: colors.onSurface,
    fontSize: 15,
  },
  row2: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm },
  pickerBox: {
    flex: 1,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  pickerVal: { color: colors.onSurface, fontSize: 15, fontWeight: '600' },
  primaryBtn: {
    marginTop: spacing.xl,
    backgroundColor: colors.brandSecondary,
    borderRadius: radius.pill,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  primaryBtnText: { color: colors.onBrandSecondary, fontSize: 16, fontWeight: '700' },
  toast: {
    position: 'absolute',
    bottom: 30,
    alignSelf: 'center',
    backgroundColor: colors.brandTertiary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
  },
  toastText: { color: colors.brandSecondary, fontWeight: '700' },
});
