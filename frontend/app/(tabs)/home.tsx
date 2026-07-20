import { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ImageBackground,
  RefreshControl,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { radius, spacing, images } from '@/src/theme';
import { useAppTheme } from '@/src/theme-context';
import { computeDerived, getEntries, getSettings } from '@/src/storage';
import { ComputedEntry, Settings } from '@/src/types';
import { fmtMoney, fmtNum, fmtDate } from '@/src/format';

export default function HomeScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [entries, setEntries] = useState<ComputedEntry[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const [raw, s] = await Promise.all([getEntries(), getSettings()]);
    setEntries(computeDerived(raw));
    setSettings(s);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const currency = settings?.currency ?? '₹';
  const last = entries[entries.length - 1];
  const totalLiters = entries.reduce((a, e) => a + e.liters, 0);
  const totalCost = entries.reduce((a, e) => a + e.amountPaid, 0);
  const totalDistance =
    entries.length >= 2 ? entries[entries.length - 1].odometer - entries[0].odometer : 0;

  const mileages = entries.map((e) => e.mileage).filter((m): m is number => m !== null && m > 0);
  const avgMileage =
    mileages.length > 0 ? mileages.reduce((a, b) => a + b, 0) / mileages.length : null;

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brandSecondary} />
        }
        testID="home-scroll"
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.hello}>Ride Log</Text>
            <Text style={styles.appName}>Bike Fuel Tracker</Text>
          </View>
          <MaterialCommunityIcons name="motorbike" size={32} color={colors.brandSecondary} />
        </View>

        {/* Hero card */}
        <ImageBackground
          source={{ uri: images.heroMotorcycle }}
          style={styles.hero}
          imageStyle={{ borderRadius: radius.lg }}
        >
          <LinearGradient
            colors={['transparent', 'rgba(9,10,12,0.3)', 'rgba(9,10,12,0.95)']}
            style={styles.heroGradient}
          >
            <Text style={styles.heroLabel}>Estimated Mileage</Text>
            <Text style={styles.heroValue} testID="home-avg-mileage">
              {avgMileage !== null ? `${fmtNum(avgMileage, 1)} ` : '— '}
              <Text style={styles.heroUnit}>KM/L</Text>
            </Text>
            <View style={styles.heroSubRow}>
              <View style={styles.heroSubItem}>
                <MaterialCommunityIcons name="speedometer" size={16} color={colors.brandSecondary} />
                <Text style={styles.heroSubText} testID="home-total-distance">
                  {fmtNum(totalDistance)} KM total
                </Text>
              </View>
              <View style={styles.heroSubItem}>
                <MaterialCommunityIcons name="counter" size={16} color={colors.brandSecondary} />
                <Text style={styles.heroSubText}>{entries.length} refills</Text>
              </View>
            </View>
          </LinearGradient>
        </ImageBackground>

        {/* Metric grid */}
        <View style={styles.metricGrid}>
          <MetricCard
            icon="gas-station"
            label="Last Refill"
            value={last ? fmtMoney(last.amountPaid, currency) : '—'}
            sub={last ? fmtDate(last.date) : 'No entries yet'}
            testID="metric-last-refill"
            styles={styles}
            colors={colors}
          />
          <MetricCard
            icon="cash-multiple"
            label="Total Cost"
            value={fmtMoney(totalCost, currency)}
            sub={`${fmtNum(totalLiters, 2)} L purchased`}
            testID="metric-total-cost"
            styles={styles}
            colors={colors}
          />
          <MetricCard
            icon="counter"
            label="Odometer"
            value={last ? `${fmtNum(last.odometer)}` : '—'}
            sub="Current reading (KM)"
            testID="metric-odometer"
            styles={styles}
            colors={colors}
          />
          <MetricCard
            icon="fuel"
            label="Last Mileage"
            value={
              last && last.mileage !== null ? `${fmtNum(last.mileage, 1)} KM/L` : '—'
            }
            sub={
              last && last.distanceTravelled !== null
                ? `${fmtNum(last.distanceTravelled)} KM since prev.`
                : 'Needs 2+ refills'
            }
            testID="metric-last-mileage"
            styles={styles}
            colors={colors}
          />
        </View>

        {/* Quick actions */}
        <Pressable
          testID="home-add-fuel-btn"
          style={styles.primaryBtn}
          onPress={() => router.push('/add-fuel')}
        >
          <MaterialCommunityIcons name="plus-circle" size={22} color={colors.onBrandSecondary} />
          <Text style={styles.primaryBtnText}>Add Fuel Entry</Text>
        </Pressable>

        <Pressable
          testID="home-view-history-btn"
          style={styles.secondaryBtn}
          onPress={() => router.push('/(tabs)/history')}
        >
          <MaterialCommunityIcons name="history" size={20} color={colors.brandSecondary} />
          <Text style={styles.secondaryBtnText}>View Full History</Text>
        </Pressable>

        {entries.length === 0 && (
          <View style={styles.emptyCard}>
            <MaterialCommunityIcons name="gas-station-outline" size={48} color={colors.brandPrimary} />
            <Text style={styles.emptyTitle}>Start Tracking</Text>
            <Text style={styles.emptyText}>
              Log your first refill to unlock mileage insights and monthly stats.
            </Text>
          </View>
        )}
      </ScrollView>

      {/* FAB */}
      <Pressable
        testID="home-fab-add-fuel"
        style={styles.fab}
        onPress={() => router.push('/add-fuel')}
      >
        <MaterialCommunityIcons name="plus" size={28} color={colors.onBrandSecondary} />
      </Pressable>
    </SafeAreaView>
  );
}

