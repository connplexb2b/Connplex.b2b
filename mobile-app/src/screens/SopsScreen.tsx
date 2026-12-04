import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, StyleSheet } from 'react-native';
import { ChevronDown, ChevronUp, Search } from 'lucide-react-native';
import { ThemePalette } from '../theme/tokens';
import { Card, GradientBanner, Tag, ProgressBar } from '../components/UI';

const SOP_LIST = [
  {
    id: 'sop1',
    category: 'Projection & KDM',
    title: 'Christie 4K Laser Start-Up & KDM Key Checklist',
    completion: 92,
    steps: [
      'Power on UPS and HVAC chillers 30 minutes before the first show.',
      'Verify KDM validity window in TMS before ingesting DCP packages.',
      'Check lens focus alignment and Dolby Atmos 7.1 test tone.',
    ],
  },
  {
    id: 'sop2',
    category: 'F&B Hygiene (FSSAI)',
    title: 'Popcorn Dispensing, Kettle Cleaning & Temperature Log',
    completion: 94,
    steps: [
      'Log heated display cabinet temperatures every 4 hours.',
      'Clean popcorn kettle after the final night show using food-safe sanitizer.',
      'Verify FIFO stock rotation on syrup bibs and nacho trays.',
    ],
  },
  {
    id: 'sop3',
    category: 'Safety & Compliance',
    title: 'Emergency Fire Evacuation & Crowd Panic Drill',
    completion: 91,
    steps: [
      'Keep all auditorium panic-bar exit doors unlocked during operating hours.',
      'Direct guests calmly to the designated lobby muster point.',
      'Log monthly fire hydrant pressure checks in the compliance register.',
    ],
  },
  {
    id: 'sop4',
    category: 'POS & Ticketing',
    title: 'Cloud POS EOD Closing & UPI Reconciliation',
    completion: 96,
    steps: [
      'Reconcile physical cash drawer against Box Office Counter totals.',
      'Verify Razorpay / UPI settlement batch matches online booking report.',
      'Confirm daily EOD sync completes cleanly in ConnCloud Finance.',
    ],
  },
];

export function SopsScreen({ theme }: { theme: ThemePalette }) {
  const accent = theme.pageAccent.trn;
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>('sop1');

  const filtered = SOP_LIST.filter(
    (s) =>
      !query.trim() ||
      (s.title + ' ' + s.category + ' ' + s.steps.join(' ')).toLowerCase().includes(query.toLowerCase())
  );

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <GradientBanner accent={accent} theme={theme}>
        <Tag theme={theme} label="SOPs & Training" tone="info" />
        <Text style={[styles.title, { color: theme.ink }]}>Cinema SOPs &amp; Checklists</Text>
        <Text style={{ color: theme.ink2, fontSize: 13 }}>
          Standard operating procedures for projection, F&amp;B hygiene, safety, and POS closing.
        </Text>

        <View style={[styles.searchBox, { backgroundColor: theme.bg2, borderColor: theme.line2 }]}>
          <Search size={16} color={theme.mute} />
          <TextInput
            style={[styles.searchInput, { color: theme.ink }]}
            value={query}
            onChangeText={setQuery}
            placeholder="Search SOPs, KDM, FSSAI, POS..."
            placeholderTextColor={theme.mute}
          />
        </View>
      </GradientBanner>

      {filtered.map((sop) => {
        const isOpen = openId === sop.id;
        return (
          <Card key={sop.id} theme={theme} style={{ gap: 10 }}>
            <TouchableOpacity
              onPress={() => setOpenId(isOpen ? null : sop.id)}
              style={styles.sopHeader}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ color: accent, fontSize: 11, fontWeight: '700', textTransform: 'uppercase' }}>
                  {sop.category}
                </Text>
                <Text style={{ color: theme.ink, fontSize: 15, fontWeight: '700', marginTop: 3 }}>
                  {sop.title}
                </Text>
              </View>
              {isOpen ? <ChevronUp size={18} color={accent} /> : <ChevronDown size={18} color={theme.mute} />}
            </TouchableOpacity>

            <View style={{ gap: 6 }}>
              <Text style={{ color: theme.mute, fontSize: 12 }}>Staff Completion: {sop.completion}%</Text>
              <ProgressBar theme={theme} percent={sop.completion} color={accent} />
            </View>

            {isOpen && (
              <View style={[styles.stepsBox, { borderTopColor: theme.line }]}>
                {sop.steps.map((st, idx) => (
                  <View key={idx} style={styles.stepRow}>
                    <View style={[styles.stepNum, { backgroundColor: `${accent}22` }]}>
                      <Text style={{ color: accent, fontSize: 11, fontWeight: '800' }}>{idx + 1}</Text>
                    </View>
                    <Text style={{ color: theme.ink2, fontSize: 13, lineHeight: 19, flex: 1 }}>{st}</Text>
                  </View>
                ))}
              </View>
            )}
          </Card>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 100, gap: 12 },
  title: { fontSize: 22, fontWeight: '700', marginTop: 10, marginBottom: 4 },
  searchBox: {
    marginTop: 12,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 14 },
  sopHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepsBox: { paddingTop: 12, borderTopWidth: 1, gap: 10 },
  stepRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  stepNum: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
});
