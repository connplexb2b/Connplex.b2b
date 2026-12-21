'use client';

import React, { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import '../conncloud.css';

// Import Views
import DashboardView from '../../../components/conncloud/views/DashboardView';
import AnalyticsView from '../../../components/conncloud/views/AnalyticsView';
import FinanceView from '../../../components/conncloud/views/FinanceView';
import MoviesView from '../../../components/conncloud/views/MoviesView';
import TicketSalesView from '../../../components/conncloud/views/TicketSalesView';
import FnBView from '../../../components/conncloud/views/FnBView';
import StaffView from '../../../components/conncloud/views/StaffView';
import OperationsView from '../../../components/conncloud/views/OperationsView';
import MarketingView from '../../../components/conncloud/views/MarketingView';
import ReportsView from '../../../components/conncloud/views/ReportsView';
import DocumentsView from '../../../components/conncloud/views/DocumentsView';
import SupportView from '../../../components/conncloud/views/SupportView';
import CalendarView from '../../../components/conncloud/views/CalendarView';
import SettingsView from '../../../components/conncloud/views/SettingsView';
import NotificationsView from '../../../components/conncloud/views/NotificationsView';
import MerchandiseView from '../../../components/conncloud/views/MerchandiseView';
import GroupBookingView from '../../../components/conncloud/views/GroupBookingView';
import MISView from '../../../components/conncloud/views/MISView';
import LicenseView from '../../../components/conncloud/views/LicenseView';
import OffersView from '../../../components/conncloud/views/OffersView';
import TrainingView from '../../../components/conncloud/views/TrainingView';
import AhilyanagarFranchiseDashboard from '../../../components/conncloud/AhilyanagarFranchiseDashboard';
import DataExtractionMatrix from '../../../components/conncloud/DataExtractionMatrix';
import FranchiseAdminControlCenter from '../../../components/conncloud/views/FranchiseAdminControlCenter';

// Central Relational Store import
import { ConnCloudStore } from '../../../lib/conncloudData';
import {
  verifyFranchiseeCredentials,
  storeFranchiseeSession,
  getStoredFranchiseeUser,
  clearFranchiseeSession,
  FranchiseeUser,
  DEFAULT_CORPORATE_USER,
  AHILYANAGAR_USER
} from '../../../lib/franchiseeAuth';

export default function ConnCloudPage() {
  const router = useRouter();
  const pathname = usePathname();

  // Active navigation tab state for immediate, guaranteed view transitions
  const [activeTab, setActiveTab] = useState<string>(() => pathname || '/conncloud/dashboard');

  // Authentication states
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [currentUser, setCurrentUser] = useState<FranchiseeUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [loginInput, setLoginInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [loginError, setLoginError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Global filters
  const [selectedCinema, setSelectedCinema] = useState('all');
  const [selectedDateRange, setSelectedDateRange] = useState('Last 30 Days');
  const [searchQuery, setSearchQuery] = useState('');
  
  // UI states
  const [sidebarExpanded, setSidebarExpanded] = useState(true);
  const [profileOpen, setProfileOpen] = useState(false);
  const [cinemaSelectOpen, setCinemaSelectOpen] = useState(false);
  const [dateSelectOpen, setDateSelectOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [dynamicFranchises, setDynamicFranchises] = useState<{ franchiseCode: string; name: string }[]>([]);

  const loadDynamicFranchises = async () => {
    try {
      const res = await fetch('/api/admin/franchises');
      const data = await res.json();
      if (data.success && Array.isArray(data.franchises)) {
        setDynamicFranchises(
          data.franchises.map((f: any) => ({
            franchiseCode: f.franchiseCode,
            name: f.name,
          }))
        );
      }
    } catch {}
  };

  useEffect(() => {
    loadDynamicFranchises();
  }, []);

  const profileRef = useRef<HTMLDivElement>(null);
  const cinemaRef = useRef<HTMLDivElement>(null);
  const dateRef = useRef<HTMLDivElement>(null);

  // Initialize store and check session
  useEffect(() => {
    ConnCloudStore.init();

    // 1. Check if user has a previously selected cinema saved
    const savedCinema = typeof window !== 'undefined' ? localStorage.getItem('cc_selected_cinema') : null;
    if (savedCinema) {
      setSelectedCinema(savedCinema);
    }

    // 2. Check stored authenticated user
    const storedUser = getStoredFranchiseeUser();
    if (storedUser) {
      setCurrentUser(storedUser);
      setIsAuthenticated(true);
      if (storedUser.cinemaId && storedUser.cinemaId !== 'all') {
        setSelectedCinema(storedUser.cinemaId);
      }
    } else {
      const session = typeof window !== 'undefined' ? localStorage.getItem('franchisee_session') : null;
      if (session === 'authenticated') {
        setIsAuthenticated(true);
        const autoUser = (savedCinema === 'c5' || (typeof window !== 'undefined' && localStorage.getItem('franchisee_location') === 'ahilyanagar'))
          ? AHILYANAGAR_USER
          : DEFAULT_CORPORATE_USER;
        setCurrentUser(autoUser);
      }
    }

    // 3. Inspect URL query params or path exemptions
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const cinemaParam = urlParams.get('cinema') || urlParams.get('location');
      const isAhilyaPath = pathname ? (pathname.includes('ahilyanagar') || pathname.includes('data-extract')) : false;
      if (cinemaParam || urlParams.get('demo') || urlParams.get('preview') || isAhilyaPath) {
        setIsAuthenticated(true);
        const resolvedCinema = (pathname?.includes('ahilyanagar') || (cinemaParam && (cinemaParam.toLowerCase().includes('ahilyanagar') || cinemaParam === 'c5')))
          ? 'c5'
          : (cinemaParam || savedCinema || 'c5');
        
        setSelectedCinema(resolvedCinema);
        localStorage.setItem('cc_selected_cinema', resolvedCinema);

        const userToStore = resolvedCinema === 'c5' ? AHILYANAGAR_USER : DEFAULT_CORPORATE_USER;
        setCurrentUser(userToStore);
        storeFranchiseeSession(userToStore);
      }
    }
    setAuthLoading(false);
  }, [pathname]);

  // Synchronize activeTab with router pathname changes
  useEffect(() => {
    if (pathname) {
      setActiveTab(pathname);
    }
  }, [pathname]);

  // Handle browser Back / Forward history navigation
  useEffect(() => {
    const handlePopState = () => {
      if (typeof window !== 'undefined') {
        setActiveTab(window.location.pathname);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Handle click outside dropdowns
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false);
      if (cinemaRef.current && !cinemaRef.current.contains(e.target as Node)) setCinemaSelectOpen(false);
      if (dateRef.current && !dateRef.current.contains(e.target as Node)) setDateSelectOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Toast feedback helper
  const triggerNotification = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  // Sign-in (checks MongoDB FranchiseUser first, then Ahilyanagar/Corporate fallback)
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setLoginError('');

    try {
      const res = await fetch('/api/franchisee/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ loginInput, password: passwordInput }),
      });
      const data = await res.json();
      if (data.success && data.user) {
        setIsAuthenticated(true);
        setCurrentUser(data.user);
        storeFranchiseeSession(data.user, data.token);
        if (data.user.cinemaId && data.user.cinemaId !== 'all') {
          setSelectedCinema(data.user.cinemaId);
          localStorage.setItem('cc_selected_cinema', data.user.cinemaId);
        }
        triggerNotification(`Sign-in verified. Welcome, ${data.user.name}!`);
      } else {
        setLoginError(data.error || 'Invalid login email/contact or password credentials.');
      }
    } catch {
      const authRes = verifyFranchiseeCredentials(loginInput, passwordInput);
      if (authRes.success && authRes.user) {
        setIsAuthenticated(true);
        setCurrentUser(authRes.user);
        storeFranchiseeSession(authRes.user);
        if (authRes.user.cinemaId && authRes.user.cinemaId !== 'all') {
          setSelectedCinema(authRes.user.cinemaId);
        }
        triggerNotification(`Sign-in verified. Welcome, ${authRes.user.name}!`);
      } else {
        setLoginError(authRes.error || 'Invalid login email/contact or password credentials.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Sign-out
  const handleLogout = async () => {
    try {
      await fetch('/api/conncloud/auth/me', { method: 'DELETE', credentials: 'include' });
    } catch {}
    setIsAuthenticated(false);
    setCurrentUser(null);
    clearFranchiseeSession();
    setProfileOpen(false);
    triggerNotification('Signed out from ConnCloud session.');
  };

  // Navigation click handler guaranteeing instant client state switch + route sync
  const handleNavClick = (route: string, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
    }
    setActiveTab(route);

    // Maintain cinema query param if present
    let targetUrl = route;
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const cinemaParam = urlParams.get('cinema') || (selectedCinema !== 'all' ? selectedCinema : null);
      if (cinemaParam) {
        targetUrl = `${route}?cinema=${cinemaParam}`;
      }
    }

    router.push(targetUrl);
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', targetUrl);
    }
  };

  // Nav item route helper
  const isRouteActive = (route: string) => {
    const current = activeTab || pathname || '';
    if (route === '/conncloud/dashboard') {
      return current === '/conncloud' || current === '/conncloud/dashboard' || current.startsWith('/conncloud/dashboard');
    }
    return current.startsWith(route);
  };

  // Sidebar navigation configuration
  const navigationItems = [
    { name: 'Franchise Control Center', icon: 'fa-network-wired', route: '/conncloud/admin', badge: 'Admin' },
    { name: 'Dashboard', icon: 'fa-table-columns', route: '/conncloud/dashboard' },
    { name: 'Live Franchise Revenue', icon: 'fa-building-columns', route: '/conncloud/ahilyanagar', badge: 'Live API' },
    { name: 'Data Extraction Matrix', icon: 'fa-database', route: '/conncloud/data-extract', badge: '21 Matrix' },
    { name: 'Analytics', icon: 'fa-chart-line', route: '/conncloud/analytics', badge: 'New' },
    { name: 'Finance', icon: 'fa-indian-rupee-sign', route: '/conncloud/finance' },
    { name: 'Movies', icon: 'fa-film', route: '/conncloud/movies' },
    { name: 'Ticket Sales', icon: 'fa-ticket', route: '/conncloud/ticket-sales' },
    { name: 'Group Booking', icon: 'fa-users', route: '/conncloud/group-booking', badge: 'New' },
    { name: 'Food & Beverage', icon: 'fa-burger', route: '/conncloud/fnb', badge: 'Alert' },
    { name: 'Merchandise / Store', icon: 'fa-store', route: '/conncloud/merchandise' },
    { name: 'Staff', icon: 'fa-user-tie', route: '/conncloud/staff' },
    { name: 'Training & Orientation', icon: 'fa-graduation-cap', route: '/conncloud/training' },
    { name: 'Operations', icon: 'fa-gears', route: '/conncloud/operations', badge: '3' },
    { name: 'Marketing', icon: 'fa-bullhorn', route: '/conncloud/marketing' },
    { name: 'Offers', icon: 'fa-tags', route: '/conncloud/offers' },
    { name: 'Reports', icon: 'fa-file-invoice-dollar', route: '/conncloud/reports' },
    { name: 'MIS', icon: 'fa-chart-pie', route: '/conncloud/mis' },
    { name: 'Documents', icon: 'fa-folder-open', route: '/conncloud/documents' },
    { name: 'License', icon: 'fa-certificate', route: '/conncloud/license' },
    { name: 'Support', icon: 'fa-circle-question', route: '/conncloud/support' },
    { name: 'Notifications', icon: 'fa-bell', route: '/conncloud/notifications' },
    { name: 'Calendar', icon: 'fa-calendar-days', route: '/conncloud/calendar' },
    { name: 'Settings', icon: 'fa-sliders', route: '/conncloud/settings' }
  ];

  // Helper to extract nested sub-tab routes (e.g. /conncloud/operations/maintenance -> 'maintenance')
  const getSubRoute = (baseRoute: string) => {
    const current = activeTab || pathname || '';
    const prefix = `/conncloud/${baseRoute}`;
    if (current.startsWith(prefix)) {
      const remainder = current.slice(prefix.length).replace(/^\//, '');
      return remainder.split('/')[0] || '';
    }
    return '';
  };

  // Routing Handler mapping pathnames directly to Subviews
  const renderActiveView = () => {
    const currentPath = activeTab || pathname || '/conncloud/dashboard';

    if (currentPath.startsWith('/conncloud/admin')) {
      return (
        <FranchiseAdminControlCenter
          onSelectFranchise={(code, targetRoute, name) => {
            setSelectedCinema(code);
            if (typeof window !== 'undefined') {
              localStorage.setItem('cc_selected_cinema', code);
            }
            handleNavClick(targetRoute || '/conncloud/ahilyanagar');
            triggerNotification(`Switched to ${name || code} live dashboard.`);
          }}
          onFranchiseCreated={loadDynamicFranchises}
          triggerNotification={triggerNotification}
        />
      );
    }
    if (currentPath === '/conncloud' || currentPath === '/conncloud/dashboard' || currentPath.startsWith('/conncloud/dashboard/')) {
      return <DashboardView selectedCinemaId={selectedCinema} selectedDateRange={selectedDateRange} onNavigate={(r) => handleNavClick(r)} triggerNotification={triggerNotification} />;
    }
    if (currentPath.startsWith('/conncloud/ahilyanagar') || currentPath.startsWith('/conncloud/franchise-revenue')) {
      const activeDynamic = dynamicFranchises.find((f) => f.franchiseCode === selectedCinema);
      return (
        <div className="space-y-6">
          <AhilyanagarFranchiseDashboard
            cinemaId={selectedCinema === 'all' ? 'Ahilyanagar' : selectedCinema}
            franchiseName={activeDynamic?.name}
            onNotification={triggerNotification}
            defaultExpanded={true}
          />
        </div>
      );
    }
    if (currentPath.startsWith('/conncloud/data-extract') || currentPath.startsWith('/conncloud/extraction-matrix')) {
      return (
        <div className="space-y-6">
          <DataExtractionMatrix selectedCinemaId={selectedCinema} selectedDateRange={selectedDateRange} onNotification={triggerNotification} />
        </div>
      );
    }
    if (currentPath.startsWith('/conncloud/analytics')) {
      return <AnalyticsView selectedCinemaId={selectedCinema} selectedDateRange={selectedDateRange} triggerNotification={triggerNotification} initialSubTab={getSubRoute('analytics')} />;
    }
    if (currentPath.startsWith('/conncloud/finance')) {
      return <FinanceView selectedCinemaId={selectedCinema} selectedDateRange={selectedDateRange} triggerNotification={triggerNotification} initialSubSection={getSubRoute('finance')} />;
    }
    if (currentPath.startsWith('/conncloud/movies')) {
      return <MoviesView selectedCinemaId={selectedCinema} selectedDateRange={selectedDateRange} triggerNotification={triggerNotification} initialSubSection={getSubRoute('movies')} />;
    }
    if (currentPath.startsWith('/conncloud/ticket-sales')) {
      return <TicketSalesView selectedCinemaId={selectedCinema} selectedDateRange={selectedDateRange} triggerNotification={triggerNotification} initialSubSection={getSubRoute('ticket-sales')} />;
    }
    if (currentPath.startsWith('/conncloud/group-booking')) {
      return <GroupBookingView selectedCinemaId={selectedCinema} selectedDateRange={selectedDateRange} triggerNotification={triggerNotification} initialSubSection={getSubRoute('group-booking')} />;
    }
    if (currentPath.startsWith('/conncloud/fnb')) {
      return <FnBView selectedCinemaId={selectedCinema} selectedDateRange={selectedDateRange} triggerNotification={triggerNotification} initialSubSection={getSubRoute('fnb')} />;
    }
    if (currentPath.startsWith('/conncloud/merchandise')) {
      return <MerchandiseView selectedCinemaId={selectedCinema} selectedDateRange={selectedDateRange} triggerNotification={triggerNotification} initialSubSection={getSubRoute('merchandise')} />;
    }
    if (currentPath.startsWith('/conncloud/staff')) {
      return <StaffView selectedCinemaId={selectedCinema} selectedDateRange={selectedDateRange} triggerNotification={triggerNotification} initialSubSection={getSubRoute('staff')} />;
    }
    if (currentPath.startsWith('/conncloud/training')) {
      return <TrainingView selectedCinemaId={selectedCinema} selectedDateRange={selectedDateRange} triggerNotification={triggerNotification} initialSubSection={getSubRoute('training')} />;
    }
    if (currentPath.startsWith('/conncloud/operations')) {
      return <OperationsView selectedCinemaId={selectedCinema} selectedDateRange={selectedDateRange} triggerNotification={triggerNotification} initialSubSection={getSubRoute('operations')} />;
    }
    if (currentPath.startsWith('/conncloud/marketing')) {
      return <MarketingView selectedCinemaId={selectedCinema} selectedDateRange={selectedDateRange} triggerNotification={triggerNotification} initialSubSection={getSubRoute('marketing')} />;
    }
    if (currentPath.startsWith('/conncloud/offers')) {
      return <OffersView selectedCinemaId={selectedCinema} selectedDateRange={selectedDateRange} triggerNotification={triggerNotification} initialSubSection={getSubRoute('offers')} />;
    }
    if (currentPath.startsWith('/conncloud/reports')) {
      return <ReportsView selectedCinemaId={selectedCinema} selectedDateRange={selectedDateRange} triggerNotification={triggerNotification} />;
    }
    if (currentPath.startsWith('/conncloud/mis')) {
      return <MISView selectedCinemaId={selectedCinema} selectedDateRange={selectedDateRange} triggerNotification={triggerNotification} initialSubSection={getSubRoute('mis')} />;
    }
    if (currentPath.startsWith('/conncloud/documents')) {
      return <DocumentsView selectedCinemaId={selectedCinema} triggerNotification={triggerNotification} />;
    }
    if (currentPath.startsWith('/conncloud/license')) {
      return <LicenseView selectedCinemaId={selectedCinema} selectedDateRange={selectedDateRange} triggerNotification={triggerNotification} initialSubSection={getSubRoute('license')} />;
    }
    if (currentPath.startsWith('/conncloud/support')) {
      return <SupportView selectedCinemaId={selectedCinema} triggerNotification={triggerNotification} initialSubTab={getSubRoute('support')} />;
    }
    if (currentPath.startsWith('/conncloud/calendar')) {
      return <CalendarView selectedCinemaId={selectedCinema} />;
    }
    if (currentPath.startsWith('/conncloud/settings')) {
      return <SettingsView selectedCinemaId={selectedCinema} initialSubTab={getSubRoute('settings')} />;
    }
    if (currentPath.startsWith('/conncloud/notifications')) {
      return <NotificationsView selectedCinemaId={selectedCinema} onNavigate={(r) => handleNavClick(r)} triggerNotification={triggerNotification} />;
    }

    // Default Fallback
    return <DashboardView selectedCinemaId={selectedCinema} selectedDateRange={selectedDateRange} onNavigate={(r) => handleNavClick(r)} triggerNotification={triggerNotification} />;
  };

  // Resolve breadcrumbs dynamically
  const getBreadcrumbs = () => {
    const currentPath = activeTab || pathname || '/conncloud/dashboard';
    const cleanPath = currentPath.split('?')[0];
    const parts = cleanPath.split('/').filter(Boolean);
    return parts.map(p => {
      if (p === 'conncloud') return 'ConnCloud';
      if (p === 'group-booking') return 'Group Booking';
      if (p === 'mis') return 'MIS';
      if (p === 'fnb') return 'Food & Beverage';
      if (p === 'merchandise') return 'Merchandise & Store';
      if (p === 'training') return 'Training & Orientation';
      if (p === 'offers') return 'Offers';
      if (p === 'license') return 'License';
      if (p === 'data-extract') return 'Data Extraction Matrix';
      return p.charAt(0).toUpperCase() + p.slice(1);
    });
  };

  if (authLoading) {
    return (
      <div className="conncloud-body flex items-center justify-center min-h-screen bg-[#0b1220] text-white">
        <div className="text-center space-y-4">
          <i className="fa-solid fa-circle-notch fa-spin text-3xl text-[#f5b041]"></i>
          <p className="text-sm text-gray-400">Loading secure corporate channels...</p>
        </div>
      </div>
    );
  }

  // RENDER LOGIN SCREEN (Matches theme color variables)
  if (!isAuthenticated) {
    return (
      <div className="conncloud-body flex items-center justify-center min-h-screen bg-radial from-[#0f1624] to-[#05070a] p-4 relative overflow-hidden">
        {/* Glow rings */}
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-[#f5b041]/[0.02] rounded-full blur-[120px] pointer-events-none"></div>
        <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-blue-600/[0.03] rounded-full blur-[120px] pointer-events-none"></div>

        <div className="w-full max-w-sm bg-[#111827] border border-white/5 rounded-2xl p-8 shadow-2xl relative z-10">
          <div className="flex justify-center mb-6">
            <Image src="/logo.png" alt="Connplex logo" width={160} height={44} priority style={{ height: 'auto' }} />
          </div>
          
          <div className="text-center mb-8">
            <h2 className="text-xl font-bold tracking-tight text-white">Franchise ConnCloud</h2>
            <p className="text-xs text-gray-400 mt-1">Authenticate access to secure business portals</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            {loginError && (
              <div className="p-3 rounded bg-red-500/10 border border-red-500/20 text-xs text-red-200 flex items-center gap-2">
                <i className="fa-solid fa-triangle-exclamation text-red-400"></i>
                <span>{loginError}</span>
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">EMAIL ADDRESS OR CONTACT</label>
              <div className="relative">
                <i className="fa-solid fa-user absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500 text-xs"></i>
                <input 
                  type="text" 
                  className="w-full cc-input pl-9 text-xs" 
                  placeholder="Enter Registered ID"
                  value={loginInput}
                  onChange={(e) => setLoginInput(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">SECURE PASSWORD</label>
              <div className="relative">
                <i className="fa-solid fa-lock absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500 text-xs"></i>
                <input 
                  type="password" 
                  className="w-full cc-input pl-9 text-xs" 
                  placeholder="••••••••"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  required
                />
              </div>
            </div>

            <button 
              type="submit" 
              className="w-full mt-4 cc-btn cc-btn-accent py-2.5 rounded-lg flex items-center justify-center gap-2 font-bold"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <i className="fa-solid fa-circle-notch fa-spin"></i> Authenticating...
                </>
              ) : (
                <>
                  Sign In <i className="fa-solid fa-arrow-right"></i>
                </>
              )}
            </button>
          </form>

          <div className="mt-4 pt-3 border-t border-white/10 flex flex-col items-center gap-1.5 text-xs">
            <span className="text-[10px] uppercase font-bold text-gray-400">Quick Credentials</span>
            <div className="flex flex-wrap gap-2 justify-center">
              <button
                type="button"
                onClick={() => {
                  setLoginInput('ahilyanagar');
                  setPasswordInput('ahilyanagar');
                }}
                className="px-2.5 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-[11px] font-semibold transition-colors cursor-pointer"
              >
                📍 Ahilyanagar Partner
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoginInput('guptajahnvi47@gmail.com');
                  setPasswordInput('Jahnvi@04');
                }}
                className="px-2.5 py-1 rounded bg-blue-500/15 hover:bg-blue-500/25 text-blue-300 border border-blue-500/30 text-[11px] font-semibold transition-colors cursor-pointer"
              >
                🏢 Corporate Admin
              </button>
            </div>
          </div>

          <p className="text-[10px] text-gray-500 text-center mt-6">
            Authorized franchisee logins only. Connections are tracked.
          </p>
        </div>
      </div>
    );
  }

  // RENDER APP SHELL (Sidebar + Header + Content Container)
  return (
    <div className="conncloud-body flex min-h-screen relative">
      {/* Toast popup */}
      {toast && (
        <div className="fixed top-4 right-4 bg-gray-900 border border-[#f5b041]/30 p-3 rounded-lg shadow-2xl flex items-center gap-2 text-xs text-white z-[999] animate-fadeIn">
          <i className="fa-solid fa-circle-check text-emerald-400"></i>
          <span>{toast}</span>
        </div>
      )}

      {/* Left Sidebar */}
      <aside className={`bg-[#07090e] border-r border-white/5 flex flex-col h-screen sticky top-0 z-50 transition-all duration-300 ${
        sidebarExpanded ? 'w-60 min-w-60' : 'w-[68px] min-w-[68px]'
      }`}>
        {/* Logo area */}
        <div className="p-4 border-b border-white/5 flex items-center justify-between overflow-hidden">
          {sidebarExpanded ? (
            <div className="flex flex-col gap-0.5">
              <Image src="/logo.png" alt="Connplex" width={110} height={28} priority style={{ height: 'auto' }} />
              <span className="text-[8px] font-black text-[#f5b041] uppercase tracking-widest">ConnCloud SaaS</span>
            </div>
          ) : (
            <span className="text-[#f5b041] font-black text-sm tracking-tighter mx-auto">CX</span>
          )}
        </div>

        {/* Navigation list */}
        <div className="flex-1 overflow-y-auto py-4 px-3 space-y-1.5 cc-scrollbar">
          {navigationItems.map((item) => {
            const active = isRouteActive(item.route);
            return (
              <Link 
                key={item.name} 
                href={item.route}
                onClick={(e) => handleNavClick(item.route, e)}
                className={`w-full flex items-center gap-3 p-2.5 rounded-lg text-xs font-semibold transition-all relative group cursor-pointer ${
                  active 
                    ? 'bg-blue-600 text-white shadow shadow-blue-600/10' 
                    : 'text-gray-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <i className={`fa-solid ${item.icon} text-sm text-center ${sidebarExpanded ? 'w-5' : 'mx-auto'}`}></i>
                {sidebarExpanded && <span className="truncate">{item.name}</span>}

                {/* Collapsed Tooltip */}
                {!sidebarExpanded && (
                  <span className="absolute left-full ml-2 px-2 py-1 bg-gray-900 border border-white/10 rounded text-[10px] text-white opacity-0 group-hover:opacity-100 transition-opacity duration-150 pointer-events-none z-50 whitespace-nowrap">
                    {item.name}
                  </span>
                )}

                {/* Optional navigation badges */}
                {item.badge && sidebarExpanded && (
                  <span className={`ml-auto px-1.5 py-0.5 rounded text-[8px] font-black uppercase ${
                    item.badge === 'New' ? 'bg-blue-500/20 text-blue-400' : 'bg-red-500/20 text-red-400'
                  }`}>
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </div>

        {/* Sidebar Footer toggle */}
        <div className="p-3 border-t border-white/5 flex items-center justify-between">
          {sidebarExpanded && (
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 cc-pulse-live"></span>
              <span className="text-[10px] text-gray-500 uppercase font-bold tracking-wider">ALL SYSTEMS GO</span>
            </div>
          )}
          <button 
            onClick={() => setSidebarExpanded(!sidebarExpanded)}
            className="w-8 h-8 rounded hover:bg-white/5 text-gray-400 hover:text-white flex items-center justify-center mx-auto transition-colors"
          >
            <i className={`fa-solid ${sidebarExpanded ? 'fa-angles-left' : 'fa-angles-right'}`}></i>
          </button>
        </div>
      </aside>

      {/* Main Panel */}
      <div className="flex-1 flex flex-col min-h-screen overflow-x-hidden">
        {/* Topbar Header */}
        <header className="h-16 bg-[#07090e] border-b border-white/5 sticky top-0 flex items-center justify-between px-6 z-40">
          
          {/* Breadcrumbs / Title */}
          <div className="hidden md:flex items-center gap-2 text-xs text-gray-400 font-semibold">
            {getBreadcrumbs().map((crumb, idx, arr) => (
              <React.Fragment key={idx}>
                <span className={idx === arr.length - 1 ? 'text-white font-bold' : ''}>{crumb}</span>
                {idx < arr.length - 1 && <i className="fa-solid fa-chevron-right text-[10px]"></i>}
              </React.Fragment>
            ))}
          </div>

          {/* Controls: Cinema Switcher, Date Switcher, Search, User settings */}
          <div className="flex items-center gap-4 ml-auto w-full md:w-auto justify-between md:justify-end">
            
            {/* Link to Franchisee Portal */}
            <Link
              href="/franchisee?location=ahilyanagar"
              className="cc-btn cc-btn-outline py-1.5 text-xs hidden sm:flex items-center gap-1.5"
            >
              <i className="fa-solid fa-store text-amber-400"></i>
              <span>Franchisee Portal</span>
            </Link>

            {/* Cinema Switcher */}
            <div className="relative" ref={cinemaRef}>
              <button 
                onClick={() => setCinemaSelectOpen(!cinemaSelectOpen)}
                className="cc-btn cc-btn-outline py-1.5 text-xs flex items-center gap-1.5"
              >
                <i className="fa-solid fa-building text-blue-400"></i>
                <span>
                  {selectedCinema === 'all'
                    ? 'All Cinemas'
                    : (dynamicFranchises.find(f => f.franchiseCode === selectedCinema)?.name ||
                       ConnCloudStore.getCinemas().find(c => c?.cinemaId === selectedCinema)?.name ||
                       'Ahilyanagar')}
                </span>
                <i className="fa-solid fa-chevron-down text-[10px] text-gray-500"></i>
              </button>
              {cinemaSelectOpen && (
                <div className="absolute top-full left-0 mt-2 bg-[#111827] border border-white/10 p-1.5 rounded-lg shadow-2xl w-64 max-h-80 overflow-y-auto z-50 flex flex-col gap-0.5 animate-dropdownFade">
                  <button 
                    onClick={() => { 
                      setSelectedCinema('all'); 
                      if (typeof window !== 'undefined') localStorage.setItem('cc_selected_cinema', 'all');
                      setCinemaSelectOpen(false); 
                      triggerNotification('Switched to all Cinemas.'); 
                    }}
                    className="p-2 text-left rounded hover:bg-white/5 text-xs text-gray-300 hover:text-white"
                  >
                    All Cinemas
                  </button>
                  {dynamicFranchises.map(f => (
                    <button
                      key={f.franchiseCode}
                      onClick={() => {
                        setSelectedCinema(f.franchiseCode);
                        if (typeof window !== 'undefined') localStorage.setItem('cc_selected_cinema', f.franchiseCode);
                        setCinemaSelectOpen(false);
                        triggerNotification(`Selected ${f.name}`);
                      }}
                      className="p-2 text-left rounded hover:bg-white/5 text-xs text-amber-300 hover:text-white flex items-center justify-between"
                    >
                      <span className="truncate">{f.name}</span>
                      <span className="text-[9px] text-gray-500 ml-1">{f.franchiseCode}</span>
                    </button>
                  ))}
                  {ConnCloudStore.getCinemas().filter(c => Boolean(c?.cinemaId)).map(c => (
                    <button
                      key={c.cinemaId}
                      onClick={() => { 
                        setSelectedCinema(c.cinemaId); 
                        if (typeof window !== 'undefined') localStorage.setItem('cc_selected_cinema', c.cinemaId);
                        setCinemaSelectOpen(false); 
                        triggerNotification(`Selected ${c.name}`); 
                      }}
                      className="p-2 text-left rounded hover:bg-white/5 text-xs text-gray-300 hover:text-white flex items-center justify-between"
                    >
                      <span>{c.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Date range Switcher */}
            <div className="relative" ref={dateRef}>
              <button 
                onClick={() => setDateSelectOpen(!dateSelectOpen)}
                className="cc-btn cc-btn-outline py-1.5 text-xs flex items-center gap-1.5"
              >
                <i className="fa-solid fa-calendar text-[#f5b041]"></i>
                <span>{selectedDateRange}</span>
                <i className="fa-solid fa-chevron-down text-[10px] text-gray-500"></i>
              </button>
              {dateSelectOpen && (
                <div className="absolute top-full right-0 mt-2 bg-[#111827] border border-white/10 p-1.5 rounded-lg shadow-2xl w-40 z-50 flex flex-col gap-0.5 animate-dropdownFade">
                  {['Today', 'Yesterday', 'Last 7 Days', 'Last 30 Days', 'This Month', 'This Year'].map(range => (
                    <button
                      key={range}
                      onClick={() => { setSelectedDateRange(range); setDateSelectOpen(false); triggerNotification(`Date filter: ${range}`); }}
                      className="p-2 text-left rounded hover:bg-white/5 text-xs text-gray-300 hover:text-white"
                    >
                      {range}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="w-px h-6 bg-white/5 hidden md:block"></div>

            {/* Profile Dropdown */}
            <div className="relative" ref={profileRef}>
              <button 
                onClick={() => setProfileOpen(!profileOpen)}
                className="flex items-center gap-2 hover:bg-white/5 p-1 rounded-lg transition-colors"
              >
                <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-white text-xs ${
                  (currentUser?.cinemaId === 'c5' || selectedCinema === 'c5') ? 'bg-gradient-to-tr from-amber-600 to-amber-500 shadow-md shadow-amber-500/20' : 'bg-blue-600'
                }`}>
                  {currentUser?.initials || (selectedCinema === 'c5' ? 'VS' : 'RP')}
                </div>
                <div className="hidden lg:flex flex-col text-left">
                  <span className="text-xs font-bold text-white leading-tight">
                    {currentUser?.name || (selectedCinema === 'c5' ? 'Vikram Shinde' : 'Rakesh Patel')}
                  </span>
                  <span className="text-[9px] text-gray-400">
                    {currentUser?.role || (selectedCinema === 'c5' ? 'Ahilyanagar Franchise Partner' : 'Franchise Partner')}
                  </span>
                </div>
                <i className="fa-solid fa-chevron-down text-[10px] text-gray-500 hidden lg:block"></i>
              </button>
              {profileOpen && (
                <div className="absolute top-full right-0 mt-2 bg-[#111827] border border-white/10 p-1.5 rounded-lg shadow-2xl w-44 z-50 flex flex-col gap-0.5 animate-dropdownFade">
                  <button onClick={() => { setProfileOpen(false); handleNavClick('/conncloud/settings/profile'); }} className="p-2 text-left rounded hover:bg-white/5 text-xs text-gray-300 hover:text-white flex items-center gap-2">
                    <i className="fa-solid fa-user-circle"></i> Profile Settings
                  </button>
                  <button onClick={() => { setProfileOpen(false); handleNavClick('/conncloud/settings/profile'); }} className="p-2 text-left rounded hover:bg-white/5 text-xs text-gray-300 hover:text-white flex items-center gap-2">
                    <i className="fa-solid fa-building"></i> Cinema Settings
                  </button>
                  <button onClick={handleLogout} className="p-2 text-left rounded hover:bg-red-500/10 text-xs text-red-400 flex items-center gap-2">
                    <i className="fa-solid fa-sign-out-alt"></i> Log Out
                  </button>
                </div>
              )}
            </div>

          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-grow p-6 md:p-8 space-y-6">
          {renderActiveView()}
        </main>

        {/* Footer */}
        <footer className="p-6 border-t border-white/5 text-center text-[10px] text-gray-500 bg-[#07090e]/50">
          ConnCloud Enterprise Cinema Operation System &copy; 2026 Connplex Cinemas Ltd. All rights reserved.
        </footer>
      </div>
    </div>
  );
}
