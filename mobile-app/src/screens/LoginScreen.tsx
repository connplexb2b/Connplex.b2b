import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import Svg, { Defs, RadialGradient, Stop, Rect } from 'react-native-svg';
import { Mail, Lock, Eye, EyeOff, ArrowRight, Sparkles } from 'lucide-react-native';
import { ThemePalette } from '../theme/tokens';
import { AuthUser, loginFranchisee } from '../services/api';

const QUICK_ACCOUNTS = [
  { label: 'Ahilyanagar', code: 'CN01', email: 'ahilyanagar', pw: 'ahilyanagar@2026' },
  { label: 'South Bopal', code: 'CN03', email: 'cn03', pw: 'cn03@6443' },
  { label: 'Balotra', code: 'CN02', email: 'cn02', pw: 'cn02@6428' },
];

export function LoginScreen({
  theme,
  onSuccess,
}: {
  theme: ThemePalette;
  onSuccess: (user: AuthUser) => void;
}) {
  const [loginInput, setLoginInput] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async () => {
    const cleanUser = loginInput.trim();
    if (!cleanUser || !password.trim()) {
      setError('Enter both your cinema username/email and password.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await loginFranchisee(cleanUser, password);
      if (res.success && res.user) {
        onSuccess(res.user);
      } else {
        setError(res.error || 'Invalid credentials. Check your username and password.');
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to reach Connplex server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: theme.bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Subtle Ambient Glow */}
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" pointerEvents="none">
        <Defs>
          <RadialGradient id="lgGlow" cx="20%" cy="10%" r="65%">
            <Stop offset="0%" stopColor={theme.gold} stopOpacity={theme.mode === 'dark' ? '0.22' : '0.12'} />
            <Stop offset="100%" stopColor={theme.bg} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#lgGlow)" />
      </Svg>

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.inner}>
          <View style={styles.brandRow}>
            <View style={[styles.logoBox, { backgroundColor: theme.gold }]}>
              <Text style={styles.logoText}>C</Text>
            </View>
            <View>
              <Text style={[styles.brandName, { color: theme.ink }]}>CONNPLEX</Text>
              <Text style={[styles.brandSub, { color: theme.goldt }]}>PARTNER CONSOLE</Text>
            </View>
          </View>

          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.line2 }]}>
            <View style={[styles.pillBadge, { backgroundColor: `${theme.gold}1A` }]}>
              <Sparkles size={13} color={theme.goldt} />
              <Text style={{ color: theme.goldt, fontSize: 11, fontWeight: '700', letterSpacing: 0.6 }}>
                LIVE VISTA POS TELEMETRY
              </Text>
            </View>

            <Text style={[styles.heading, { color: theme.ink }]}>Welcome back</Text>
            <Text style={[styles.subtitle, { color: theme.ink2 }]}>
              Sign in with your cinema credentials to view live box office, F&amp;B, and schedules.
            </Text>

            <View style={styles.field}>
              <Text style={[styles.label, { color: theme.mute }]}>CINEMA USERNAME OR EMAIL</Text>
              <View style={[styles.inputWrap, { backgroundColor: theme.bg2, borderColor: theme.line2 }]}>
                <Mail size={17} color={theme.mute} />
                <TextInput
                  style={[styles.input, { color: theme.ink }]}
                  value={loginInput}
                  onChangeText={(t) => {
                    setLoginInput(t);
                    setError('');
                  }}
                  placeholder="e.g. cn03 or ahilyanagar"
                  placeholderTextColor={theme.mute}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: theme.mute }]}>PASSWORD</Text>
              <View style={[styles.inputWrap, { backgroundColor: theme.bg2, borderColor: theme.line2 }]}>
                <Lock size={17} color={theme.mute} />
                <TextInput
                  style={[styles.input, { color: theme.ink }]}
                  value={password}
                  onChangeText={(t) => {
                    setPassword(t);
                    setError('');
                  }}
                  placeholder="Enter password"
                  placeholderTextColor={theme.mute}
                  secureTextEntry={!showPw}
                  autoCapitalize="none"
                />
                <TouchableOpacity onPress={() => setShowPw(!showPw)} style={styles.eyeBtn}>
                  {showPw ? <EyeOff size={18} color={theme.goldt} /> : <Eye size={18} color={theme.mute} />}
                </TouchableOpacity>
              </View>
            </View>

            {error ? (
              <View style={[styles.errBox, { backgroundColor: theme.critb }]}>
                <Text style={{ color: theme.crit, fontSize: 13, fontWeight: '500' }}>{error}</Text>
              </View>
            ) : null}

            <TouchableOpacity
              activeOpacity={0.88}
              disabled={loading}
              onPress={handleLogin}
              style={[styles.submitBtn, { backgroundColor: theme.gold, opacity: loading ? 0.7 : 1 }]}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Text style={styles.submitText}>Sign in to Console</Text>
                  <ArrowRight size={18} color="#FFFFFF" />
                </>
              )}
            </TouchableOpacity>

            <View style={[styles.demoSection, { borderTopColor: theme.line }]}>
              <Text style={[styles.demoTitle, { color: theme.mute }]}>QUICK-FILL VERIFIED CINEMAS</Text>
              <View style={styles.demoRow}>
                {QUICK_ACCOUNTS.map((acc) => {
                  const selected = loginInput === acc.email;
                  return (
                    <TouchableOpacity
                      key={acc.email}
                      onPress={() => {
                        setLoginInput(acc.email);
                        setPassword(acc.pw);
                        setError('');
                      }}
                      style={[
                        styles.demoChip,
                        {
                          backgroundColor: selected ? `${theme.gold}20` : theme.bg2,
                          borderColor: selected ? theme.gold : theme.line2,
                        },
                      ]}
                    >
                      <Text style={{ color: selected ? theme.goldt : theme.ink, fontWeight: '700', fontSize: 12 }}>
                        {acc.label}
                      </Text>
                      <Text style={{ color: theme.mute, fontSize: 10.5 }}>{acc.code}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  inner: {
    width: '100%',
    maxWidth: 440,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 20,
    paddingHorizontal: 4,
  },
  logoBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: { color: '#FFFFFF', fontSize: 22, fontWeight: '800' },
  brandName: { fontSize: 20, fontWeight: '800', letterSpacing: 0.8 },
  brandSub: { fontSize: 10, fontWeight: '700', letterSpacing: 2.2, marginTop: 2 },
  card: {
    borderRadius: 28,
    borderWidth: 1,
    padding: 24,
  },
  pillBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    marginBottom: 14,
  },
  heading: { fontSize: 30, fontWeight: '700', letterSpacing: -0.6 },
  subtitle: { fontSize: 13.5, lineHeight: 20, marginTop: 6, marginBottom: 22 },
  field: { marginBottom: 16 },
  label: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1, marginBottom: 8 },
  inputWrap: {
    height: 50,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 10,
  },
  input: { flex: 1, fontSize: 14.5, height: '100%' },
  eyeBtn: { padding: 6 },
  errBox: { padding: 12, borderRadius: 12, marginBottom: 12 },
  submitBtn: {
    height: 52,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 6,
  },
  submitText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  demoSection: {
    marginTop: 22,
    paddingTop: 18,
    borderTopWidth: 1,
  },
  demoTitle: { fontSize: 10.5, fontWeight: '700', letterSpacing: 0.9, marginBottom: 10 },
  demoRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  demoChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    gap: 2,
  },
});
