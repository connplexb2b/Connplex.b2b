import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { Tag as TagIcon, Pause, Play } from 'lucide-react-native';
import { ThemePalette } from '../theme/tokens';
import { Card, GradientBanner, Tag, ProgressBar } from '../components/UI';
import { inr, num } from '../utils/format';

interface OfferItem {
  id: string;
  type: string;
  title: string;
  desc: string;
  code: string;
  days: string;
  used: number;
  cap: number;
  saved: number;
  paused?: boolean;
}

const INITIAL_OFFERS: OfferItem[] = [
  {
    id: 'o1',
    type: 'Percentage',
    title: '50% Off on Second Ticket',
    desc: 'Flat 50% discount on the second ticket for current running blockbusters.',
    code: 'CONNPLEX50',
    days: 'Weekdays Only',
    used: 412,
    cap: 1000,
    saved: 61800,
  },
  {
    id: 'o2',
    type: 'Flat Amount',
    title: 'Flat ₹150 Student Tickets',
    desc: 'Exclusive student pricing on presenting a valid college ID card.',
    code: 'STUDENTPASS',
    days: 'Weekdays Only',
    used: 680,
    cap: 1500,
    saved: 54400,
  },
  {
    id: 'o3',
    type: 'Free F&B Combo',
    title: 'Free Popcorn Combo on 4+ Tickets',
    desc: 'Book 4+ tickets for any evening family show and get Large Tub + 2 Pepsi.',
    code: 'FAMILYFEAST',
    days: 'All Days',
    used: 245,
    cap: 500,
    saved: 78400,
  },
  {
    id: 'o4',
    type: 'BOGO',
    title: 'HDFC BOGO Weekend Special',
    desc: 'Buy 1 Get 1 Free on eligible HDFC Bank Credit Cards.',
    code: 'HDFCFRIDAY',
    days: 'Weekends Only',
    used: 310,
    cap: 800,
    saved: 77500,
  },
];

export function OffersScreen({
  theme,
  onNotify,
}: {
  theme: ThemePalette;
  onNotify: (msg: string) => void;
}) {
  const accent = theme.pageAccent.off;
  const [offers, setOffers] = useState<OfferItem[]>(INITIAL_OFFERS);

  const togglePause = (id: string) => {
    setOffers((prev) =>
      prev.map((o) => {
        if (o.id !== id) return o;
        const nextPaused = !o.paused;
        onNotify(`${o.code} ${nextPaused ? 'paused' : 'resumed'}`);
        return { ...o, paused: nextPaused };
      })
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <GradientBanner accent={accent} theme={theme}>
        <Tag theme={theme} label={`${offers.filter((o) => !o.paused).length} Active Offers`} tone="warn" />
        <Text style={[styles.title, { color: theme.ink }]}>Offers &amp; Promotions</Text>
        <Text style={{ color: theme.ink2, fontSize: 13 }}>
          Active cinema promo codes, redemption caps, and partner bank campaigns.
        </Text>
      </GradientBanner>

      {offers.map((o) => {
        const pct = Math.round((o.used / o.cap) * 100);
        return (
          <Card key={o.id} theme={theme} style={{ opacity: o.paused ? 0.65 : 1, gap: 10 }}>
            <View style={styles.topRow}>
              <Tag theme={theme} label={o.type} tone="accent" />
              <Tag theme={theme} label={o.paused ? 'Paused' : o.days} tone={o.paused ? 'warn' : 'good'} />
            </View>
            <Text style={{ color: theme.ink, fontSize: 17, fontWeight: '700' }}>{o.title}</Text>
            <Text style={{ color: theme.ink2, fontSize: 13, lineHeight: 19 }}>{o.desc}</Text>

            <View style={[styles.codeBox, { backgroundColor: theme.bg2, borderColor: theme.line2 }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <TagIcon size={15} color={accent} />
                <Text style={{ color: theme.ink, fontWeight: '800', fontSize: 15, letterSpacing: 1 }}>
                  {o.code}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => togglePause(o.id)}
                style={[styles.actionPill, { backgroundColor: theme.card, borderColor: theme.line2 }]}
              >
                {o.paused ? <Play size={13} color={theme.good} /> : <Pause size={13} color={theme.warn} />}
                <Text style={{ color: theme.ink, fontSize: 12, fontWeight: '700' }}>
                  {o.paused ? 'Resume' : 'Pause'}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.statsRow}>
              <Text style={{ color: theme.mute, fontSize: 12 }}>
                Redemptions: <Text style={{ color: theme.ink, fontWeight: '700' }}>{num(o.used)}/{num(o.cap)}</Text> ({pct}%)
              </Text>
              <Text style={{ color: theme.good, fontSize: 12, fontWeight: '700' }}>
                Saved: {inr(o.saved)}
              </Text>
            </View>
            <ProgressBar theme={theme} percent={pct} color={accent} />
          </Card>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 100, gap: 12 },
  title: { fontSize: 22, fontWeight: '700', marginTop: 10, marginBottom: 4 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  codeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between' },
});
