import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';
import {
  Home,
  BarChart3,
  IndianRupee,
  Film,
  Tag as TagIcon,
  GraduationCap,
  Headphones,
  Bell,
  Sun,
  Moon,
  LogOut,
} from 'lucide-react-native';
import { DARK_THEME, LIGHT_THEME, PageKey, ThemeMode } from './src/theme/tokens';
import { PHASE_1_PAGES } from './src/config/modules';
import {
  AuthUser,
  fetchMoviesOverview,
  fetchRevenueData,
  MoviesOverviewResponse,
  RevenueResponse,
} from './src/services/api';
import { todayIso } from './src/utils/format';
import { LoginScreen } from './src/screens/LoginScreen';
import { DashboardScreen } from './src/screens/DashboardScreen';
import { AnalyticsScreen } from './src/screens/AnalyticsScreen';
import { FinanceScreen } from './src/screens/FinanceScreen';
import { MoviesScreen } from './src/screens/MoviesScreen';
import { OffersScreen } from './src/screens/OffersScreen';
import { SopsScreen } from './src/screens/SopsScreen';
import { SupportScreen } from './src/screens/SupportScreen';
import {
  INITIAL_NOTIFICATIONS,
  InAppNotification,
  NotificationsModal,
} from './src/components/NotificationsModal';

const AUTH_KEY = 'connplex_mobile_user';
const THEME_KEY = 'connplex_mobile_theme';

