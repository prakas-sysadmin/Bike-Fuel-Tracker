import { useCallback, useMemo, useState } from 'react';import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  TextInput,
  ScrollView,
  Modal,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { radius, spacing } from '@/src/theme';
import { useAppTheme } from '@/src/theme-context';
import { computeDerived, deleteEntry, getEntries, getSettings } from '@/src/storage';
import { ComputedEntry, Settings } from '@/src/types';
import { fmtDate, fmtMoney, fmtNum, monthKey, monthLabel } from '@/src/format';

type SortMode = 'newest' | 'oldest' | 'mileage_desc' | 'mileage_asc';

export default function HistoryScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [entries, setEntries] = useState<ComputedEntry[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [search, setSearch] = useState('');
  const [filterMonth, setFilterMonth] = useState<string>('all'); // yyyy-mm or 'all'
  const [sort, setSort] = useState<SortMode>('newest');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [raw, s] = await Promise.all([getEntries(), getSettings()]);
    setEntries(computeDerived(raw));
    setSettings(s);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const currency = settings?.currency ?? '₹';

  const months = useMemo(() => {
    const set = new Set<string>();
    entries.forEach((e) => set.add(monthKey(e.date)));
    return Array.from(set).sort().reverse();
  }, [entries]);

  const filtered = useMemo(() => {
    let arr = [...entries];
    if (filterMonth !== 'all') arr = arr.filter((e) => monthKey(e.date) === filterMonth);
    if (search.trim()) {
      const q = search.toLowerCase();
      arr = arr.filter(
        (e) =>
          e.date.includes(q) ||
          (e.petrolPump || '').toLowerCase().includes(q) ||
          (e.location || '').toLowerCase().includes(q) ||
          (e.notes || '').toLowerCase().includes(q)
      );
    }
    switch (sort) {
      case 'newest':
        arr.sort((a, b) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`));
        break;
      case 'oldest':
        arr.sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`));
        break;
      case 'mileage_desc':
        arr.sort((a, b) => (b.mileage ?? -1) - (a.mileage ?? -1));
        break;
      case 'mileage_asc':
        arr.sort((a, b) => (a.mileage ?? Infinity) - (b.mileage ?? Infinity));
        break;
    }
    return arr;
  }, [entries, filterMonth, search, sort]);

  const onDelete = async () => {
    if (confirmDelete) {
      await deleteEntry(confirmDelete);
      setConfirmDelete(null);
      load();
    }
  };

  const chips: { key: string; label: string }[] = [
    { key: 'all', label: 'All' },
    ...months.map((m) => ({ key: m, label: monthLabel(m) })),
  ];

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.title}>Fuel History</Text>
        <Pressable
          testID="history-sort-btn"
          onPress={() => {
            const order: SortMode[] = ['newest', 'oldest', 'mileage_desc', 'mileage_asc'];
            const i = order.indexOf(sort);
            setSort(order[(i + 1) % order.length]);
          }}
          style={styles.sortBtn}
        >
          <MaterialCommunityIcons name="sort" size={16} color={colors.brandSecondary} />
          <Text style={styles.sortText}>{sortLabel(sort)}</Text>
        </Pressable>
      </View>

      {/* Search */}
      <View style={styles.searchWrap}>
        <MaterialCommunityIcons name="magnify" size={20} color={colors.muted} />
        <TextInput
          testID="history-search"
          value={search}
          onChangeText={setSearch}
          placeholder="Search date, pump, notes…"
          placeholderTextColor={colors.muted}
          style={styles.searchInput}
        />
        {search.length > 0 && (
          <Pressable onPress={() => setSearch('')} testID="clear-search">
            <MaterialCommunityIcons name="close-circle" size={18} color={colors.muted} />
          </Pressable>
        )}
      </View>

      {/* Filter chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipRow}
        style={{ maxHeight: 56, marginBottom: spacing.sm }}
      >
        {chips.map((c) => {
          const active = filterMonth === c.key;
          return (
            <Pressable
              key={c.key}
              testID={`chip-${c.key}`}
              onPress={() => setFilterMonth(c.key)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{c.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120 }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <MaterialCommunityIcons name="fuel" size={48} color={colors.brandPrimary} />
            <Text style={styles.emptyTitle}>No entries yet</Text>
            <Text style={styles.emptyText}>Add your first fuel refill to see it here.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.card} testID={`entry-${item.id}`}>
            <View style={styles.cardTop}>
              <View>
                <Text style={styles.cardDate}>{fmtDate(item.date)}</Text>
                <Text style={styles.cardTime}>{item.time} • {item.petrolPump || 'Unknown pump'}</Text>
              </View>
              <View style={styles.mileagePill}>
                <MaterialCommunityIcons name="fuel" size={14} color={colors.brandSecondary} />
                <Text style={styles.mileageText}>
                  {item.mileage !== null ? `${fmtNum(item.mileage, 1)} KM/L` : 'N/A'}
                </Text>
              </View>
            </View>

            <View style={styles.cardGrid}>
              <Cell label="Odometer" value={`${fmtNum(item.odometer)} KM`} styles={styles} />
              <Cell label="Amount" value={fmtMoney(item.amountPaid, currency)} styles={styles} />
              <Cell label="Liters" value={`${fmtNum(item.liters, 2)} L`} styles={styles} />
              <Cell label="Price/L" value={fmtMoney(item.pricePerLiter, currency)} styles={styles} />
              <Cell
                label="Distance"
                value={item.distanceTravelled !== null ? `${fmtNum(item.distanceTravelled)} KM` : '—'}
                styles={styles}
              />
              <Cell label="Location" value={item.location || '—'} styles={styles} />
            </View>

            {item.notes ? (
              <Text style={styles.notes} numberOfLines={2}>
                <MaterialCommunityIcons name="note-text-outline" size={12} color={colors.muted} />{' '}
                {item.notes}
              </Text>
            ) : null}

            <View style={styles.actionRow}>
              <Pressable
                testID={`edit-${item.id}`}
                style={styles.actionBtn}
                onPress={() => router.push({ pathname: '/edit-fuel', params: { id: item.id } })}
              >
                <MaterialCommunityIcons name="pencil-outline" size={16} color={colors.brandSecondary} />
                <Text style={styles.actionText}>Edit</Text>
              </Pressable>
              <Pressable
                testID={`delete-${item.id}`}
                style={[styles.actionBtn, { borderColor: colors.error + '55' }]}
                onPress={() => setConfirmDelete(item.id)}
              >
                <MaterialCommunityIcons name="trash-can-outline" size={16} color={colors.error} />
                <Text style={[styles.actionText, { color: colors.error }]}>Delete</Text>
              </Pressable>
            </View>
          </View>
        )}
      />

      {/* Delete confirm */}
      <Modal transparent visible={!!confirmDelete} animationType="fade" onRequestClose={() => setConfirmDelete(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <MaterialCommunityIcons name="alert-circle-outline" size={36} color={colors.error} />
            <Text style={styles.modalTitle}>Delete this entry?</Text>
            <Text style={styles.modalSub}>This cannot be undone.</Text>
            <View style={styles.modalRow}>
              <Pressable
                testID="cancel-delete"
                style={[styles.modalBtn, styles.modalCancel]}
                onPress={() => setConfirmDelete(null)}
              >
                <Text style={{ color: colors.onSurface, fontWeight: '600' }}>Cancel</Text>
              </Pressable>
              <Pressable
                testID="confirm-delete"
                style={[styles.modalBtn, { backgroundColor: colors.error }]}
                onPress={onDelete}
              >
                <Text style={{ color: '#fff', fontWeight: '700' }}>Delete</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Pressable
        testID="history-fab-add"
        style={styles.fab}
        onPress={() => router.push('/add-fuel')}
      >
        <MaterialCommunityIcons name="plus" size={28} color={colors.onBrandSecondary} />
      </Pressable>
    </SafeAreaView>
  );
}

