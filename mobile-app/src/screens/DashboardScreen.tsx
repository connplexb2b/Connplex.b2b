import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, RefreshControl } from 'react-native';
import { IndianRupee, Ticket, Coffee, PieChart, Monitor, Calendar, Zap } from 'lucide-react-native';
import { ThemePalette, PageKey } from '../theme/tokens';
import { AuthUser, RevenueResponse, MoviesOverviewResponse } from '../services/api';
import { Card, GradientBanner, Tag, ProgressBar, Sparkline, SectionHeader, PillButton } from '../components/UI';
import { inr, inrShort, num } from '../utils/format';

const EVENTS = [
  { m: 'DEC', d: '18', title: 'Weekend Release Showcase', kind: 'Release' },
  { m: 'DEC', d: '20', title: 'Regional Franchise Review Meeting', kind: 'Meeting' },
  { m: 'DEC', d: '24', title: 'AC Zone C Scheduled Maintenance', kind: 'Maintenance' },
];

export function DashboardScreen({
  theme,
  user,
  revenue,
  movies,
  refreshing,
  onRefresh,
  onNavigate,
}: {
  theme: ThemePalette;
  user: AuthUser;
  revenue: RevenueResponse | null;
  movies: MoviesOverviewResponse | null;
  refreshing: boolean;
  onRefresh: () => void;
  onNavigate: (page: PageKey) => void;
}) {
  const accent = theme.pageAccent.dash;
  const sum = revenue?.data?.Summary;
  const sessions = movies?.liveSessions || [];
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = user.name.split(' ')[0] || 'Partner';

  const todayRev = sum?.TotalGrossRevenue || movies?.kpis?.totalCinemaBoxOffice || 0;
  const boxRev = sum?.TotalTicketRevenue || movies?.kpis?.totalCinemaBoxOffice || 0;
  const fnbRev = sum?.TotalFnBRevenue || 0;
  const admissions = sum?.TotalTicketsSold || movies?.kpis?.totalAdmissions || 0;
  const atp = sum?.OverallATP || 0;
  const sph = sum?.OverallSPH || 0;
  const occ = sum?.OverallOccupancyPercent ?? movies?.kpis?.avgSeatOccupancy ?? 0;

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={accent} />}
    >
      {/* Executive Hero Revenue Banner */}
      <GradientBanner accent={accent} theme={theme}>
        <View style={styles.heroTop}>
          <Tag theme={theme} label="LIVE VISTA POS" tone="good" />
          <Text style={{ color: theme.mute, fontSize: 12, fontWeight: '600' }}>
            {sessions.length} Shows Today
          </Text>
        </View>

        <Text style={[styles.greeting, { color: theme.ink2 }]}>
          {greeting}, {firstName}
        </Text>
        <Text style={[styles.heroAmount, { color: theme.ink }]}>{inr(todayRev)}</Text>
        <Text style={{ color: theme.mute, fontSize: 12.5, marginTop: 2 }}>
          Today’s Gross Collection · {num(admissions)} Admits · {occ}% Occupancy
        </Text>

        <View style={styles.heroActions}>
          <PillButton
            theme={theme}
            label="Day-Wise Finance"
            primary
            onPress={() => onNavigate('fin')}
            icon={<IndianRupee size={15} color="#fff" />}
          />
          <PillButton
            theme={theme}
            label="Live Screens"
            onPress={() => onNavigate('mov')}
            icon={<Monitor size={15} color={theme.ink} />}
          />
        </View>
      </GradientBanner>

      {/* 2x2 Sparkline KPI Tiles */}
      <View style={styles.kpiGrid}>
        <Card theme={theme} style={styles.kpiCard}>
          <View style={styles.kpiHead}>
            <View style={[styles.iconCircle, { backgroundColor: `${theme.info}20` }]}>
              <Ticket size={14} color={theme.info} />
            </View>
            <Text style={[styles.kpiLabel, { color: theme.ink2 }]}>Box Office</Text>
          </View>
          <Text style={[styles.kpiVal, { color: theme.ink }]}>{inrShort(boxRev)}</Text>
          <Text style={{ color: theme.mute, fontSize: 11.5 }}>{num(admissions)} tickets</Text>
          <Sparkline values={[32, 41, 38, 52, 49, Math.max(15, boxRev / 1000)]} color={theme.info} />
        </Card>

        <Card theme={theme} style={styles.kpiCard}>
          <View style={styles.kpiHead}>
            <View style={[styles.iconCircle, { backgroundColor: `${theme.good}20` }]}>
              <Coffee size={14} color={theme.good} />
            </View>
            <Text style={[styles.kpiLabel, { color: theme.ink2 }]}>F&amp;B Sales</Text>
          </View>
          <Text style={[styles.kpiVal, { color: theme.ink }]}>{inrShort(fnbRev)}</Text>
          <Text style={{ color: theme.mute, fontSize: 11.5 }}>SPH ₹{Math.round(sph)}</Text>
          <Sparkline values={[18, 22, 20, 28, 26, Math.max(10, fnbRev / 1000)]} color={theme.good} />
        </Card>

        <Card theme={theme} style={styles.kpiCard}>
          <View style={styles.kpiHead}>
            <View style={[styles.iconCircle, { backgroundColor: `${accent}20` }]}>
              <IndianRupee size={14} color={accent} />
            </View>
            <Text style={[styles.kpiLabel, { color: theme.ink2 }]}>Avg Ticket</Text>
          </View>
          <Text style={[styles.kpiVal, { color: theme.ink }]}>₹{Math.round(atp)}</Text>
          <Text style={{ color: theme.mute, fontSize: 11.5 }}>Per admission</Text>
          <Sparkline values={[180, 195, 205, 210, Math.max(100, atp)]} color={accent} />
        </Card>

        <Card theme={theme} style={styles.kpiCard}>
          <View style={styles.kpiHead}>
            <View style={[styles.iconCircle, { backgroundColor: `${theme.warn}20` }]}>
              <PieChart size={14} color={theme.warn} />
            </View>
            <Text style={[styles.kpiLabel, { color: theme.ink2 }]}>Occupancy</Text>
          </View>
          <Text style={[styles.kpiVal, { color: theme.ink }]}>{occ}%</Text>
          <Text style={{ color: theme.mute, fontSize: 11.5 }}>Seat fill rate</Text>
          <Sparkline values={[15, 28, 36, 32, Math.max(5, occ)]} color={theme.warn} />
        </Card>
      </View>

      {/* Live Auditoriums Horizontal Carousel */}
      <SectionHeader
        theme={theme}
        title="Live Auditoriums"
        actionLabel="See all"
        onAction={() => onNavigate('mov')}
      />

      {sessions.length === 0 ? (
        <Card theme={theme}>
          <Text style={{ color: theme.mute, fontSize: 13 }}>
            No active sessions returned for today yet. Pull down to refresh.
          </Text>
        </Card>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.carousel}>
          {sessions.slice(0, 8).map((s, idx) => (
            <Card key={s.sessionId || idx} theme={theme} style={styles.screenCard}>
              <View style={styles.screenTop}>
                <Tag theme={theme} label={s.screenName} tone="accent" />
                <Text style={{ color: theme.ink, fontWeight: '700', fontSize: 13 }}>{s.showTime}</Text>
              </View>
              <Text style={[styles.screenFilm, { color: theme.ink }]} numberOfLines={1}>
                {s.filmTitle}
              </Text>
              <Text style={{ color: theme.mute, fontSize: 12, marginBottom: 10 }}>
                {s.seatsSold}/{s.capacity} seats · {s.occupancyPercent}%
              </Text>
              <ProgressBar
                theme={theme}
                percent={s.occupancyPercent}
                color={s.occupancyPercent >= 75 ? theme.warn : accent}
              />
            </Card>
          ))}
        </ScrollView>
      )}

      {/* Quick Actions */}
      <SectionHeader theme={theme} title="Quick Modules" />
      <View style={styles.qaGrid}>
        {[
          { label: 'Finance', sub: 'Day-wise DCR', page: 'fin' as PageKey },
          { label: 'Analytics', sub: 'KPIs & Yield', page: 'ana' as PageKey },
          { label: 'Offers', sub: 'Promo Codes', page: 'off' as PageKey },
          { label: 'SOPs', sub: 'Checklists', page: 'trn' as PageKey },
          { label: 'Support', sub: '24/7 NOC', page: 'sup' as PageKey },
          { label: 'Movies', sub: 'Showtimes', page: 'mov' as PageKey },
        ].map((q) => (
          <TouchableOpacity
            key={q.label}
            activeOpacity={0.82}
            onPress={() => onNavigate(q.page)}
            style={[styles.qaBtn, { backgroundColor: theme.card, borderColor: theme.line }]}
          >
            <View style={[styles.qaIcon, { backgroundColor: `${theme.pageAccent[q.page]}1D` }]}>
              <Zap size={15} color={theme.pageAccent[q.page]} />
            </View>
            <View>
              <Text style={{ color: theme.ink, fontWeight: '700', fontSize: 13.5 }}>{q.label}</Text>
              <Text style={{ color: theme.mute, fontSize: 11 }}>{q.sub}</Text>
            </View>
          </TouchableOpacity>
        ))}
      </View>

      {/* Upcoming Events */}
      <SectionHeader theme={theme} title="Cinema Calendar" />
      <Card theme={theme}>
        {EVENTS.map((ev, i) => (
          <View
            key={ev.title}
            style={[
              styles.eventRow,
              i < EVENTS.length - 1 && { borderBottomWidth: 1, borderBottomColor: theme.line },
            ]}
          >
            <View style={[styles.dateBadge, { backgroundColor: `${accent}18`, borderColor: `${accent}44` }]}>
              <Text style={{ color: accent, fontSize: 9, fontWeight: '800' }}>{ev.m}</Text>
              <Text style={{ color: theme.ink, fontSize: 15, fontWeight: '700' }}>{ev.d}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: theme.ink, fontSize: 13.5, fontWeight: '600' }}>{ev.title}</Text>
              <View style={{ marginTop: 4 }}>
                <Tag theme={theme} label={ev.kind} tone="accent" />
              </View>
            </View>
            <Calendar size={16} color={theme.mute} />
          </View>
        ))}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 100, gap: 14 },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  greeting: { fontSize: 13.5, fontWeight: '500' },
  heroAmount: { fontSize: 36, fontWeight: '700', letterSpacing: -1, marginTop: 2 },
  heroActions: { flexDirection: 'row', gap: 10, flexWrap: 'wrap', marginTop: 16 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: { width: '48.5%', padding: 14 },
  kpiHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  iconCircle: { width: 28, height: 28, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  kpiLabel: { fontSize: 12.5, fontWeight: '600' },
  kpiVal: { fontSize: 23, fontWeight: '700', letterSpacing: -0.4 },
  carousel: { gap: 10, paddingRight: 8 },
  screenCard: { width: 220, padding: 14 },
  screenTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  screenFilm: { fontSize: 15, fontWeight: '700', marginBottom: 2 },
  qaGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  qaBtn: {
    width: '48.5%',
    borderRadius: 18,
    borderWidth: 1,
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  qaIcon: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  eventRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  dateBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
