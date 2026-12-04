import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';
import {
  Home,
  BarChart3,
  IndianRupee,
  Film,
  LayoutGrid,
  Tag as TagIcon,
  GraduationCap,
  Headphones,
  Bell,
  Sun,
  Moon,
  LogOut,
  X,
  ChevronRight,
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
const THEME_KEY = 'connplex_mobile_theme_v3';

const PRIMARY_TABS: Array<{ key: PageKey; label: string }> = [
  { key: 'dash', label: 'Home' },
  { key: 'ana', label: 'Analytics' },
  { key: 'fin', label: 'Finance' },
  { key: 'mov', label: 'Movies' },
];

export default function App() {
  const [themeMode, setThemeMode] = useState<ThemeMode>('dark');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [activePage, setActivePage] = useState<PageKey>('dash');
  const [revenue, setRevenue] = useState<RevenueResponse | null>(null);
  const [movies, setMovies] = useState<MoviesOverviewResponse | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [notifications, setNotifications] = useState<InAppNotification[]>(INITIAL_NOTIFICATIONS);
  const [notifOpen, setNotifOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const theme = themeMode === 'dark' ? DARK_THEME : LIGHT_THEME;
  const unreadCount = notifications.filter((n) => n.unread).length;
  const pageAccent = theme.pageAccent[activePage];
  const isMoreActive = activePage === 'off' || activePage === 'trn' || activePage === 'sup';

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
    setMoreOpen(false);
    await AsyncStorage.removeItem(AUTH_KEY);
  };

  const toggleTheme = async () => {
    const next: ThemeMode = themeMode === 'dark' ? 'light' : 'dark';
    setThemeMode(next);
    await AsyncStorage.setItem(THEME_KEY, next);
  };

  const renderTabIcon = (key: PageKey, color: string) => {
    const size = 21;
    if (key === 'dash') return <Home size={size} color={color} />;
    if (key === 'ana') return <BarChart3 size={size} color={color} />;
    if (key === 'fin') return <IndianRupee size={size} color={color} />;
    return <Film size={size} color={color} />;
  };

  return (
    <SafeAreaProvider>
      <StatusBar style={themeMode === 'dark' ? 'light' : 'dark'} />
      <SafeAreaView style={[styles.root, { backgroundColor: theme.bg }]} edges={['top', 'bottom']}>
        {!user ? (
          <LoginScreen theme={theme} onSuccess={handleLoginSuccess} />
        ) : (
          <View style={styles.shell}>
            {/* Clean Apple/Airbnb Style Header */}
            <View style={[styles.topBar, { backgroundColor: theme.card, borderBottomColor: theme.line }]}>
              <View style={styles.topLeft}>
                <View style={[styles.avatarBadge, { backgroundColor: `${pageAccent}18` }]}>
                  <Text style={{ color: pageAccent, fontWeight: '800', fontSize: 15 }}>
                    {user.initials || 'C'}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.topTitle, { color: theme.ink }]} numberOfLines={1}>
                    {PHASE_1_PAGES.find((p) => p.key === activePage)?.label}
                  </Text>
                  <View style={styles.subRow}>
                    <View style={[styles.liveDot, { backgroundColor: theme.good }]} />
                    <Text style={{ color: theme.mute, fontSize: 12 }} numberOfLines={1}>
                      {user.cinemaName}
                    </Text>
                  </View>
                </View>
              </View>

              <View style={styles.topActions}>
                <TouchableOpacity
                  onPress={toggleTheme}
                  style={[styles.iconBtn, { backgroundColor: theme.bg2 }]}
                >
                  {themeMode === 'dark' ? <Sun size={17} color={theme.goldt} /> : <Moon size={17} color={theme.ink2} />}
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setNotifOpen(true)}
                  style={[styles.iconBtn, { backgroundColor: theme.bg2 }]}
                >
                  <Bell size={17} color={theme.ink2} />
                  {unreadCount > 0 && (
                    <View style={[styles.badge, { backgroundColor: theme.crit }]}>
                      <Text style={{ color: '#fff', fontSize: 9.5, fontWeight: '800' }}>{unreadCount}</Text>
                    </View>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handleSignOut}
                  style={[styles.iconBtn, { backgroundColor: theme.bg2 }]}
                >
                  <LogOut size={17} color={theme.mute} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Main Content */}
            <View style={{ flex: 1, maxWidth: 820, width: '100%', alignSelf: 'center' }}>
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

            {/* Clean 5-Tab Native Bottom Bar */}
            <View style={[styles.bottomBar, { backgroundColor: theme.card, borderTopColor: theme.line }]}>
              {PRIMARY_TABS.map((tab) => {
                const isActive = activePage === tab.key;
                const color = isActive ? theme.gold : theme.mute;
                return (
                  <TouchableOpacity
                    key={tab.key}
                    activeOpacity={0.7}
                    onPress={() => setActivePage(tab.key)}
                    style={styles.tabItem}
                  >
                    {renderTabIcon(tab.key, color)}
                    <Text style={[styles.tabLabel, { color, fontWeight: isActive ? '700' : '500' }]}>
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setMoreOpen(true)}
                style={styles.tabItem}
              >
                <LayoutGrid size={21} color={isMoreActive ? theme.gold : theme.mute} />
                <Text
                  style={[
                    styles.tabLabel,
                    { color: isMoreActive ? theme.gold : theme.mute, fontWeight: isMoreActive ? '700' : '500' },
                  ]}
                >
                  More
                </Text>
              </TouchableOpacity>
            </View>

            {/* More Menu Sheet (Offers, SOPs, Support, Notifications) */}
            <Modal visible={moreOpen} transparent animationType="slide" onRequestClose={() => setMoreOpen(false)}>
              <View style={styles.moreOverlay}>
                <View style={[styles.moreSheet, { backgroundColor: theme.card }]}>
                  <View style={[styles.moreHeader, { borderBottomColor: theme.line }]}>
                    <Text style={{ color: theme.ink, fontSize: 18, fontWeight: '700' }}>Partner Tools</Text>
                    <TouchableOpacity
                      onPress={() => setMoreOpen(false)}
                      style={[styles.closeCircle, { backgroundColor: theme.bg2 }]}
                    >
                      <X size={16} color={theme.ink} />
                    </TouchableOpacity>
                  </View>

                  <View style={styles.moreList}>
                    {[
                      {
                        key: 'off' as PageKey,
                        title: 'Offers & Promotions',
                        sub: 'Active promo codes and redemption caps',
                        icon: <TagIcon size={18} color={theme.pageAccent.off} />,
                        bg: `${theme.pageAccent.off}18`,
                      },
                      {
                        key: 'trn' as PageKey,
                        title: 'SOPs & Training',
                        sub: 'KDM, FSSAI hygiene, fire & POS checklists',
                        icon: <GraduationCap size={18} color={theme.pageAccent.trn} />,
                        bg: `${theme.pageAccent.trn}18`,
                      },
                      {
                        key: 'sup' as PageKey,
                        title: 'Support & 24/7 NOC',
                        sub: 'Raise tickets or call emergency hotline',
                        icon: <Headphones size={18} color={theme.pageAccent.sup} />,
                        bg: `${theme.pageAccent.sup}18`,
                      },
                    ].map((item) => (
                      <TouchableOpacity
                        key={item.key}
                        onPress={() => {
                          setActivePage(item.key);
                          setMoreOpen(false);
                        }}
                        style={[styles.moreRow, { borderBottomColor: theme.line }]}
                      >
                        <View style={[styles.moreIcon, { backgroundColor: item.bg }]}>{item.icon}</View>
                        <View style={{ flex: 1 }}>
                          <Text style={{ color: theme.ink, fontSize: 15, fontWeight: '600' }}>{item.title}</Text>
                          <Text style={{ color: theme.mute, fontSize: 12.5, marginTop: 2 }}>{item.sub}</Text>
                        </View>
                        <ChevronRight size={18} color={theme.mute} />
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </View>
            </Modal>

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
                <Text style={{ color: theme.card, fontSize: 13, fontWeight: '600' }}>{toastMsg}</Text>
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
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: { fontSize: 19, fontWeight: '700', letterSpacing: -0.3 },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 1 },
  liveDot: { width: 7, height: 7, borderRadius: 4 },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  bottomBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  tabLabel: {
    fontSize: 11,
  },
  moreOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.38)',
    justifyContent: 'flex-end',
  },
  moreSheet: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingBottom: 28,
  },
  moreHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 18,
    borderBottomWidth: 1,
  },
  closeCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreList: { paddingHorizontal: 18 },
  moreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 15,
    borderBottomWidth: 1,
  },
  moreIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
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
