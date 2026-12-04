import React from 'react';
import { View, Text, ScrollView, StyleSheet, RefreshControl } from 'react-native';
import { ThemePalette } from '../theme/tokens';
import { RevenueResponse, MoviesOverviewResponse } from '../services/api';
import { Card, GradientBanner, ProgressBar, Tag, SectionHeader } from '../components/UI';
import { inr, inrShort, num } from '../utils/format';

export function AnalyticsScreen({
  theme,
  revenue,
  movies,
  refreshing,
  onRefresh,
}: {
  theme: ThemePalette;
  revenue: RevenueResponse | null;
  movies: MoviesOverviewResponse | null;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const accent = theme.pageAccent.ana;
  const s = revenue?.data?.Summary;
  const daily = revenue?.data?.DailyBreakdown || [];
  const totalGross = s?.TotalGrossRevenue || 0;
  const totalBox = s?.TotalTicketRevenue || 0;
  const totalFnB = s?.TotalFnBRevenue || 0;
  const tickets = s?.TotalTicketsSold || 0;
  const atp = s?.OverallATP || 0;
  const sph = s?.OverallSPH || 0;
  const occ = s?.OverallOccupancyPercent ?? movies?.kpis?.avgSeatOccupancy ?? 0;
  const fnbRatio = s?.FnBToBoxOfficeRatioPercent || 0;

  const kpis = [
    { label: 'Period Gross', val: inrShort(totalGross), sub: `${daily.length} day(s)` },
    { label: 'Box Office', val: inrShort(totalBox), sub: `${num(tickets)} tickets` },
    { label: 'F&B Revenue', val: inrShort(totalFnB), sub: `${fnbRatio}% ratio` },
    { label: 'Avg Ticket Price', val: `₹${Math.round(atp)}`, sub: 'Per admit' },
    { label: 'Spend Per Head', val: `₹${Math.round(sph)}`, sub: 'F&B / admit' },
    { label: 'Occupancy', val: `${occ}%`, sub: 'Avg seat fill' },
  ];

  const filmRows = (movies?.movies || []).slice().sort((a, b) => b.admissions - a.admissions);

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={accent} />}
    >
      <GradientBanner accent={accent} theme={theme}>
        <Tag theme={theme} label="Executive Analytics" tone="info" />
        <Text style={[styles.title, { color: theme.ink }]}>Box Office &amp; Yield KPIs</Text>
        <Text style={{ color: theme.ink2, fontSize: 13 }}>
          Admissions velocity, per-seat yield, and F&amp;B attachment performance.
        </Text>
      </GradientBanner>

      <View style={styles.grid}>
        {kpis.map((k) => (
          <Card key={k.label} theme={theme} style={styles.kpiBox}>
            <Text style={{ color: theme.mute, fontSize: 11.5, fontWeight: '600' }}>{k.label}</Text>
            <Text style={{ color: theme.ink, fontSize: 22, fontWeight: '700', marginTop: 4 }}>{k.val}</Text>
            <Text style={{ color: accent, fontSize: 11.5, fontWeight: '600', marginTop: 2 }}>{k.sub}</Text>
          </Card>
        ))}
      </View>

      <SectionHeader theme={theme} title="Revenue Mix" />
      <Card theme={theme}>
        <View style={[styles.splitBar, { backgroundColor: theme.track }]}>
          <View
            style={{
              width: `${totalGross > 0 ? Math.round((totalBox / totalGross) * 100) : 100}%`,
              backgroundColor: accent,
              height: '100%',
            }}
          />
        </View>
        <View style={styles.splitLegend}>
          <Text style={{ color: theme.ink2, fontSize: 12.5 }}>
            Box Office: <Text style={{ color: theme.ink, fontWeight: '700' }}>{inr(totalBox)}</Text>
          </Text>
          <Text style={{ color: theme.ink2, fontSize: 12.5 }}>
            F&amp;B: <Text style={{ color: theme.good, fontWeight: '700' }}>{inr(totalFnB)}</Text>
          </Text>
        </View>
      </Card>

      <SectionHeader theme={theme} title="Film Performance Leaderboard" />
      <Card theme={theme}>
        {filmRows.length === 0 ? (
          <Text style={{ color: theme.mute, fontSize: 13 }}>No film performance data for this period.</Text>
        ) : (
          filmRows.map((f, idx) => (
            <View key={f.id} style={styles.filmRow}>
              <View style={styles.filmHead}>
                <View style={[styles.rankBadge, { backgroundColor: `${accent}20` }]}>
                  <Text style={{ color: accent, fontWeight: '800', fontSize: 11 }}>#{idx + 1}</Text>
                </View>
                <Text style={{ color: theme.ink, fontWeight: '600', fontSize: 13.5, flex: 1 }} numberOfLines={1}>
                  {f.title}
                </Text>
                <Text style={{ color: theme.ink2, fontSize: 12.5, fontWeight: '600' }}>
                  {f.occupancyPercent}% ({f.admissions})
                </Text>
              </View>
              <ProgressBar theme={theme} percent={f.occupancyPercent} color={accent} />
            </View>
          ))
        )}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 100, gap: 12 },
  title: { fontSize: 22, fontWeight: '700', marginTop: 10, marginBottom: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiBox: { width: '48.5%', padding: 14 },
  splitBar: { height: 12, borderRadius: 99, overflow: 'hidden', marginBottom: 10 },
  splitLegend: { flexDirection: 'row', justifyContent: 'space-between' },
  filmRow: { marginBottom: 14, gap: 7 },
  filmHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rankBadge: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8 },
});
