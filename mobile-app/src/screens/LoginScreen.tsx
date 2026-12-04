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
import { Mail, Lock, Eye, EyeOff, ArrowRight } from 'lucide-react-native';
import { ThemePalette } from '../theme/tokens';
import { AuthUser, loginFranchisee } from '../services/api';

const QUICK_ACCOUNTS = [
  { label: 'Ahilyanagar (CN01)', email: 'ahilyanagar', pw: 'ahilyanagar@2026' },
  { label: 'South Bopal (CN03)', email: 'cn03', pw: 'cn03@6443' },
  { label: 'Balotra (CN02)', email: 'cn02', pw: 'cn02@6428' },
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
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.brandRow}>
          <View style={[styles.logoBox, { backgroundColor: theme.gold }]}>
            <Text style={styles.logoText}>C</Text>
          </View>
          <View>
            <Text style={[styles.brandName, { color: theme.ink }]}>CONNPLEX</Text>
            <Text style={[styles.brandSub, { color: theme.mute }]}>PARTNER CONSOLE</Text>
          </View>
        </View>

        <Text style={[styles.heading, { color: theme.ink }]}>Sign in</Text>
        <Text style={[styles.subtitle, { color: theme.ink2 }]}>
          Use the username or email and password given to your cinema.
        </Text>

        <View style={styles.field}>
          <Text style={[styles.label, { color: theme.mute }]}>USERNAME OR EMAIL</Text>
          <View style={[styles.inputWrap, { backgroundColor: theme.card2, borderColor: theme.line2 }]}>
            <Mail size={18} color={theme.mute} />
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
          <View style={[styles.inputWrap, { backgroundColor: theme.card2, borderColor: theme.line2 }]}>
            <Lock size={18} color={theme.mute} />
            <TextInput
              style={[styles.input, { color: theme.ink }]}
              value={password}
              onChangeText={(t) => {
                setPassword(t);
                setError('');
              }}
              placeholder="Your password"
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
            <Text style={{ color: theme.crit, fontSize: 13 }}>{error}</Text>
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
              <Text style={styles.submitText}>Sign in</Text>
              <ArrowRight size={18} color="#FFFFFF" />
            </>
          )}
        </TouchableOpacity>

        <View style={[styles.demoSection, { borderTopColor: theme.line2 }]}>
          <Text style={[styles.demoTitle, { color: theme.mute }]}>Quick-fill verified cinemas</Text>
          <View style={styles.demoList}>
            {QUICK_ACCOUNTS.map((acc) => (
              <TouchableOpacity
                key={acc.email}
                onPress={() => {
                  setLoginInput(acc.email);
                  setPassword(acc.pw);
                  setError('');
                }}
                style={[styles.demoCard, { backgroundColor: theme.card, borderColor: theme.line }]}
              >
                <View style={[styles.demoBadge, { backgroundColor: theme.gold }]}>
                  <Text style={{ color: '#fff', fontWeight: '700', fontSize: 12 }}>C</Text>
                </View>
                <View>
                  <Text style={{ color: theme.ink, fontWeight: '600', fontSize: 13.5 }}>{acc.label}</Text>
                  <Text style={{ color: theme.mute, fontSize: 12 }}>{acc.email}</Text>
                </View>
              </TouchableOpacity>
            ))}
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
    padding: 24,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 28,
  },
  logoBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: { color: '#FFFFFF', fontSize: 22, fontWeight: '700' },
  brandName: { fontSize: 20, fontWeight: '700', letterSpacing: 0.5 },
  brandSub: { fontSize: 10.5, letterSpacing: 2.2, marginTop: 2 },
  heading: { fontSize: 38, fontWeight: '600', letterSpacing: -0.5 },
  subtitle: { fontSize: 14, marginTop: 6, marginBottom: 24 },
  field: { marginBottom: 16 },
  label: { fontSize: 11, fontWeight: '700', letterSpacing: 1, marginBottom: 8 },
  inputWrap: {
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 10,
  },
  input: { flex: 1, fontSize: 15, height: '100%' },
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
  submitText: { color: '#FFFFFF', fontSize: 15.5, fontWeight: '700' },
  demoSection: {
    marginTop: 28,
    paddingTop: 20,
    borderTopWidth: 1,
  },
  demoTitle: { fontSize: 12, marginBottom: 10 },
  demoList: { gap: 8 },
  demoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  demoBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
