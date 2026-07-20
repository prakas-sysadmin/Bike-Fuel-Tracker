import { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Platform,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import * as XLSX from 'xlsx';
import { radius, spacing } from '@/src/theme';
import { useAppTheme } from '@/src/theme-context';
import { computeDerived, getEntries, getSettings } from '@/src/storage';
import { ComputedEntry, Settings } from '@/src/types';
import { fmtDate, fmtMoney, fmtNum } from '@/src/format';

type Range = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom';

export default function ReportsScreen() {
  const { colors } = useAppTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [entries, setEntries] = useState<ComputedEntry[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [range, setRange] = useState<Range>('monthly');
  const [from, setFrom] = useState<Date>(monthStart());
  const [to, setTo] = useState<Date>(new Date());
  const [showFrom, setShowFrom] = useState(false);
  const [showTo, setShowTo] = useState(false);
  const [status, setStatus] = useState<string>('');

  const load = useCallback(async () => {
    const [raw, s] = await Promise.all([getEntries(), getSettings()]);
    setEntries(computeDerived(raw));
    setSettings(s);
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const currency = settings?.currency ?? '₹';

  function applyRange(r: Range) {
    setRange(r);
    const now = new Date();
    if (r === 'daily') setFrom(startOfDay(now));
    else if (r === 'weekly') {
      const d = new Date(now); d.setDate(d.getDate() - 6); setFrom(startOfDay(d));
    } else if (r === 'monthly') setFrom(monthStart());
    else if (r === 'yearly') setFrom(new Date(now.getFullYear(), 0, 1));
    if (r !== 'custom') setTo(new Date());
  }

  const filtered = useMemo(() => {
    const fs = from.toISOString().slice(0, 10);
    const ts = to.toISOString().slice(0, 10);
    return entries.filter((e) => e.date >= fs && e.date <= ts);
  }, [entries, from, to]);

  const summary = useMemo(() => {
    const totalCost = filtered.reduce((a, e) => a + e.amountPaid, 0);
    const totalLiters = filtered.reduce((a, e) => a + e.liters, 0);
    const totalDistance =
      filtered.length >= 2 ? filtered[filtered.length - 1].odometer - filtered[0].odometer : 0;
    const m = filtered.map((e) => e.mileage).filter((x): x is number => x !== null && x > 0);
    const avgMileage = m.length ? m.reduce((a, b) => a + b, 0) / m.length : null;
    return { totalCost, totalLiters, totalDistance, avgMileage, count: filtered.length };
  }, [filtered]);

  async function exportCSV() {
    setStatus('Generating CSV…');
    const header = 'Date,Time,Odometer,Liters,Price/L,Amount,Distance,Mileage,Pump,Location,Notes';
    const rows = filtered.map((e) =>
      [
        e.date, e.time, e.odometer, e.liters, e.pricePerLiter, e.amountPaid,
        e.distanceTravelled ?? '',
        e.mileage !== null ? e.mileage.toFixed(2) : '',
        (e.petrolPump || '').replace(/,/g, ' '),
        (e.location || '').replace(/,/g, ' '),
        (e.notes || '').replace(/,/g, ' '),
      ].join(',')
    );
    const csv = [header, ...rows].join('\n');
    const path = `${FileSystem.cacheDirectory}fuel-report-${Date.now()}.csv`;
    await FileSystem.writeAsStringAsync(path, csv);
    await share(path, 'text/csv');
  }

  async function exportExcel() {
    setStatus('Generating Excel…');
    const rows = filtered.map((e) => ({
      Date: e.date,
      Time: e.time,
      Odometer: e.odometer,
      Liters: e.liters,
      'Price/L': e.pricePerLiter,
      Amount: e.amountPaid,
      Distance: e.distanceTravelled ?? '',
      'Mileage KM/L': e.mileage !== null ? Math.round(e.mileage * 100) / 100 : '',
      Pump: e.petrolPump || '',
      Location: e.location || '',
      Notes: e.notes || '',
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Fuel Log');
    const b64 = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });
    const path = `${FileSystem.cacheDirectory}fuel-report-${Date.now()}.xlsx`;
    await FileSystem.writeAsStringAsync(path, b64, { encoding: FileSystem.EncodingType.Base64 });
    await share(path, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  }

  async function exportPDF() {
    setStatus('Generating PDF…');
    const rowsHtml = filtered.map((e) => `
      <tr>
        <td>${e.date} ${e.time}</td>
        <td>${e.odometer}</td>
        <td>${e.liters.toFixed(2)}</td>
        <td>${currency}${e.pricePerLiter.toFixed(2)}</td>
        <td>${currency}${e.amountPaid.toFixed(2)}</td>
        <td>${e.distanceTravelled ?? '—'}</td>
        <td>${e.mileage !== null ? e.mileage.toFixed(2) : '—'}</td>
        <td>${(e.petrolPump || '').replace(/</g, '')}</td>
      </tr>`).join('');
    const html = `
      <html><head><meta charset="utf-8" />
      <style>
        body { font-family: -apple-system, Roboto, sans-serif; padding: 24px; color: #111; }
        h1 { color: #005F73; margin-bottom: 4px; }
        .sub { color: #666; font-size: 12px; margin-bottom: 16px; }
        .summary { display: flex; gap: 12px; flex-wrap: wrap; margin-bottom: 20px; }
        .kpi { background: #F2F7F8; border-radius: 8px; padding: 10px 14px; }
        .kpi small { color: #666; display:block; text-transform:uppercase; letter-spacing: .5px; font-size: 10px; }
        .kpi b { color: #005F73; font-size: 16px; }
        table { border-collapse: collapse; width: 100%; font-size: 11px; }
        th, td { border: 1px solid #ddd; padding: 6px 8px; text-align: left; }
        th { background: #005F73; color: #fff; }
        tr:nth-child(even) td { background: #fafafa; }
      </style></head>
      <body>
        <h1>Bike Fuel Tracker Report</h1>
        <div class="sub">Range: ${fmtDate(from.toISOString())} — ${fmtDate(to.toISOString())} · ${summary.count} refills</div>
        <div class="summary">
          <div class="kpi"><small>Total Cost</small><b>${currency}${summary.totalCost.toFixed(2)}</b></div>
          <div class="kpi"><small>Total Liters</small><b>${summary.totalLiters.toFixed(2)} L</b></div>
          <div class="kpi"><small>Total Distance</small><b>${summary.totalDistance} KM</b></div>
          <div class="kpi"><small>Avg Mileage</small><b>${summary.avgMileage ? summary.avgMileage.toFixed(2) + ' KM/L' : '—'}</b></div>
        </div>
        <table>
          <thead><tr>
            <th>Date & Time</th><th>Odometer</th><th>Liters</th><th>Price/L</th><th>Amount</th><th>Distance</th><th>KM/L</th><th>Pump</th>
          </tr></thead>
          <tbody>${rowsHtml || '<tr><td colspan="8" style="text-align:center;padding:16px;">No entries in range</td></tr>'}</tbody>
        </table>
      </body></html>`;
    const { uri } = await Print.printToFileAsync({ html });
    await share(uri, 'application/pdf');
  }

  async function share(uri: string, mime: string) {
    try {
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: mime, dialogTitle: 'Share Fuel Report' });
        setStatus('Shared successfully');
      } else {
        setStatus(`File saved: ${uri}`);
      }
    } catch (e: any) {
      setStatus(`Export failed: ${e?.message || e}`);
    }
    setTimeout(() => setStatus(''), 3000);
  }

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>Reports</Text>
        <Text style={styles.sub}>Export your fuel log</Text>

        {/* Range chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
          style={{ maxHeight: 56, marginBottom: spacing.md }}
        >
          {(['daily', 'weekly', 'monthly', 'yearly', 'custom'] as Range[]).map((r) => {
            const active = range === r;
            return (
              <Pressable
                key={r}
                testID={`range-${r}`}
                onPress={() => applyRange(r)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {r.charAt(0).toUpperCase() + r.slice(1)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Date range */}
        <View style={styles.row2}>
          <Pressable testID="from-date-btn" style={styles.pickerBox} onPress={() => setShowFrom(true)}>
            <Text style={styles.labelSm}>FROM</Text>
            <Text style={styles.pickerVal}>{from.toLocaleDateString()}</Text>
          </Pressable>
          <Pressable testID="to-date-btn" style={styles.pickerBox} onPress={() => setShowTo(true)}>
            <Text style={styles.labelSm}>TO</Text>
            <Text style={styles.pickerVal}>{to.toLocaleDateString()}</Text>
          </Pressable>
        </View>
        {showFrom && (
          <DateTimePicker
            value={from}
            mode="date"
            display={Platform.OS === 'ios' ? 'inline' : 'default'}
            onChange={(_, d) => { setShowFrom(Platform.OS === 'ios'); if (d) { setFrom(d); setRange('custom'); } }}
          />
        )}
        {showTo && (
          <DateTimePicker
            value={to}
            mode="date"
            display={Platform.OS === 'ios' ? 'inline' : 'default'}
            onChange={(_, d) => { setShowTo(Platform.OS === 'ios'); if (d) { setTo(d); setRange('custom'); } }}
          />
        )}

        {/* Summary */}
        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>{summary.count} entries in range</Text>
          <View style={styles.summaryGrid}>
            <Summary label="Total Cost" value={fmtMoney(summary.totalCost, currency)} styles={styles} />
            <Summary label="Total Liters" value={`${fmtNum(summary.totalLiters, 2)} L`} styles={styles} />
            <Summary label="Distance" value={`${fmtNum(summary.totalDistance)} KM`} styles={styles} />
            <Summary
              label="Avg Mileage"
              value={summary.avgMileage ? `${fmtNum(summary.avgMileage, 1)} KM/L` : '—'}
              styles={styles}
            />
          </View>
        </View>

        {/* Export buttons */}
        <Text style={styles.exportLabel}>Export as</Text>
        <View style={styles.exportGrid}>
          <ExportBtn testID="export-pdf" icon="file-pdf-box" label="PDF" onPress={exportPDF} disabled={filtered.length === 0} color="#FF5252" styles={styles} colors={colors} />
          <ExportBtn testID="export-excel" icon="file-excel-box" label="Excel" onPress={exportExcel} disabled={filtered.length === 0} color="#00E676" styles={styles} colors={colors} />
          <ExportBtn testID="export-csv" icon="file-delimited" label="CSV" onPress={exportCSV} disabled={filtered.length === 0} color="#00839B" styles={styles} colors={colors} />
        </View>

        {!!status && (
          <View style={styles.statusBox} testID="report-status">
            <MaterialCommunityIcons name="information-outline" size={16} color={colors.brandSecondary} />
            <Text style={styles.statusText}>{status}</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Summary({ label, value, styles }: { label: string; value: string; styles: any }) {
  return (
    <View style={styles.summaryItem}>
      <Text style={styles.summaryItemLabel}>{label}</Text>
      <Text style={styles.summaryItemVal} numberOfLines={1}>{value}</Text>
    </View>
  );
}

function ExportBtn({ testID, icon, label, onPress, disabled, color, styles }: any) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      style={[styles.exportBtn, disabled && { opacity: 0.4 }]}
    >
      <MaterialCommunityIcons name={icon} size={30} color={color} />
      <Text style={styles.exportText}>{label}</Text>
    </Pressable>
  );
}

function monthStart() { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); }
function startOfDay(d: Date) { const c = new Date(d); c.setHours(0, 0, 0, 0); return c; }

const makeStyles = (colors: any) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  scroll: { padding: spacing.lg, paddingBottom: 100 },
  title: { color: colors.onSurface, fontSize: 22, fontWeight: '700' },
  sub: { color: colors.muted, marginTop: 2, marginBottom: spacing.md },
  chipRow: { gap: spacing.sm, alignItems: 'center', height: 56 },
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
  summaryCard: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
  },
  summaryTitle: { color: colors.brandSecondary, fontSize: 13, fontWeight: '700', letterSpacing: 0.5 },
  summaryGrid: {
    flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.md,
  },
  summaryItem: { width: '46%', backgroundColor: colors.surfaceTertiary, padding: spacing.md, borderRadius: radius.sm },
  summaryItemLabel: { color: colors.muted, fontSize: 11, letterSpacing: 0.5 },
  summaryItemVal: { color: colors.onSurface, fontSize: 15, fontWeight: '700', marginTop: 4 },
  exportLabel: { color: colors.muted, fontSize: 12, letterSpacing: 1, marginBottom: spacing.sm },
  exportGrid: { flexDirection: 'row', gap: spacing.md },
  exportBtn: {
    flex: 1,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    padding: spacing.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  exportText: { color: colors.onSurface, fontWeight: '700' },
  statusBox: {
    marginTop: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.brandTertiary,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  statusText: { color: colors.onSurface, fontSize: 13 },
});
