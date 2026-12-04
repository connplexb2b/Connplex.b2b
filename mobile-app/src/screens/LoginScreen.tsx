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
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.inner}>
          <View style={styles.brandRow}>
            <View style={[styles.logoBox, { backgroundColor: theme.gold }]}>
              <Text style={styles.logoText}>C</Text>
            </View>
            <View>
              <Text style={[styles.brandName, { color: theme.ink }]}>Connplex</Text>
              <Text style={[styles.brandSub, { color: theme.mute }]}>Partner Console</Text>
            </View>
          </View>

          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.line }]}>
            <Text style={[styles.heading, { color: theme.ink }]}>Sign in</Text>
            <Text style={[styles.subtitle, { color: theme.ink2 }]}>
              Enter your cinema username or email to access live box office and operations.
            </Text>

            <View style={styles.field}>
              <Text style={[styles.label, { color: theme.ink2 }]}>Username or Email</Text>
              <View style={[styles.inputWrap, { backgroundColor: theme.bg2, borderColor: theme.line }]}>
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
              <Text style={[styles.label, { color: theme.ink2 }]}>Password</Text>
              <View style={[styles.inputWrap, { backgroundColor: theme.bg2, borderColor: theme.line }]}>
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
                <ActivityIndicator color={theme.ongold} />
              ) : (
                <>
                  <Text style={[styles.submitText, { color: theme.ongold }]}>Sign In to Portal</Text>
                  <ArrowRight size={18} color={theme.ongold} />
                </>
              )}
            </TouchableOpacity>

            <View style={[styles.demoSection, { borderTopColor: theme.line }]}>
              <Text style={[styles.demoTitle, { color: theme.mute }]}>Quick-fill verified cinemas</Text>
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
                          backgroundColor: selected ? `${theme.gold}14` : theme.bg2,
                          borderColor: selected ? theme.gold : theme.line,
                        },
                      ]}
                    >
                      <Text style={{ color: selected ? theme.goldt : theme.ink, fontWeight: '600', fontSize: 12.5 }}>
                        {acc.label} ({acc.code})
                      </Text>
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
    maxWidth: 420,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 20,
    paddingHorizontal: 4,
  },
  logoBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: { color: '#FFFFFF', fontSize: 21, fontWeight: '800' },
  brandName: { fontSize: 20, fontWeight: '700', letterSpacing: -0.3 },
  brandSub: { fontSize: 12.5, fontWeight: '500' },
  card: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 24,
  },
  heading: { fontSize: 28, fontWeight: '700', letterSpacing: -0.5 },
  subtitle: { fontSize: 14, lineHeight: 20, marginTop: 6, marginBottom: 22 },
  field: { marginBottom: 16 },
  label: { fontSize: 13, fontWeight: '600', marginBottom: 7 },
  inputWrap: {
    height: 48,
    borderRadius: 12,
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
    height: 50,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 6,
  },
  submitText: { color: '#FFFFFF', fontSize: 15.5, fontWeight: '700' },
  demoSection: {
    marginTop: 22,
    paddingTop: 18,
    borderTopWidth: 1,
  },
  demoTitle: { fontSize: 12, fontWeight: '600', marginBottom: 10 },
  demoRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  demoChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
});
