import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, StatusBar as RNStatusBar } from 'react-native';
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
            {/* Top Bar */}
            <View style={[styles.topBar, { borderBottomColor: theme.line }]}>
              <View style={styles.topLeft}>
                <View style={[styles.logoDot, { backgroundColor: theme.pageAccent[activePage] }]}>
                  <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>C</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.topTitle, { color: theme.ink }]} numberOfLines={1}>
                    {PHASE_1_PAGES.find((p) => p.key === activePage)?.label}
                  </Text>
                  <Text style={{ color: theme.mute, fontSize: 11 }} numberOfLines={1}>
                    {user.cinemaName}
                  </Text>
                </View>
              </View>

              <View style={styles.topActions}>
                <TouchableOpacity
                  onPress={toggleTheme}
                  style={[styles.iconBtn, { backgroundColor: theme.card2, borderColor: theme.line }]}
                >
                  {themeMode === 'dark' ? <Sun size={16} color={theme.goldt} /> : <Moon size={16} color={theme.ink} />}
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setNotifOpen(true)}
                  style={[styles.iconBtn, { backgroundColor: theme.card2, borderColor: theme.line }]}
                >
                  <Bell size={16} color={theme.ink} />
                  {unreadCount > 0 && (
                    <View style={[styles.badge, { backgroundColor: theme.crit }]}>
                      <Text style={{ color: '#fff', fontSize: 9.5, fontWeight: '700' }}>{unreadCount}</Text>
                    </View>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handleSignOut}
                  style={[styles.iconBtn, { backgroundColor: theme.card2, borderColor: theme.line }]}
                >
                  <LogOut size={16} color={theme.mute} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Active Phase 1 Screen */}
            <View style={{ flex: 1 }}>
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

            {/* Floating Bottom Navigation (Phase 1 Modules) */}
            <View style={[styles.bottomBar, { backgroundColor: theme.card, borderColor: theme.line2 }]}>
              {PHASE_1_PAGES.map((p) => {
                const isActive = activePage === p.key;
                const color = isActive ? theme.pageAccent[p.key] : theme.mute;
                return (
                  <TouchableOpacity
                    key={p.key}
                    onPress={() => setActivePage(p.key)}
                    style={[
                      styles.navTab,
                      isActive && { backgroundColor: `${theme.pageAccent[p.key]}18` },
                    ]}
                  >
                    {renderPageIcon(p.key, color)}
                    <Text style={[styles.navLabel, { color }]} numberOfLines={1}>
                      {p.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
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
  root: { flex: 1, paddingTop: RNStatusBar.currentHeight ? 0 : 0 },
  shell: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  topLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  logoDot: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: { fontSize: 18, fontWeight: '700' },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  bottomBar: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 10,
    borderRadius: 22,
    borderWidth: 1,
    flexDirection: 'row',
    padding: 5,
    justifyContent: 'space-between',
  },
  navTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    borderRadius: 16,
    gap: 3,
  },
  navLabel: { fontSize: 9.5, fontWeight: '600' },
  toast: {
    position: 'absolute',
    bottom: 82,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
  },
});
