import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ViewStyle, StyleProp } from 'react-native';
import Svg, { Path, Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { ThemePalette } from '../theme/tokens';

export function Card({
  theme,
  children,
  style,
}: {
  theme: ThemePalette;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.card,
          borderColor: theme.line2,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function GradientBanner({
  theme,
  children,
  style,
}: {
  accent?: string;
  theme: ThemePalette;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      style={[
        styles.bannerWrap,
        {
          backgroundColor: theme.card,
          borderColor: theme.line,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Tag({
  theme,
  label,
  tone = 'default',
}: {
  theme: ThemePalette;
  label: string;
  tone?: 'default' | 'good' | 'warn' | 'crit' | 'info' | 'accent';
}) {
  const map = {
    default: { bg: theme.card2, fg: theme.ink2, br: theme.line2 },
    good: { bg: theme.goodb, fg: theme.good, br: 'rgba(52,211,153,0.35)' },
    warn: { bg: theme.warnb, fg: theme.warn, br: 'rgba(251,191,36,0.35)' },
    crit: { bg: theme.critb, fg: theme.crit, br: 'rgba(248,113,113,0.35)' },
    info: { bg: theme.infob, fg: theme.info, br: 'rgba(56,189,248,0.35)' },
    accent: { bg: 'rgba(245,176,65,0.15)', fg: theme.goldt, br: 'rgba(245,176,65,0.35)' },
  }[tone];

  return (
    <View style={[styles.tag, { backgroundColor: map.bg, borderColor: map.br }]}>
      <Text style={[styles.tagText, { color: map.fg }]}>{label}</Text>
    </View>
  );
}

export function ProgressBar({
  theme,
  percent,
  color,
  height = 7,
}: {
  theme: ThemePalette;
  percent: number;
  color?: string;
  height?: number;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <View style={[styles.barTrack, { backgroundColor: theme.track, height }]}>
      <View
        style={[
          styles.barFill,
          { width: `${clamped}%`, backgroundColor: color || theme.gold },
        ]}
      />
    </View>
  );
}

export function Sparkline({
  values,
  color,
  width = 110,
  height = 28,
}: {
  values: number[];
  color: string;
  width?: number;
  height?: number;
}) {
  if (!values.length) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const pts = values.map((v, i) => ({
    x: values.length === 1 ? width / 2 : (i / (values.length - 1)) * width,
    y: height - 4 - ((v - min) / range) * (height - 8),
  }));
  const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const area = `${d} L${width} ${height} L0 ${height} Z`;
  const last = pts[pts.length - 1];
  const gradId = `spk_${color.replace(/[^a-zA-Z0-9]/g, '')}`;

  return (
    <Svg width={width} height={height} style={{ marginTop: 8 }}>
      <Defs>
        <LinearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <Stop offset="100%" stopColor={color} stopOpacity="0.0" />
        </LinearGradient>
      </Defs>
      <Path d={area} fill={`url(#${gradId})`} />
      <Path d={d} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={last.x} cy={last.y} r={2.8} fill={color} />
    </Svg>
  );
}

export function SectionHeader({
  theme,
  title,
  actionLabel,
  onAction,
}: {
  theme: ThemePalette;
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.secRow}>
      <Text style={[styles.secTitle, { color: theme.ink }]}>{title}</Text>
      {actionLabel && onAction ? (
        <TouchableOpacity onPress={onAction}>
          <Text style={{ color: theme.goldt, fontSize: 13, fontWeight: '600' }}>{actionLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

export function PillButton({
  theme,
  label,
  onPress,
  primary = false,
  icon,
  style,
}: {
  theme: ThemePalette;
  label: string;
  onPress: () => void;
  primary?: boolean;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      style={[
        styles.pillBtn,
        primary
          ? { backgroundColor: theme.gold, borderColor: theme.gold }
          : { backgroundColor: theme.card2, borderColor: theme.line2 },
        style,
      ]}
    >
      {icon}
      <Text style={[styles.pillBtnText, { color: primary ? theme.ongold : theme.ink }]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
  },
  bannerWrap: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
  },
  tag: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  tagText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  barTrack: {
    borderRadius: 99,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 99,
  },
  secRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  secTitle: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  pillBtn: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  pillBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