function MetricCard({
  icon,
  label,
  value,
  sub,
  testID,
  styles,
  colors,
}: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  label: string;
  value: string;
  sub: string;
  testID: string;
  styles: any;
  colors: any;
}) {
  return (
    <View style={styles.metricCard} testID={testID}>
      <MaterialCommunityIcons name={icon} size={22} color={colors.brandPrimary} />
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue} numberOfLines={1}>
        {value}
      </Text>
      <Text style={styles.metricSub} numberOfLines={1}>
        {sub}
      </Text>
    </View>
  );
}

const makeStyles = (colors: any) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxxl + 40 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
  },
  hello: { color: colors.muted, fontSize: 13, letterSpacing: 1 },
  appName: { color: colors.onSurface, fontSize: 22, fontWeight: '700' },
  hero: {
    height: 200,
    borderRadius: radius.lg,
    overflow: 'hidden',
    marginTop: spacing.sm,
  },
  heroGradient: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: spacing.lg,
    borderRadius: radius.lg,
  },
  heroLabel: { color: colors.onSurfaceSecondary, fontSize: 12, letterSpacing: 1.2 },
  heroValue: { color: colors.onSurface, fontSize: 40, fontWeight: '800', marginTop: 2 },
  heroUnit: { fontSize: 16, fontWeight: '600', color: colors.brandSecondary },
  heroSubRow: { flexDirection: 'row', gap: spacing.lg, marginTop: spacing.sm },
  heroSubItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  heroSubText: { color: colors.onSurfaceSecondary, fontSize: 12 },
  metricGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: spacing.lg,
    gap: spacing.md,
  },
  metricCard: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    padding: spacing.md,
    width: '48%',
    borderWidth: 1,
    borderColor: colors.border,
    minHeight: 110,
  },
  metricLabel: {
    color: colors.muted,
    fontSize: 11,
    marginTop: spacing.sm,
    letterSpacing: 0.6,
  },
  metricValue: { color: colors.onSurface, fontSize: 18, fontWeight: '700', marginTop: 4 },
  metricSub: { color: colors.onSurfaceTertiary, fontSize: 11, marginTop: 2 },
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
  secondaryBtn: {
    marginTop: spacing.md,
    backgroundColor: 'transparent',
    borderRadius: radius.pill,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.brandTertiary,
  },
  secondaryBtnText: { color: colors.brandSecondary, fontSize: 14, fontWeight: '600' },
  emptyCard: {
    marginTop: spacing.xl,
    padding: spacing.xl,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyTitle: { color: colors.onSurface, fontWeight: '700', fontSize: 18, marginTop: spacing.md },
  emptyText: {
    color: colors.muted,
    fontSize: 13,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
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
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
});
