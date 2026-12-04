import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { RefreshCw, Calendar } from 'lucide-react-native';
import { ThemePalette } from '../theme/tokens';
import { AuthUser, fetchRevenueData, RevenueResponse } from '../services/api';
import { Card, Tag } from '../components/UI';
import { inr, num, todayIso, daysAgoIso, firstOfMonthIso } from '../utils/format';

type Preset = 'Today' | 'Yesterday' | 'Last 7 Days' | 'Month-to-Date' | 'Custom';

export function FinanceScreen({
  theme,
  user,
}: {
  theme: ThemePalette;
  user: AuthUser;
}) {
  const accent = theme.pageAccent.fin;
  const [preset, setPreset] = useState<Preset>('Month-to-Date');
  const [fromDate, setFromDate] = useState(firstOfMonthIso());
  const [toDate, setToDate] = useState(todayIso());
  const [loading, setLoading] = useState(false);
  const [resp, setResp] = useState<RevenueResponse | null>(null);

  const cinemaParam = user.franchiseCode || user.cinemaId || 'Ahilyanagar';

  const loadRevenue = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchRevenueData(cinemaParam, fromDate, toDate);
      setResp(data);
    } catch {
      // keep previous state on transient network error
    } finally {
      setLoading(false);
    }
  }, [cinemaParam, fromDate, toDate]);

  useEffect(() => {
    loadRevenue();
  }, [loadRevenue]);

  const applyPreset = (p: Preset) => {
    setPreset(p);
    if (p === 'Today') {
      const t = todayIso();
      setFromDate(t);
      setToDate(t);
    } else if (p === 'Yesterday') {
      const y = daysAgoIso(1);
      setFromDate(y);
      setToDate(y);
    } else if (p === 'Last 7 Days') {
      setFromDate(daysAgoIso(6));
      setToDate(todayIso());
    } else if (p === 'Month-to-Date') {
      setFromDate(firstOfMonthIso());
      setToDate(todayIso());
    }
  };

  const s = resp?.data?.Summary;
  const daily = resp?.data?.DailyBreakdown || [];

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Card theme={theme}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Tag theme={theme} label={resp?.isLive ? 'Live Vista POS' : 'Synced Ledger'} tone="good" />
            <Text style={[styles.title, { color: theme.ink }]}>
              {resp?.data?.Cinema?.CinemaName || user.cinemaName}
            </Text>
            <Text style={{ color: theme.mute, fontSize: 12 }}>
              Period: {fromDate} to {toDate}
            </Text>
          </View>
          <TouchableOpacity
            onPress={loadRevenue}
            style={[styles.refreshBtn, { backgroundColor: accent }]}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <RefreshCw size={16} color="#fff" />
            )}
          </TouchableOpacity>
        </View>

        {/* Date Presets */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.presets}>
          {(['Today', 'Yesterday', 'Last 7 Days', 'Month-to-Date'] as Preset[]).map((p) => {
            const active = preset === p;
            return (
              <TouchableOpacity
                key={p}
                onPress={() => applyPreset(p)}
                style={[
                  styles.presetChip,
                  {
                    backgroundColor: active ? accent : theme.card2,
                    borderColor: active ? accent : theme.line2,
                  },
                ]}
              >
                <Text style={{ color: active ? '#fff' : theme.ink2, fontSize: 12.5, fontWeight: '600' }}>
                  {p}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Custom YYYY-MM-DD Date Inputs */}
        <View style={styles.dateRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.dateLabel, { color: theme.mute }]}>FROM (YYYY-MM-DD)</Text>
            <View style={[styles.dateInputWrap, { backgroundColor: theme.card2, borderColor: theme.line2 }]}>
              <Calendar size={14} color={theme.mute} />
              <TextInput
                style={[styles.dateInput, { color: theme.ink }]}
                value={fromDate}
                onChangeText={(v) => {
                  setPreset('Custom');
                  setFromDate(v);
                }}
                placeholder="2026-12-01"
                placeholderTextColor={theme.mute}
              />
            </View>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.dateLabel, { color: theme.mute }]}>TO (YYYY-MM-DD)</Text>
            <View style={[styles.dateInputWrap, { backgroundColor: theme.card2, borderColor: theme.line2 }]}>
              <Calendar size={14} color={theme.mute} />
              <TextInput
                style={[styles.dateInput, { color: theme.ink }]}
                value={toDate}
                onChangeText={(v) => {
                  setPreset('Custom');
                  setToDate(v);
                }}
                placeholder="2026-12-04"
                placeholderTextColor={theme.mute}
              />
            </View>
          </View>
        </View>
      </Card>

      {/* Summary Cards */}
      <View style={styles.sumGrid}>
        <Card theme={theme} style={styles.sumCard}>
          <Text style={{ color: theme.mute, fontSize: 11, fontWeight: '700' }}>TOTAL GROSS</Text>
          <Text style={{ color: theme.ink, fontSize: 21, fontWeight: '700', marginTop: 4 }}>
            {inr(s?.TotalGrossRevenue || 0)}
          </Text>
          <Text style={{ color: accent, fontSize: 11.5, marginTop: 3 }}>
            3D Glass: {inr(s?.Total3DGlassRevenue || 0)}
          </Text>
        </Card>

        <Card theme={theme} style={styles.sumCard}>
          <Text style={{ color: theme.mute, fontSize: 11, fontWeight: '700' }}>BOX OFFICE</Text>
          <Text style={{ color: theme.info, fontSize: 21, fontWeight: '700', marginTop: 4 }}>
            {inr(s?.TotalTicketRevenue || 0)}
          </Text>
          <Text style={{ color: theme.ink2, fontSize: 11.5, marginTop: 3 }}>
            {num(s?.TotalTicketsSold || 0)} tickets · ATP ₹{Math.round(s?.OverallATP || 0)}
          </Text>
        </Card>

        <Card theme={theme} style={styles.sumCard}>
          <Text style={{ color: theme.mute, fontSize: 11, fontWeight: '700' }}>F&B CONCESSIONS</Text>
          <Text style={{ color: theme.good, fontSize: 21, fontWeight: '700', marginTop: 4 }}>
            {inr(s?.TotalFnBRevenue || 0)}
          </Text>
          <Text style={{ color: theme.ink2, fontSize: 11.5, marginTop: 3 }}>
            {num(s?.TotalFnBItemsSold || 0)} items · SPH ₹{Math.round(s?.OverallSPH || 0)}
          </Text>
        </Card>

        <Card theme={theme} style={styles.sumCard}>
          <Text style={{ color: theme.mute, fontSize: 11, fontWeight: '700' }}>F&B / BOX RATIO</Text>
          <Text style={{ color: theme.warn, fontSize: 21, fontWeight: '700', marginTop: 4 }}>
            {(s?.FnBToBoxOfficeRatioPercent || 0).toFixed(1)}%
          </Text>
          <Text style={{ color: theme.ink2, fontSize: 11.5, marginTop: 3 }}>
            Avg Occ: {s?.OverallOccupancyPercent ?? 0}%
          </Text>
        </Card>
      </View>

      {/* Day-by-Day Ledger */}
      <Card theme={theme}>
        <Text style={[styles.secTitle, { color: theme.ink }]}>Day-Wise Breakdown</Text>
        {daily.length === 0 ? (
          <Text style={{ color: theme.mute, fontSize: 13 }}>
            No revenue records found for {fromDate} to {toDate}.
          </Text>
        ) : (
          daily
            .slice()
            .reverse()
            .map((d, idx) => (
              <View
                key={d.Date}
                style={[
                  styles.dayRow,
                  idx < daily.length - 1 && { borderBottomWidth: 1, borderBottomColor: theme.line },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ color: theme.ink, fontWeight: '700', fontSize: 14 }}>
                    {d.Date} {d.Day ? `(${d.Day})` : ''}
                  </Text>
                  <Text style={{ color: theme.mute, fontSize: 12, marginTop: 2 }}>
                    {num(d.TicketsSold)} tickets · Occ {d.OccupancyPercent ?? 0}% · ATP ₹{Math.round(d.DailyATP)}
                  </Text>
                  <Text style={{ color: theme.ink2, fontSize: 12, marginTop: 2 }}>
                    Box: {inr(d.TicketRevenue)} · F&amp;B: {inr(d.FnBRevenue)}
                  </Text>
                </View>
                <Text style={{ color: accent, fontWeight: '700', fontSize: 15 }}>
                  {inr(d.TotalDailyRevenue)}
                </Text>
              </View>
            ))
        )}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 110, gap: 12 },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  title: { fontSize: 20, fontWeight: '700', marginTop: 8, marginBottom: 2 },
  refreshBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presets: { gap: 8, marginTop: 14, marginBottom: 12 },
  presetChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  dateRow: { flexDirection: 'row', gap: 10 },
  dateLabel: { fontSize: 10, fontWeight: '700', marginBottom: 4 },
  dateInputWrap: {
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    gap: 6,
  },
  dateInput: { flex: 1, fontSize: 13 },
  sumGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  sumCard: { width: '48.5%', padding: 14 },
  secTitle: { fontSize: 16, fontWeight: '600', marginBottom: 10 },
  dayRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
});
