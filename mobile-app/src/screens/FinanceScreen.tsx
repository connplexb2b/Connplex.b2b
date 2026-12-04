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
import Svg, { Rect, Text as SvgText } from 'react-native-svg';
import { RefreshCw, Calendar } from 'lucide-react-native';
import { ThemePalette } from '../theme/tokens';
import { AuthUser, fetchRevenueData, RevenueResponse } from '../services/api';
import { Card, GradientBanner, Tag, SectionHeader } from '../components/UI';
import { inr, inrShort, num, todayIso, daysAgoIso, firstOfMonthIso } from '../utils/format';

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
      // keep previous data on transient error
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
  const chartDays = daily.slice(-7);
  const maxDayRev = Math.max(1, ...chartDays.map((d) => d.TotalDailyRevenue || 0));

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <GradientBanner accent={accent} theme={theme}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Tag theme={theme} label={resp?.isLive ? 'Live Vista POS' : 'Synced Ledger'} tone="good" />
            <Text style={[styles.heroAmount, { color: theme.ink }]}>
              {inr(s?.TotalGrossRevenue || 0)}
            </Text>
            <Text style={{ color: theme.ink2, fontSize: 12.5 }}>
              {resp?.data?.Cinema?.CinemaName || user.cinemaName} · {fromDate} to {toDate}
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
                    backgroundColor: active ? theme.gold : theme.card2,
                    borderColor: active ? theme.gold : theme.line2,
                  },
                ]}
              >
                <Text style={{ color: active ? theme.ongold : theme.ink2, fontSize: 12, fontWeight: '700' }}>
                  {p}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Custom Date Range */}
        <View style={styles.dateRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.dateLabel, { color: theme.mute }]}>FROM DATE</Text>
            <View style={[styles.dateInputWrap, { backgroundColor: theme.bg2, borderColor: theme.line2 }]}>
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
            <Text style={[styles.dateLabel, { color: theme.mute }]}>TO DATE</Text>
            <View style={[styles.dateInputWrap, { backgroundColor: theme.bg2, borderColor: theme.line2 }]}>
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
      </GradientBanner>

      {/* 4-Card Summary */}
      <View style={styles.sumGrid}>
        <Card theme={theme} style={styles.sumCard}>
          <Text style={{ color: theme.mute, fontSize: 10.5, fontWeight: '700' }}>BOX OFFICE</Text>
          <Text style={{ color: theme.info, fontSize: 20, fontWeight: '700', marginTop: 4 }}>
            {inr(s?.TotalTicketRevenue || 0)}
          </Text>
          <Text style={{ color: theme.ink2, fontSize: 11.5, marginTop: 3 }}>
            {num(s?.TotalTicketsSold || 0)} admits · ATP ₹{Math.round(s?.OverallATP || 0)}
          </Text>
        </Card>

        <Card theme={theme} style={styles.sumCard}>
          <Text style={{ color: theme.mute, fontSize: 10.5, fontWeight: '700' }}>F&amp;B CONCESSIONS</Text>
          <Text style={{ color: accent, fontSize: 20, fontWeight: '700', marginTop: 4 }}>
            {inr(s?.TotalFnBRevenue || 0)}
          </Text>
          <Text style={{ color: theme.ink2, fontSize: 11.5, marginTop: 3 }}>
            {num(s?.TotalFnBItemsSold || 0)} items · SPH ₹{Math.round(s?.OverallSPH || 0)}
          </Text>
        </Card>

        <Card theme={theme} style={styles.sumCard}>
          <Text style={{ color: theme.mute, fontSize: 10.5, fontWeight: '700' }}>3D GLASSES</Text>
          <Text style={{ color: theme.good, fontSize: 20, fontWeight: '700', marginTop: 4 }}>
            {inr(s?.Total3DGlassRevenue || 0)}
          </Text>
          <Text style={{ color: theme.ink2, fontSize: 11.5, marginTop: 3 }}>Included in gross</Text>
        </Card>

        <Card theme={theme} style={styles.sumCard}>
          <Text style={{ color: theme.mute, fontSize: 10.5, fontWeight: '700' }}>OCCUPANCY &amp; RATIO</Text>
          <Text style={{ color: theme.warn, fontSize: 20, fontWeight: '700', marginTop: 4 }}>
            {s?.OverallOccupancyPercent ?? 0}%
          </Text>
          <Text style={{ color: theme.ink2, fontSize: 11.5, marginTop: 3 }}>
            F&amp;B Ratio: {(s?.FnBToBoxOfficeRatioPercent || 0).toFixed(1)}%
          </Text>
        </Card>
      </View>

      {/* Daily Revenue Bar Chart */}
      {chartDays.length > 0 && (
        <Card theme={theme}>
          <Text style={[styles.secTitle, { color: theme.ink }]}>Daily Revenue Trend</Text>
          <Svg width="100%" height={130} viewBox="0 0 320 130">
            {chartDays.map((d, i) => {
              const barW = Math.min(28, 240 / chartDays.length);
              const gap = (300 - barW * chartDays.length) / (chartDays.length + 1);
              const x = 10 + gap * (i + 1) + barW * i;
              const barH = Math.max(8, ((d.TotalDailyRevenue || 0) / maxDayRev) * 82);
              const y = 98 - barH;
              return (
                <React.Fragment key={d.Date}>
                  <Rect x={x} y={y} width={barW} height={barH} rx={6} fill={accent} opacity={0.9} />
                  <SvgText
                    x={x + barW / 2}
                    y={y - 5}
                    fontSize={9}
                    fill={theme.ink2}
                    textAnchor="middle"
                  >
                    {inrShort(d.TotalDailyRevenue)}
                  </SvgText>
                  <SvgText
                    x={x + barW / 2}
                    y={116}
                    fontSize={9.5}
                    fill={theme.mute}
                    textAnchor="middle"
                  >
                    {d.Date.slice(5)}
                  </SvgText>
                </React.Fragment>
              );
            })}
          </Svg>
        </Card>
      )}

      {/* Day-Wise Ledger */}
      <SectionHeader theme={theme} title={`Daily Ledger (${daily.length} days)`} />
      {daily.length === 0 ? (
        <Card theme={theme}>
          <Text style={{ color: theme.mute, fontSize: 13 }}>
            No revenue records found for {fromDate} to {toDate}.
          </Text>
        </Card>
      ) : (
        daily
          .slice()
          .reverse()
          .map((d) => (
            <Card key={d.Date} theme={theme} style={styles.dayCard}>
              <View style={styles.dayTop}>
                <View>
                  <Text style={{ color: theme.ink, fontWeight: '700', fontSize: 15 }}>
                    {d.Date} {d.Day ? `· ${d.Day}` : ''}
                  </Text>
                  <Text style={{ color: theme.mute, fontSize: 12, marginTop: 2 }}>
                    {num(d.TicketsSold)} tickets · {d.OccupancyPercent ?? 0}% occ · ATP ₹{Math.round(d.DailyATP)}
                  </Text>
                </View>
                <Text style={{ color: accent, fontWeight: '800', fontSize: 16 }}>
                  {inr(d.TotalDailyRevenue)}
                </Text>
              </View>
              <View style={[styles.daySplit, { borderTopColor: theme.line }]}>
                <Text style={{ color: theme.ink2, fontSize: 12 }}>
                  Box: <Text style={{ color: theme.ink, fontWeight: '600' }}>{inr(d.TicketRevenue)}</Text>
                </Text>
                <Text style={{ color: theme.ink2, fontSize: 12 }}>
                  F&amp;B: <Text style={{ color: theme.good, fontWeight: '600' }}>{inr(d.FnBRevenue)}</Text>
                </Text>
                <Text style={{ color: theme.ink2, fontSize: 12 }}>
                  SPH: <Text style={{ color: theme.ink, fontWeight: '600' }}>₹{Math.round(d.DailySPH)}</Text>
                </Text>
              </View>
            </Card>
          ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 100, gap: 12 },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  heroAmount: { fontSize: 32, fontWeight: '700', letterSpacing: -0.8, marginTop: 8, marginBottom: 2 },
  refreshBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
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
  dateLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.8, marginBottom: 5 },
  dateInputWrap: {
    height: 42,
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
  secTitle: { fontSize: 15.5, fontWeight: '700', marginBottom: 8 },
  dayCard: { padding: 14, gap: 10 },
  dayTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  daySplit: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
  },
});
