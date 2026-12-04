import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, RefreshControl } from 'react-native';
import { IndianRupee, Ticket, Coffee, PieChart, Monitor, Calendar, Zap, ArrowRight } from 'lucide-react-native';
import { ThemePalette, PageKey } from '../theme/tokens';
import { AuthUser, RevenueResponse, MoviesOverviewResponse } from '../services/api';
import { Card, Tag, ProgressBar, Sparkline, PillButton } from '../components/UI';
import { inrShort, num } from '../utils/format';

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
  const admissions = sum?.TotalTicketsSold || movies?.kpis?.totalAdmissions || 0;
  const sph = sum?.OverallSPH || 0;
  const occ = sum?.OverallOccupancyPercent ?? movies?.kpis?.avgSeatOccupancy ?? 0;

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={accent} />}
    >
      {/* Hero */}
      <Card theme={theme} style={[styles.hero, { borderColor: `${accent}44` }]}>
        <Tag theme={theme} label={`${user.cinemaName} • LIVE`} tone="good" />
        <Text style={[styles.heroTitle, { color: theme.ink }]}>
          {greeting}, {firstName}
        </Text>
        <Text style={[styles.heroSub, { color: theme.ink2 }]}>
          Live box office, admissions, and screen telemetry for your cinema.
        </Text>
        <View style={styles.heroActions}>
          <PillButton
            theme={theme}
            label="Live Screens"
            onPress={() => onNavigate('mov')}
            icon={<Monitor size={15} color={theme.ink} />}
          />
          <PillButton
            theme={theme}
            label="Day-Wise Finance"
            primary
            onPress={() => onNavigate('fin')}
            icon={<IndianRupee size={15} color="#fff" />}
          />
        </View>
      </Card>

      {/* 2x2 KPI Grid */}
      <View style={styles.kpiGrid}>
        <Card theme={theme} style={styles.kpiCard}>
          <View style={styles.kpiHead}>
            <IndianRupee size={16} color={accent} />
            <Text style={[styles.kpiLabel, { color: theme.ink2 }]}>Today’s Revenue</Text>
          </View>
          <Text style={[styles.kpiVal, { color: theme.ink }]}>{inrShort(todayRev)}</Text>
          <Sparkline values={[42, 48, 45, 58, 62, Math.max(20, todayRev / 1000)]} color={theme.good} />
        </Card>

        <Card theme={theme} style={styles.kpiCard}>
          <View style={styles.kpiHead}>
            <Ticket size={16} color={theme.info} />
            <Text style={[styles.kpiLabel, { color: theme.ink2 }]}>Admissions</Text>
          </View>
          <Text style={[styles.kpiVal, { color: theme.ink }]}>{num(admissions)}</Text>
          <Sparkline values={[110, 130, 125, 160, Math.max(20, admissions)]} color={theme.info} />
        </Card>

        <Card theme={theme} style={styles.kpiCard}>
          <View style={styles.kpiHead}>
            <Coffee size={16} color={theme.good} />
            <Text style={[styles.kpiLabel, { color: theme.ink2 }]}>Spend Per Head</Text>
          </View>
          <Text style={[styles.kpiVal, { color: theme.ink }]}>₹{Math.round(sph)}</Text>
          <Sparkline values={[65, 72, 80, 75, Math.max(10, sph)]} color={theme.good} />
        </Card>

        <Card theme={theme} style={styles.kpiCard}>
          <View style={styles.kpiHead}>
            <PieChart size={16} color={theme.warn} />
            <Text style={[styles.kpiLabel, { color: theme.ink2 }]}>Occupancy</Text>
          </View>
          <Text style={[styles.kpiVal, { color: theme.ink }]}>{occ}%</Text>
          <Sparkline values={[25, 34, 42, 38, Math.max(5, occ)]} color={theme.warn} />
        </Card>
      </View>

      {/* Live Auditoriums */}
      <View style={styles.secHead}>
        <Text style={[styles.secTitle, { color: theme.ink }]}>Live Auditoriums</Text>
        <TouchableOpacity onPress={() => onNavigate('mov')} style={styles.linkRow}>
          <Text style={{ color: accent, fontSize: 13, fontWeight: '600' }}>All shows</Text>
          <ArrowRight size={14} color={accent} />
        </TouchableOpacity>
      </View>

      <Card theme={theme}>
        {sessions.length === 0 ? (
          <Text style={{ color: theme.mute, fontSize: 13 }}>
            No active sessions returned for today yet. Pull down to refresh.
          </Text>
        ) : (
          sessions.slice(0, 6).map((s, idx) => (
            <View
              key={s.sessionId || idx}
              style={[
                styles.screenRow,
                idx < Math.min(sessions.length, 6) - 1 && { borderBottomWidth: 1, borderBottomColor: theme.line },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.ink, fontWeight: '600', fontSize: 14 }}>
                  {s.screenName} · {s.filmTitle}
                </Text>
                <Text style={{ color: theme.mute, fontSize: 12, marginTop: 2 }}>
                  {s.showTime} · {s.seatsSold}/{s.capacity} seats
                </Text>
                <View style={{ marginTop: 8 }}>
                  <ProgressBar
                    theme={theme}
                    percent={s.occupancyPercent}
                    color={s.occupancyPercent >= 80 ? theme.warn : accent}
                  />
                </View>
              </View>
              <Text style={{ color: theme.ink, fontWeight: '700', fontSize: 13.5, marginLeft: 12 }}>
                {s.occupancyPercent}%
              </Text>
            </View>
          ))
        )}
      </Card>

      {/* Quick Actions */}
      <View style={styles.secHead}>
        <Text style={[styles.secTitle, { color: theme.ink }]}>Quick Actions</Text>
      </View>
      <View style={styles.qaGrid}>
        {[
          { label: 'Finance Ledger', page: 'fin' as PageKey },
          { label: 'Executive Analytics', page: 'ana' as PageKey },
          { label: 'Active Offers', page: 'off' as PageKey },
          { label: 'SOPs & Training', page: 'trn' as PageKey },
          { label: 'Support & NOC', page: 'sup' as PageKey },
          { label: 'Movie Schedule', page: 'mov' as PageKey },
        ].map((q) => (
          <TouchableOpacity
            key={q.label}
            onPress={() => onNavigate(q.page)}
            style={[styles.qaBtn, { backgroundColor: theme.card, borderColor: theme.line }]}
          >
            <Zap size={16} color={theme.pageAccent[q.page]} />
            <Text style={{ color: theme.ink, fontWeight: '600', fontSize: 13 }}>{q.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Calendar & Events */}
      <View style={styles.secHead}>
        <Text style={[styles.secTitle, { color: theme.ink }]}>Upcoming Events</Text>
      </View>
      <Card theme={theme}>
        {EVENTS.map((ev, i) => (
          <View
            key={ev.title}
            style={[
              styles.eventRow,
              i < EVENTS.length - 1 && { borderBottomWidth: 1, borderBottomColor: theme.line },
            ]}
          >
            <View style={[styles.dateBadge, { backgroundColor: `${accent}20`, borderColor: `${accent}55` }]}>
              <Text style={{ color: accent, fontSize: 9, fontWeight: '700' }}>{ev.m}</Text>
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
  container: { padding: 16, paddingBottom: 110, gap: 14 },
  hero: { gap: 10 },
  heroTitle: { fontSize: 26, fontWeight: '600', letterSpacing: -0.4 },
  heroSub: { fontSize: 13.5, lineHeight: 20 },
  heroActions: { flexDirection: 'row', gap: 10, flexWrap: 'wrap', marginTop: 4 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: { width: '48.5%', padding: 14 },
  kpiHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  kpiLabel: { fontSize: 12, fontWeight: '600' },
  kpiVal: { fontSize: 24, fontWeight: '600', marginTop: 6 },
  secHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  secTitle: { fontSize: 18, fontWeight: '600' },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  screenRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  qaGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  qaBtn: {
    width: '48.5%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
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
