import { useCallback, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Dimensions } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BarChart, LineChart } from 'react-native-gifted-charts';
import { radius, spacing } from '@/src/theme';
import { useAppTheme } from '@/src/theme-context';
import { computeDerived, getEntries, getSettings } from '@/src/storage';
import { ComputedEntry, Settings } from '@/src/types';
import { fmtMoney, fmtNum, monthKey, monthLabel } from '@/src/format';

export default function StatsScreen() {
  const { colors } = useAppTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [entries, setEntries] = useState<ComputedEntry[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);

  const load = useCallback(async () => {
    const [raw, s] = await Promise.all([getEntries(), getSettings()]);
    setEntries(computeDerived(raw));
    setSettings(s);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const currency = settings?.currency ?? '₹';

  const stats = useMemo(() => {
    const mileages = entries.map((e) => e.mileage).filter((m): m is number => m !== null && m > 0);
    const totalCost = entries.reduce((a, e) => a + e.amountPaid, 0);
    const totalLiters = entries.reduce((a, e) => a + e.liters, 0);
    const totalDistance =
      entries.length >= 2 ? entries[entries.length - 1].odometer - entries[0].odometer : 0;
    const months = new Set(entries.map((e) => monthKey(e.date))).size || 1;
    return {
      avg: mileages.length ? mileages.reduce((a, b) => a + b, 0) / mileages.length : null,
      max: mileages.length ? Math.max(...mileages) : null,
      min: mileages.length ? Math.min(...mileages) : null,
      totalCost,
      totalLiters,
      totalDistance,
      monthlyExpense: totalCost / months,
      refills: entries.length,
      costPerKm: totalDistance > 0 ? totalCost / totalDistance : null,
    };
  }, [entries]);

  // Mileage trend – line chart (last 12)
  const trendData = useMemo(() => {
    const withMileage = entries.filter((e) => e.mileage !== null) as (ComputedEntry & { mileage: number })[];
    return withMileage.slice(-12).map((e, i) => ({
      value: Math.round(e.mileage * 10) / 10,
      label: e.date.slice(5),
      dataPointText: `${Math.round(e.mileage)}`,
    }));
  }, [entries]);

  // Bar chart: expense by month (last 6)
  const monthlyData = useMemo(() => {
    const map = new Map<string, { cost: number; distance: number }>();
    const sorted = [...entries].sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`));
    let prevOdo: number | null = null;
    for (const e of sorted) {
      const key = monthKey(e.date);
      const cur = map.get(key) || { cost: 0, distance: 0 };
      cur.cost += e.amountPaid;
      if (prevOdo !== null) cur.distance += e.odometer - prevOdo;
      map.set(key, cur);
      prevOdo = e.odometer;
    }
    const keys = Array.from(map.keys()).sort().slice(-6);
    return keys.map((k) => ({
      key: k,
      label: monthLabel(k),
      cost: map.get(k)!.cost,
      distance: map.get(k)!.distance,
    }));
  }, [entries]);

  const width = Dimensions.get('window').width - spacing.lg * 4;

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>Statistics</Text>

        {entries.length === 0 ? (
          <View style={styles.empty}>
            <MaterialCommunityIcons name="chart-line-variant" size={48} color={colors.brandPrimary} />
            <Text style={styles.emptyTitle}>No data yet</Text>
            <Text style={styles.emptyText}>Add entries to view your analytics.</Text>
          </View>
        ) : (
          <>
            {/* Key metrics */}
            <View style={styles.grid}>
              <Stat icon="gauge" label="Average Mileage" value={stats.avg ? `${fmtNum(stats.avg, 1)} KM/L` : '—'} highlight testID="stat-avg" styles={styles} colors={colors} />
              <Stat icon="arrow-up-bold" label="Highest" value={stats.max ? `${fmtNum(stats.max, 1)} KM/L` : '—'} testID="stat-max" styles={styles} colors={colors} />
              <Stat icon="arrow-down-bold" label="Lowest" value={stats.min ? `${fmtNum(stats.min, 1)} KM/L` : '—'} testID="stat-min" styles={styles} colors={colors} />
              <Stat icon="counter" label="Refills" value={String(stats.refills)} testID="stat-refills" styles={styles} colors={colors} />
              <Stat icon="road-variant" label="Total Distance" value={`${fmtNum(stats.totalDistance)} KM`} testID="stat-distance" styles={styles} colors={colors} />
              <Stat icon="fuel" label="Total Liters" value={`${fmtNum(stats.totalLiters, 2)} L`} testID="stat-liters" styles={styles} colors={colors} />
              <Stat icon="cash-multiple" label="Total Cost" value={fmtMoney(stats.totalCost, currency)} testID="stat-cost" styles={styles} colors={colors} />
              <Stat icon="calendar-month" label="Avg Monthly" value={fmtMoney(stats.monthlyExpense, currency)} testID="stat-monthly" styles={styles} colors={colors} />
              <Stat icon="road" label="Cost / KM" value={stats.costPerKm ? fmtMoney(stats.costPerKm, currency) : '—'} testID="stat-per-km" styles={styles} colors={colors} />
            </View>

            {/* Mileage trend */}
            {trendData.length >= 2 && (
              <View style={styles.chartCard} testID="chart-mileage-trend">
                <Text style={styles.chartTitle}>Mileage Trend</Text>
                <Text style={styles.chartSub}>Last {trendData.length} refills</Text>
                <View style={{ marginTop: spacing.md }}>
                  <LineChart
                    data={trendData}
                    thickness={3}
                    color={colors.brandSecondary}
                    dataPointsColor={colors.brandSecondary}
                    yAxisColor={colors.border}
                    xAxisColor={colors.border}
                    yAxisTextStyle={{ color: colors.muted, fontSize: 10 }}
                    xAxisLabelTextStyle={{ color: colors.muted, fontSize: 9 }}
                    rulesColor={colors.border}
                    initialSpacing={12}
                    spacing={Math.max(30, width / Math.max(trendData.length, 1))}
                    curved
                    hideDataPoints={false}
                    areaChart
                    startFillColor={colors.brandSecondary}
                    endFillColor={colors.surfaceSecondary}
                    startOpacity={0.4}
                    endOpacity={0.05}
                    noOfSections={4}
                  />
                </View>
              </View>
            )}

            {/* Monthly expense bar chart */}
            {monthlyData.length >= 1 && (
              <View style={styles.chartCard} testID="chart-monthly-expense">
                <Text style={styles.chartTitle}>Monthly Expense</Text>
                <Text style={styles.chartSub}>Last {monthlyData.length} months</Text>
                <View style={{ marginTop: spacing.md }}>
                  <BarChart
                    data={monthlyData.map((m) => ({
                      value: Math.round(m.cost),
                      label: m.label,
                      frontColor: colors.brandPrimary,
                      topLabelComponent: () => (
                        <Text style={{ color: colors.brandSecondary, fontSize: 9, marginBottom: 2 }}>
                          {Math.round(m.cost)}
                        </Text>
                      ),
                    }))}
                    barBorderRadius={6}
                    yAxisColor={colors.border}
                    xAxisColor={colors.border}
                    yAxisTextStyle={{ color: colors.muted, fontSize: 10 }}
                    xAxisLabelTextStyle={{ color: colors.muted, fontSize: 9 }}
                    rulesColor={colors.border}
                    noOfSections={4}
                    barWidth={26}
                    spacing={Math.max(18, width / Math.max(monthlyData.length + 1, 1))}
                  />
                </View>
              </View>
            )}

            {/* Distance by month bar chart */}
            {monthlyData.length >= 1 && (
              <View style={styles.chartCard} testID="chart-monthly-distance">
                <Text style={styles.chartTitle}>Distance by Month</Text>
                <Text style={styles.chartSub}>KM travelled</Text>
                <View style={{ marginTop: spacing.md }}>
                  <BarChart
                    data={monthlyData.map((m) => ({
                      value: Math.max(0, Math.round(m.distance)),
                      label: m.label,
                      frontColor: colors.brandSecondary,
                    }))}
                    barBorderRadius={6}
                    yAxisColor={colors.border}
                    xAxisColor={colors.border}
                    yAxisTextStyle={{ color: colors.muted, fontSize: 10 }}
                    xAxisLabelTextStyle={{ color: colors.muted, fontSize: 9 }}
                    rulesColor={colors.border}
                    noOfSections={4}
                    barWidth={26}
                    spacing={Math.max(18, width / Math.max(monthlyData.length + 1, 1))}
                  />
                </View>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({
  icon,
  label,
  value,
  highlight,
  testID,
  styles,
  colors,
}: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  label: string;
  value: string;
  highlight?: boolean;
  testID?: string;
  styles: any;
  colors: any;
}) {
  return (
    <View style={[styles.statCard, highlight && { backgroundColor: colors.brandTertiary }]} testID={testID}>
      <MaterialCommunityIcons
        name={icon}
        size={20}
        color={highlight ? colors.brandSecondary : colors.brandPrimary}
      />
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, highlight && { color: colors.brandSecondary }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const makeStyles = (colors: any) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  scroll: { padding: spacing.lg, paddingBottom: 100 },
  title: { color: colors.onSurface, fontSize: 22, fontWeight: '700', marginBottom: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  statCard: {
    width: '31%',
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    minHeight: 92,
  },
  statLabel: { color: colors.muted, fontSize: 10, marginTop: spacing.sm, letterSpacing: 0.5 },
  statValue: { color: colors.onSurface, fontSize: 14, fontWeight: '700', marginTop: 4 },
  chartCard: {
    marginTop: spacing.lg,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chartTitle: { color: colors.onSurface, fontSize: 16, fontWeight: '700' },
  chartSub: { color: colors.muted, fontSize: 12, marginTop: 2 },
  empty: { alignItems: 'center', padding: spacing.xxxl },
  emptyTitle: { color: colors.onSurface, fontWeight: '700', fontSize: 16, marginTop: spacing.md },
  emptyText: { color: colors.muted, fontSize: 13, marginTop: 4, textAlign: 'center' },
});
