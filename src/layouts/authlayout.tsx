import React, { useState, useEffect } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { Menu, X, Bell, Search as SearchIcon, Settings, User } from "lucide-react";
import { useAuth } from "../context/AuthContext";

import AppSidebar from "../components/Sidebar";
import LegalModal from "../components/shared/LegalModal";
// No real notifications endpoint; using empty list as placeholder
type MockNotification = { id: string; color: string; icon: React.FC<{ size: number }>; title: string; desc: string; time: string };
const MOCK_NOTIFICATIONS: MockNotification[] = []; // placeholder for future API integration

const AuthLayout: React.FC = () => {
  const { user, isLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [showLegalModal, setShowLegalModal] = useState(false);
  const [legalTab, setLegalTab] = useState<"privacy" | "tos">("privacy");

  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const notificationCount = MOCK_NOTIFICATIONS.length;

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      const query = searchQuery.trim().toLowerCase();
      const routeMap: Record<string, string> = {
        dashboard: '/student',
        students: '/student',
        requirements: '/org/requirements',
        events: '/student/calendar',
        calendar: '/student/calendar',
        report: '/admin/report',
        settings: '/settings',
        profile: '/profile',
      };
      const target = routeMap[query] || Object.entries(routeMap).find(([k]) => k.includes(query))?.[1];
      if (target) {
        navigate(target);
        setShowSearch(false);
      } else {
        // simple fallback UI
        alert('No matching page found');
      }
    }
  };
  const [showSearch, setShowSearch] = useState(false);

  // The "Welcome back" greeting shows once per login session: on the first
  // page the user lands on after signing in. A sessionStorage marker flips it
  // off for the rest of the session (survives navigation & refresh) and is
  // cleared on sign-out.
  const [welcomed, setWelcomed] = useState<boolean>(() => !!sessionStorage.getItem("omscsync_welcomed"));

  useEffect(() => {
    if (user && !welcomed) {
      sessionStorage.setItem("omscsync_welcomed", "1");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setWelcomed(true);
    }
  }, [user, welcomed]);

  const { logout } = useAuth();

  const rawTitle = location.pathname.split("/").filter(Boolean).pop() || "Dashboard";
  const pageTitle = location.pathname === "/org"
    ? "Dashboard"
    : location.pathname === "/student"
      ? "Dashboard"
      : /^\/(admin|org)\/students\/[^/]+$/.test(location.pathname)
        ? "Student Profile Viewer"
        : rawTitle
          .replace(/[-_]/g, " ")
          .replace(/\b\w/g, (c) => c.toUpperCase());

  const displayName = user?.profile.firstName || user?.profile.orgName || "User";

  const renderSearchPanel = (position: string) => (
    <div className={`${position} w-[calc(100vw-2rem)] sm:w-[480px] max-w-[480px] bg-white dark:bg-gray-900 rounded-3xl sm:rounded-4xl shadow-2xl border border-gray-100 dark:border-gray-800 p-4 z-50 animate-in fade-in zoom-in-95 duration-200`}>
      <div className="relative">
        <SearchIcon className="absolute left-4 sm:left-5 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
        <input
          autoFocus
          placeholder="Search for requirements, events, or files..."
          className="w-full pl-11 sm:pl-14 pr-4 sm:pr-6 py-3 sm:py-4 bg-gray-50 dark:bg-gray-800 border-none rounded-xl sm:rounded-2xl text-sm font-bold text-gray-900 dark:text-gray-100 placeholder-gray-400 focus:ring-2 focus:ring-primary-900/10"
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          onKeyDown={handleSearchKeyDown}
        />
      </div>
    </div>
  );

  const renderNotificationsPanel = (position: string) => (
    <div className={`${position} w-[calc(100vw-2rem)] sm:w-80 max-w-sm bg-white dark:bg-gray-900 rounded-3xl sm:rounded-[2.5rem] shadow-2xl border border-gray-100 dark:border-gray-800 overflow-hidden z-50 animate-in fade-in slide-in-from-top-4 duration-200`}>
      <div className="p-6 border-b border-gray-50 dark:border-gray-800 flex items-center justify-between text-left">
        <h3 className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Notifications</h3>
        <button className="text-[10px] font-black text-primary-900 dark:text-primary-400 uppercase tracking-widest hover:underline">Mark all read</button>
      </div>
      <div className="max-h-96 overflow-y-auto">
        {MOCK_NOTIFICATIONS.map((n) => (
          <div key={n.id} className="p-6 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors cursor-pointer border-b border-gray-50 dark:border-gray-800 last:border-0 text-left">
            <div className="flex gap-4">
              <div className={`mt-1 p-2 rounded-lg bg-gray-50 dark:bg-gray-900 ${n.color}`}>
                <n.icon size={16} />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">{n.title}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">{n.desc}</p>
                <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest pt-1">{n.time}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
      <button className="w-full p-4 bg-gray-50 dark:bg-gray-800/50 text-[10px] font-black text-gray-400 uppercase tracking-widest hover:text-primary-900 transition-colors">
        View All Activity
      </button>
    </div>
  );

  const renderUserMenuPanel = (position: string) => (
    <div className={`${position} w-64 bg-white dark:bg-gray-900 rounded-3xl sm:rounded-[2.5rem] shadow-2xl border border-gray-100 dark:border-gray-800 p-4 z-50 animate-in fade-in slide-in-from-top-4 duration-200 text-left`}>
      <div className="p-4 mb-2">
        <p className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">{displayName}</p>
        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-1">{user?.role}</p>
      </div>
      <div className="space-y-1">
        <button
          onClick={() => { navigate('/profile'); setShowUserMenu(false); }}
          className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest text-gray-500 hover:text-primary-900 hover:bg-primary-50 dark:hover:bg-primary-900/10 transition-all cursor-pointer"
        >
          <User size={14} /> Profile
        </button>
        <button
          onClick={() => { navigate('/settings'); setShowUserMenu(false); }}
          className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest text-gray-500 hover:text-primary-900 hover:bg-primary-50 dark:hover:bg-primary-900/10 transition-all cursor-pointer"
        >
          <Settings size={14} /> Settings
        </button>
        <button
          onClick={() => { sessionStorage.removeItem("omscsync_welcomed"); logout(); navigate('/login'); }}
          className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest text-red-500 hover:bg-red-50 dark:hover:bg-red-900/10 transition-all cursor-pointer"
        >
          <X size={14} /> Sign Out
        </button>
      </div>
    </div>
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMobileSidebarOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileSidebarOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileSidebarOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileSidebarOpen]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-primary-900 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium text-gray-500">Loading...</p>
        </div>
      </div>
    );
  }

  // Guard: ProtectedRoute handles redirect if not authenticated
  if (!user) return null;

  return (
    <div className="bg-gray-50 dark:bg-gray-950 min-h-screen flex flex-row overflow-hidden transition-colors duration-300">
      {/* Sidebar Container (Desktop slot) */}
      <div
        className={`hidden sm:block shrink-0 transition-all duration-300 ease-in-out border-r border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 ${sidebarCollapsed ? "w-20" : "w-64"
          }`}
      >
        <AppSidebar isCollapsed={sidebarCollapsed} setIsCollapsed={setSidebarCollapsed} />
      </div>

      {/* Mobile Sidebar (Fixed Overlay + Backdrop) */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-xs transition-opacity sm:hidden"
          onClick={() => setMobileSidebarOpen(false)}
          aria-hidden="true"
        />
      )}
      <div
        className={`fixed inset-y-0 left-0 z-[70] w-72 bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800 shadow-2xl transform transition-transform duration-300 ease-in-out sm:hidden flex flex-col ${
          mobileSidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <AppSidebar
          isCollapsed={false}
          setIsCollapsed={() => {}}
          isMobile={true}
          onCloseMobile={() => setMobileSidebarOpen(false)}
        />
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-y-auto relative">
        {/* Mobile Header Bar */}
        <header className="sticky top-0 z-50 flex items-center justify-between px-4 py-3 bg-white/95 dark:bg-gray-900/95 backdrop-blur-md border-b border-gray-200 dark:border-gray-800 sm:hidden">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="p-2 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors focus:outline-none"
              aria-label="Open sidebar menu"
            >
              <Menu size={20} />
            </button>
            <div className="flex items-center gap-2">
              <img src="/logo.png" alt="OMSC" className="h-6 w-6 rounded-full" />
              <span className="font-extrabold text-sm tracking-tight text-gray-900 dark:text-gray-100">
                OMSC <span className="text-primary-900 dark:text-primary-400">Sync</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 relative">
            {/* Search Action Mobile */}
            <button 
              onClick={() => { setShowSearch(!showSearch); setShowNotifications(false); setShowUserMenu(false); }}
              className={`p-2 rounded-xl border transition-all ${
                showSearch 
                ? "bg-primary-900 text-white border-primary-900" 
                : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 text-gray-500 hover:text-primary-900"
              }`}
              aria-label="Search"
            >
              <SearchIcon size={18} />
            </button>

            {/* Notifications Action Mobile */}
            <button 
              onClick={() => { setShowNotifications(!showNotifications); setShowUserMenu(false); setShowSearch(false); }}
              className={`p-2 rounded-xl border transition-all relative ${
                showNotifications 
                ? "bg-primary-900 text-white border-primary-900" 
                : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 text-gray-500 hover:text-primary-900"
              }`}
              aria-label="Notifications"
            >
              <Bell size={18} />
              <span className="absolute top-1.5 right-1.5 h-2 w-2 bg-red-500 rounded-full animate-pulse" />
            </button>

            {/* User Menu Avatar Mobile */}
            <button
              onClick={() => { setShowUserMenu(!showUserMenu); setShowNotifications(false); setShowSearch(false); }}
              className="h-8 w-8 rounded-xl bg-primary-900 flex items-center justify-center text-white font-bold text-xs shadow-sm"
              aria-label="User Menu"
            >
              {displayName[0]}
            </button>
          </div>
        </header>

        {/* Mobile Dropdowns (anchor below the mobile header) */}
        <div className="sm:hidden">
          {showSearch && renderSearchPanel("fixed top-16 right-4 z-40")}
          {showNotifications && renderNotificationsPanel("fixed top-16 right-4 z-40")}
          {showUserMenu && renderUserMenuPanel("fixed top-16 right-4 z-40")}
        </div>

        <main className="flex-1 p-4 sm:p-6 md:p-10 lg:p-16">
          <div className="max-w-7xl mx-auto">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 md:gap-6 mb-6 sm:mb-8 lg:mb-12">
              <div className="text-left">
                <h1 className="text-2xl md:text-3xl lg:text-4xl font-extrabold text-gray-900 dark:text-gray-100 tracking-tight">{pageTitle}</h1>
                {!welcomed && (
                  <p className="mt-2 sm:mt-3 text-sm sm:text-base md:text-lg text-gray-500 dark:text-gray-400">
                    Welcome back, <span className="font-semibold text-primary-900 dark:text-primary-400">{displayName}</span>
                  </p>
                )}
              </div>

              {/* Desktop Header Actions: Search & Notifications */}
              <div className="hidden sm:flex items-center gap-4 self-end md:self-auto relative z-50">
                {/* Search Action */}
                <div className="relative">
                  <button 
                    onClick={() => { setShowSearch(!showSearch); setShowNotifications(false); setShowUserMenu(false); }}
                    className={`p-3 rounded-2xl border transition-all shadow-sm group ${
                      showSearch 
                      ? "bg-primary-900 text-white border-primary-900" 
                      : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 text-gray-400 hover:text-primary-900"
                    }`}
                  >
                    <SearchIcon size={20} className="group-hover:scale-110 transition-transform" />
                  </button>
                  {showSearch && renderSearchPanel("absolute right-0 top-[calc(100%+0.75rem)]")}
                </div>

                {/* Notifications Action */}
                <div className="relative">
                  <button
                    onClick={() => { setShowNotifications(!showNotifications); setShowUserMenu(false); setShowSearch(false); }}
                    className={`p-3 rounded-2xl border transition-all shadow-sm group relative ${
                      showNotifications
                      ? "bg-primary-900 text-white border-primary-900"
                      : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 text-gray-400 hover:text-primary-900"
                    }`}
                  >
                    <Bell size={20} className="group-hover:scale-110 transition-transform" />
                    {notificationCount > 0 && (
                      <span className="absolute top-2 right-2 h-2.5 w-2.5 bg-red-500 border-2 border-white dark:border-gray-900 rounded-full animate-pulse" />
                    )}
                  </button>
                  {showNotifications && renderNotificationsPanel("absolute right-0 top-[calc(100%+0.75rem)]")}
                </div>

                <div className="h-10 w-px bg-gray-200 dark:bg-gray-800 mx-2 hidden md:block" />
                
                {/* User Menu Action */}
                <div className="relative">
                  <button 
                    onClick={() => { setShowUserMenu(!showUserMenu); setShowNotifications(false); setShowSearch(false); }}
                    className="hidden md:flex items-center gap-3 pl-2 group"
                  >
                    <div className="h-10 w-10 rounded-xl bg-primary-900 flex items-center justify-center text-white font-black text-xs group-hover:scale-105 transition-transform shadow-lg shadow-primary-900/20">
                      {displayName[0]}
                    </div>
                  </button>
                  {showUserMenu && renderUserMenuPanel("absolute right-0 top-[calc(100%+0.75rem)]")}
                </div>
              </div>
            </div>
            <Outlet />
          </div>
        </main>

        <footer className="p-6 md:p-10 bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800 shadow-sm mt-auto">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <span className="text-sm text-gray-500 dark:text-gray-400 text-center md:text-left">
              © 2026{" "}
              <a href="#" className="hover:underline font-medium text-primary-900 dark:text-primary-400">
                OMSC Sync
              </a>
              . Occidental Mindoro State College.
            </span>
            <ul className="flex flex-wrap items-center justify-center md:justify-end gap-4 text-sm font-medium text-gray-500 dark:text-gray-400">
              <li>
                <button
                  onClick={() => { setLegalTab("privacy"); setShowLegalModal(true); }}
                  className="hover:text-primary-900 dark:hover:text-primary-400 transition-colors"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  onClick={() => { setLegalTab("tos"); setShowLegalModal(true); }}
                  className="hover:text-primary-900 dark:hover:text-primary-400 transition-colors"
                >
                  Terms of Service
                </button>
              </li>
              <li>
                <button
                  onClick={() => navigate('/contact')}
                  className="hover:text-primary-900 dark:hover:text-primary-400 transition-colors"
                >
                  Contact
                </button>
              </li>
            </ul>
          </div>
        </footer>
      </div>

      <LegalModal
        show={showLegalModal}
        onClose={() => setShowLegalModal(false)}
        initialTab={legalTab}
      />
    </div>
  );
};

export default AuthLayout;