function sortLabel(s: SortMode) {
  return {
    newest: 'Newest',
    oldest: 'Oldest',
    mileage_desc: 'Mileage ↓',
    mileage_asc: 'Mileage ↑',
  }[s];
}

function Cell({ label, value, styles }: { label: string; value: string; styles: any }) {
  return (
    <View style={styles.cell}>
      <Text style={styles.cellLabel}>{label}</Text>
      <Text style={styles.cellVal} numberOfLines={1}>{value}</Text>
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
  },
  title: { color: colors.onSurface, fontSize: 22, fontWeight: '700' },
  sortBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: colors.brandTertiary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  sortText: { color: colors.brandSecondary, fontSize: 12, fontWeight: '600' },
  searchWrap: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  searchInput: { flex: 1, color: colors.onSurface, paddingVertical: 10, fontSize: 14 },
  chipRow: { paddingHorizontal: spacing.lg, gap: spacing.sm, alignItems: 'center', height: 56 },
  chip: {
    flexShrink: 0,
    height: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: colors.brandTertiary, borderColor: colors.brandPrimary },
  chipText: { color: colors.onSurfaceTertiary, fontSize: 13, fontWeight: '500' },
  chipTextActive: { color: colors.onBrandTertiary, fontWeight: '700' },
  card: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  cardDate: { color: colors.onSurface, fontWeight: '700', fontSize: 15 },
  cardTime: { color: colors.muted, fontSize: 12, marginTop: 2 },
  mileagePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.brandTertiary,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  mileageText: { color: colors.brandSecondary, fontSize: 12, fontWeight: '700' },
  cardGrid: {
    marginTop: spacing.md,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  cell: {
    width: '31%',
    backgroundColor: colors.surfaceTertiary,
    padding: spacing.sm,
    borderRadius: radius.sm,
  },
  cellLabel: { color: colors.muted, fontSize: 10, letterSpacing: 0.5 },
  cellVal: { color: colors.onSurface, fontSize: 13, fontWeight: '600', marginTop: 2 },
  notes: { color: colors.onSurfaceTertiary, fontSize: 12, marginTop: spacing.sm, fontStyle: 'italic' },
  actionRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  actionBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.brandTertiary,
    borderRadius: radius.pill,
    paddingVertical: 8,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  actionText: { color: colors.brandSecondary, fontSize: 13, fontWeight: '600' },
  empty: { alignItems: 'center', padding: spacing.xxxl },
  emptyTitle: { color: colors.onSurface, fontWeight: '700', fontSize: 16, marginTop: spacing.md },
  emptyText: { color: colors.muted, fontSize: 13, marginTop: 4, textAlign: 'center' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  modalCard: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    padding: spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  modalTitle: { color: colors.onSurface, fontSize: 18, fontWeight: '700', marginTop: spacing.md },
  modalSub: { color: colors.muted, marginTop: 6 },
  modalRow: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.lg, width: '100%' },
  modalBtn: { flex: 1, paddingVertical: 12, borderRadius: radius.pill, alignItems: 'center' },
  modalCancel: { backgroundColor: colors.surfaceTertiary },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: 80,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.brandSecondary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
  },
});
