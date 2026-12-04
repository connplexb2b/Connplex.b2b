import React, { useState } from 'react';
import { View, Text, ScrollView, TextInput, TouchableOpacity, StyleSheet, Linking } from 'react-native';
import { PhoneCall, Send, CheckCircle2 } from 'lucide-react-native';
import { ThemePalette } from '../theme/tokens';
import { Card, GradientBanner, Tag } from '../components/UI';

const HOTLINE = '1800 266 6753';

interface TicketItem {
  id: string;
  title: string;
  category: string;
  status: 'Open' | 'Resolved';
  date: string;
}

const INITIAL_TICKETS: TicketItem[] = [
  {
    id: 'CPX-8821',
    title: 'Cloud POS daily sales reconciliation confirmation',
    category: 'Box Office & POS',
    status: 'Resolved',
    date: '2026-12-01',
  },
  {
    id: 'CPX-8410',
    title: 'Screen 1 recliner sensor recalibration',
    category: 'Hardware',
    status: 'Resolved',
    date: '2026-11-28',
  },
];

export function SupportScreen({
  theme,
  onNotify,
}: {
  theme: ThemePalette;
  onNotify: (msg: string) => void;
}) {
  const accent = theme.pageAccent.sup;
  const [tickets, setTickets] = useState<TicketItem[]>(INITIAL_TICKETS);
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('Cloud POS & Sync');
  const [details, setDetails] = useState('');

  const handleSubmit = () => {
    if (subject.trim().length < 3) {
      onNotify('Enter a brief issue subject first.');
      return;
    }
    const newId = 'CPX-' + Math.floor(9000 + Math.random() * 999);
    setTickets((prev) => [
      {
        id: newId,
        title: subject.trim(),
        category,
        status: 'Open',
        date: new Date().toISOString().split('T')[0],
      },
      ...prev,
    ]);
    setSubject('');
    setDetails('');
    onNotify(`Ticket ${newId} raised with Connplex NOC!`);
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {/* Emergency NOC Banner */}
      <GradientBanner accent={theme.crit} theme={theme}>
        <Tag theme={theme} label="24/7 Emergency NOC" tone="crit" />
        <Text style={[styles.emTitle, { color: theme.ink }]}>Show-Stopped Rapid Response</Text>
        <Text style={{ color: theme.ink2, fontSize: 13, marginBottom: 12 }}>
          For urgent projector, KDM, or live POS outages during show hours:
        </Text>
        <TouchableOpacity
          onPress={() => Linking.openURL(`tel:${HOTLINE.replace(/\s+/g, '')}`)}
          style={[styles.callBtn, { backgroundColor: theme.crit }]}
        >
          <PhoneCall size={15} color="#fff" />
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>Call {HOTLINE}</Text>
        </TouchableOpacity>
      </GradientBanner>

      {/* Raise Ticket */}
      <Card theme={theme} style={{ gap: 12 }}>
        <Tag theme={theme} label="Raise Support Ticket" tone="info" />
        <Text style={[styles.title, { color: theme.ink }]}>Partner Support Center</Text>

        <View style={styles.catRow}>
          {['Cloud POS & Sync', 'Christie Projector', 'Dolby Audio', 'F&B / HVAC'].map((c) => {
            const active = category === c;
            return (
              <TouchableOpacity
                key={c}
                onPress={() => setCategory(c)}
                style={[
                  styles.catChip,
                  {
                    backgroundColor: active ? accent : theme.bg2,
                    borderColor: active ? accent : theme.line2,
                  },
                ]}
              >
                <Text style={{ color: active ? '#fff' : theme.ink2, fontSize: 12, fontWeight: '700' }}>{c}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <TextInput
          style={[styles.input, { backgroundColor: theme.bg2, borderColor: theme.line2, color: theme.ink }]}
          value={subject}
          onChangeText={setSubject}
          placeholder="Issue summary (e.g. Screen 2 KDM key request)"
          placeholderTextColor={theme.mute}
        />

        <TextInput
          style={[styles.textarea, { backgroundColor: theme.bg2, borderColor: theme.line2, color: theme.ink }]}
          value={details}
          onChangeText={setDetails}
          placeholder="Additional details for the NOC engineer..."
          placeholderTextColor={theme.mute}
          multiline
          numberOfLines={3}
        />

        <TouchableOpacity onPress={handleSubmit} style={[styles.submitBtn, { backgroundColor: accent }]}>
          <Send size={15} color="#fff" />
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>Submit Ticket</Text>
        </TouchableOpacity>
      </Card>

      {/* Recent Tickets */}
      <Card theme={theme} style={{ gap: 10 }}>
        <Text style={{ color: theme.ink, fontSize: 16, fontWeight: '700' }}>Recent Tickets</Text>
        {tickets.map((t, i) => (
          <View
            key={t.id}
            style={[
              styles.ticketRow,
              i < tickets.length - 1 && { borderBottomWidth: 1, borderBottomColor: theme.line },
            ]}
          >
            <CheckCircle2 size={16} color={t.status === 'Resolved' ? theme.good : theme.warn} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: theme.ink, fontWeight: '600', fontSize: 13.5 }}>{t.title}</Text>
              <Text style={{ color: theme.mute, fontSize: 11.5, marginTop: 2 }}>
                {t.id} · {t.category} · {t.date}
              </Text>
            </View>
            <Tag theme={theme} label={t.status} tone={t.status === 'Resolved' ? 'good' : 'warn'} />
          </View>
        ))}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 100, gap: 12 },
  emTitle: { fontSize: 20, fontWeight: '700', marginTop: 10, marginBottom: 4 },
  title: { fontSize: 20, fontWeight: '700' },
  callBtn: {
    height: 44,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  catRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  catChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1 },
  input: { height: 46, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, fontSize: 14 },
  textarea: { minHeight: 84, borderRadius: 14, borderWidth: 1, padding: 14, fontSize: 14, textAlignVertical: 'top' },
  submitBtn: {
    height: 46,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  ticketRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
});