export default function App() {
  const [themeMode, setThemeMode] = useState<ThemeMode>('dark');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [activePage, setActivePage] = useState<PageKey>('dash');
  const [revenue, setRevenue] = useState<RevenueResponse | null>(null);
  const [movies, setMovies] = useState<MoviesOverviewResponse | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [notifications, setNotifications] = useState<InAppNotification[]>(INITIAL_NOTIFICATIONS);
  const [notifOpen, setNotifOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const theme = themeMode === 'dark' ? DARK_THEME : LIGHT_THEME;
  const unreadCount = notifications.filter((n) => n.unread).length;
  const pageAccent = theme.pageAccent[activePage];

  useEffect(() => {
    (async () => {
      try {
        const [savedTheme, savedUser] = await Promise.all([
          AsyncStorage.getItem(THEME_KEY),
          AsyncStorage.getItem(AUTH_KEY),
        ]);
        if (savedTheme === 'light' || savedTheme === 'dark') setThemeMode(savedTheme);
        if (savedUser) setUser(JSON.parse(savedUser));
      } catch {
        // ignore storage errors
      }
    })();
  }, []);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2800);
  };

  const loadLiveTelemetry = useCallback(async (u: AuthUser) => {
    setRefreshing(true);
    const today = todayIso();
    const cinemaParam = u.franchiseCode || u.cinemaId || 'Ahilyanagar';
    try {
      const [revRes, movRes] = await Promise.all([
        fetchRevenueData(cinemaParam, today, today).catch(() => null),
        fetchMoviesOverview(cinemaParam, today, today).catch(() => null),
      ]);
      if (revRes) setRevenue(revRes);
      if (movRes) setMovies(movRes);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      loadLiveTelemetry(user);
    }
  }, [user, loadLiveTelemetry]);

  const handleLoginSuccess = async (loggedUser: AuthUser) => {
    setUser(loggedUser);
    setActivePage('dash');
    await AsyncStorage.setItem(AUTH_KEY, JSON.stringify(loggedUser));
    showToast(`Welcome, ${loggedUser.name}`);
  };

  const handleSignOut = async () => {
    setUser(null);
    setRevenue(null);
    setMovies(null);
    await AsyncStorage.removeItem(AUTH_KEY);
  };

  const toggleTheme = async () => {
    const next: ThemeMode = themeMode === 'dark' ? 'light' : 'dark';
    setThemeMode(next);
    await AsyncStorage.setItem(THEME_KEY, next);
  };

  const renderPageIcon = (key: PageKey, color: string) => {
    const size = 18;
    if (key === 'dash') return <Home size={size} color={color} />;
    if (key === 'ana') return <BarChart3 size={size} color={color} />;
    if (key === 'fin') return <IndianRupee size={size} color={color} />;
    if (key === 'mov') return <Film size={size} color={color} />;
    if (key === 'off') return <TagIcon size={size} color={color} />;
    if (key === 'trn') return <GraduationCap size={size} color={color} />;
    return <Headphones size={size} color={color} />;
  };

  return (
    <SafeAreaProvider>
      <StatusBar style={themeMode === 'dark' ? 'light' : 'dark'} />
      <SafeAreaView style={[styles.root, { backgroundColor: theme.bg }]} edges={['top', 'bottom']}>
        {!user ? (
          <LoginScreen theme={theme} onSuccess={handleLoginSuccess} />
        ) : (
          <View style={styles.shell}>
            {/* Top Executive Header */}
            <View style={[styles.topBar, { borderBottomColor: theme.line }]}>
              <View style={styles.topLeft}>
                <View style={[styles.avatarBadge, { backgroundColor: pageAccent }]}>
                  <Text style={{ color: '#fff', fontWeight: '800', fontSize: 15 }}>
                    {user.initials || 'C'}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.liveTitleRow}>
                    <Text style={[styles.topTitle, { color: theme.ink }]} numberOfLines={1}>
                      {PHASE_1_PAGES.find((p) => p.key === activePage)?.label}
                    </Text>
                    <View style={[styles.liveDot, { backgroundColor: theme.good }]} />
                  </View>
                  <Text style={{ color: theme.mute, fontSize: 11.5 }} numberOfLines={1}>
                    {user.cinemaName}
                  </Text>
                </View>
              </View>

              <View style={styles.topActions}>
                <TouchableOpacity
                  onPress={toggleTheme}
                  style={[styles.iconBtn, { backgroundColor: theme.card, borderColor: theme.line2 }]}
                >
                  {themeMode === 'dark' ? <Sun size={16} color={theme.goldt} /> : <Moon size={16} color={theme.ink} />}
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setNotifOpen(true)}
                  style={[styles.iconBtn, { backgroundColor: theme.card, borderColor: theme.line2 }]}
                >
                  <Bell size={16} color={theme.ink} />
                  {unreadCount > 0 && (
                    <View style={[styles.badge, { backgroundColor: theme.crit }]}>
                      <Text style={{ color: '#fff', fontSize: 9.5, fontWeight: '800' }}>{unreadCount}</Text>
                    </View>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handleSignOut}
                  style={[styles.iconBtn, { backgroundColor: theme.card, borderColor: theme.line2 }]}
                >
                  <LogOut size={16} color={theme.mute} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Active Phase 1 Screen */}
            <View style={{ flex: 1, maxWidth: 860, width: '100%', alignSelf: 'center' }}>
              {activePage === 'dash' && (
                <DashboardScreen
                  theme={theme}
                  user={user}
                  revenue={revenue}
                  movies={movies}
                  refreshing={refreshing}
                  onRefresh={() => loadLiveTelemetry(user)}
                  onNavigate={setActivePage}
                />
              )}
              {activePage === 'ana' && (
                <AnalyticsScreen
                  theme={theme}
                  revenue={revenue}
                  movies={movies}
                  refreshing={refreshing}
                  onRefresh={() => loadLiveTelemetry(user)}
                />
              )}
              {activePage === 'fin' && <FinanceScreen theme={theme} user={user} />}
              {activePage === 'mov' && (
                <MoviesScreen
                  theme={theme}
                  movies={movies}
                  refreshing={refreshing}
                  onRefresh={() => loadLiveTelemetry(user)}
                />
              )}
              {activePage === 'off' && <OffersScreen theme={theme} onNotify={showToast} />}
              {activePage === 'trn' && <SopsScreen theme={theme} />}
              {activePage === 'sup' && <SupportScreen theme={theme} onNotify={showToast} />}
            </View>

            {/* Expanding-Pill Floating Bottom Dock */}
            <View style={styles.dockOuter}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={[
                  styles.bottomBar,
                  { backgroundColor: theme.card, borderColor: theme.line2 },
                ]}
              >
                {PHASE_1_PAGES.map((p) => {
                  const isActive = activePage === p.key;
                  const accent = theme.pageAccent[p.key];
                  return (
                    <TouchableOpacity
                      key={p.key}
                      activeOpacity={0.85}
                      onPress={() => setActivePage(p.key)}
                      style={[
                        styles.navTab,
                        isActive
                          ? { backgroundColor: accent, paddingHorizontal: 14 }
                          : { backgroundColor: 'transparent', paddingHorizontal: 11 },
                      ]}
                    >
                      {renderPageIcon(p.key, isActive ? '#FFFFFF' : theme.mute)}
                      {isActive && (
                        <Text style={styles.navActiveLabel} numberOfLines={1}>
                          {p.label}
                        </Text>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            {/* In-App Notifications Modal */}
            <NotificationsModal
              visible={notifOpen}
              theme={theme}
              items={notifications}
              onClose={() => setNotifOpen(false)}
              onMarkAllRead={() => setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })))}
            />

            {/* Toast */}
            {toastMsg && (
              <View style={[styles.toast, { backgroundColor: theme.ink }]}>
                <Text style={{ color: theme.bg, fontSize: 13, fontWeight: '600' }}>{toastMsg}</Text>
              </View>
            )}
          </View>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  shell: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  topLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 11 },
  avatarBadge: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  liveDot: { width: 7, height: 7, borderRadius: 4 },
  topTitle: { fontSize: 18, fontWeight: '700', letterSpacing: -0.3 },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  dockOuter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 12,
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  bottomBar: {
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 6,
    gap: 4,
  },
  navTab: {
    height: 44,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  navActiveLabel: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  toast: {
    position: 'absolute',
    bottom: 78,
    alignSelf: 'center',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
  },
});
