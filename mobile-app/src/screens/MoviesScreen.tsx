import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, RefreshControl } from 'react-native';
import { Film, Clock } from 'lucide-react-native';
import { ThemePalette } from '../theme/tokens';
import { MoviesOverviewResponse } from '../services/api';
import { Card, GradientBanner, Tag, ProgressBar } from '../components/UI';
import { inr, num } from '../utils/format';

export function MoviesScreen({
  theme,
  movies,
  refreshing,
  onRefresh,
}: {
  theme: ThemePalette;
  movies: MoviesOverviewResponse | null;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const accent = theme.pageAccent.mov;
  const [tab, setTab] = useState<'catalog' | 'sessions'>('catalog');
  const filmList = movies?.movies || [];
  const sessions = movies?.liveSessions || [];

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={accent} />}
    >
      <GradientBanner accent={accent} theme={theme}>
        <Tag theme={theme} label={`${movies?.kpis?.todaysLiveSessionsCount || sessions.length} Live Shows`} tone="good" />
        <Text style={[styles.title, { color: theme.ink }]}>Movies &amp; Showtimes</Text>
        <Text style={{ color: theme.ink2, fontSize: 13 }}>
          Now playing catalog, live showtimes, and per-screen occupancy.
        </Text>

        <View style={styles.tabRow}>
          {[
            { k: 'catalog' as const, label: `Now Playing (${filmList.length})` },
            { k: 'sessions' as const, label: `Live Sessions (${sessions.length})` },
          ].map((t) => {
            const active = tab === t.k;
            return (
              <TouchableOpacity
                key={t.k}
                onPress={() => setTab(t.k)}
                style={[
                  styles.tabBtn,
                  {
                    backgroundColor: active ? accent : theme.card2,
                    borderColor: active ? accent : theme.line2,
                  },
                ]}
              >
                <Text style={{ color: active ? '#fff' : theme.ink2, fontWeight: '700', fontSize: 12.5 }}>
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </GradientBanner>

      {tab === 'catalog' ? (
        filmList.length === 0 ? (
          <Card theme={theme}>
            <Text style={{ color: theme.mute, fontSize: 13 }}>No active films returned for today.</Text>
          </Card>
        ) : (
          filmList.map((f) => (
            <Card key={f.id} theme={theme} style={{ gap: 10 }}>
              <View style={styles.filmTop}>
                <View style={[styles.posterBox, { backgroundColor: `${accent}22`, borderColor: `${accent}55` }]}>
                  <Film size={22} color={accent} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.badgeRow}>
                    <Tag theme={theme} label={f.censor || 'UA'} />
                    <Tag theme={theme} label={f.language || 'Hindi'} />
                  </View>
                  <Text style={{ color: theme.ink, fontSize: 16, fontWeight: '700', marginTop: 6 }}>
                    {f.title}
                  </Text>
                  <Text style={{ color: theme.mute, fontSize: 12, marginTop: 2 }}>
                    {f.duration} · {f.showsCount} shows allocated
                  </Text>
                </View>
              </View>
              <View style={styles.metricsRow}>
                <Text style={{ color: theme.ink2, fontSize: 13 }}>
                  Box Office: <Text style={{ color: theme.ink, fontWeight: '700' }}>{inr(f.boxOffice)}</Text>
                </Text>
                <Text style={{ color: theme.ink2, fontSize: 13 }}>
                  Admits: <Text style={{ color: theme.ink, fontWeight: '700' }}>{num(f.admissions)}</Text> ({f.occupancyPercent}%)
                </Text>
              </View>
              <ProgressBar theme={theme} percent={f.occupancyPercent} color={accent} />
            </Card>
          ))
        )
      ) : sessions.length === 0 ? (
        <Card theme={theme}>
          <Text style={{ color: theme.mute, fontSize: 13 }}>No live sessions found.</Text>
        </Card>
      ) : (
        sessions.map((s, idx) => (
          <Card key={s.sessionId || idx} theme={theme} style={{ gap: 8 }}>
            <View style={styles.sesTop}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Clock size={14} color={accent} />
                <Text style={{ color: accent, fontWeight: '700', fontSize: 14 }}>{s.showTime}</Text>
              </View>
              <Tag
                theme={theme}
                label={s.status}
                tone={s.status === 'Sold Out' ? 'crit' : s.status === 'Fast Filling' ? 'warn' : 'good'}
              />
            </View>
            <Text style={{ color: theme.ink, fontWeight: '700', fontSize: 15 }}>{s.filmTitle}</Text>
            <Text style={{ color: theme.mute, fontSize: 12 }}>
              {s.screenName} · {s.seatsSold}/{s.capacity} seats ({s.occupancyPercent}%) · {inr(s.grossCollection)}
            </Text>
            <ProgressBar theme={theme} percent={s.occupancyPercent} color={accent} />
          </Card>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 100, gap: 12 },
  title: { fontSize: 22, fontWeight: '700', marginTop: 10, marginBottom: 4 },
  tabRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  tabBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
  filmTop: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  posterBox: {
    width: 56,
    height: 76,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeRow: { flexDirection: 'row', gap: 6 },
  metricsRow: { flexDirection: 'row', justifyContent: 'space-between' },
  sesTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
