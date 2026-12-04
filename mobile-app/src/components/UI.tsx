import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ViewStyle, StyleProp } from 'react-native';
import Svg, { Path, Circle } from 'react-native-svg';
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
        { backgroundColor: theme.card, borderColor: theme.line },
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
    default: { bg: theme.card2, fg: theme.ink2, br: theme.line },
    good: { bg: theme.goodb, fg: theme.good, br: 'transparent' },
    warn: { bg: theme.warnb, fg: theme.warn, br: 'transparent' },
    crit: { bg: theme.critb, fg: theme.crit, br: 'transparent' },
    info: { bg: theme.infob, fg: theme.info, br: 'transparent' },
    accent: { bg: `${theme.gold}22`, fg: theme.goldt, br: 'transparent' },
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
}: {
  theme: ThemePalette;
  percent: number;
  color?: string;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <View style={[styles.barTrack, { backgroundColor: theme.track }]}>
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
  width = 88,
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
    y: height - 3 - ((v - min) / range) * (height - 6),
  }));
  const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const last = pts[pts.length - 1];

  return (
    <Svg width={width} height={height} style={{ marginTop: 8 }}>
      <Path d={d} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={last.x} cy={last.y} r={2.8} fill={color} />
    </Svg>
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
  style?: ViewStyle;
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
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
  },
  tag: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  tagText: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  barTrack: {
    height: 7,
    borderRadius: 99,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 99,
  },
  pillBtn: {
    height: 42,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  pillBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
});
