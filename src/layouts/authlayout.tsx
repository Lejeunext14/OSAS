import React, { useState, useEffect } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { Menu, X, Bell, Search as SearchIcon } from "lucide-react";
import { useAuth } from "../context/AuthContext";

import AppSidebar from "../components/Sidebar";
import LegalModal from "../components/shared/LegalModal";

const AuthLayout: React.FC = () => {
  const { user, isLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [showLegalModal, setShowLegalModal] = useState(false);
  const [legalTab, setLegalTab] = useState<"privacy" | "tos">("privacy");

  const rawTitle = location.pathname.split("/").filter(Boolean).pop() || "Dashboard";
  const pageTitle = location.pathname === "/org" 
    ? "Dashboard, Org" 
    : location.pathname === "/student"
    ? "Dashboard, Student"
    : rawTitle
      .replace(/[-_]/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());


  const displayName = user?.profile.firstName || user?.profile.orgName || "User";

useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMobileSidebarOpen(false);
}, [location.pathname]);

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
        className={`hidden sm:block flex-shrink-0 transition-all duration-300 ease-in-out border-r border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 ${
          sidebarCollapsed ? "w-20" : "w-64"
        }`}
      >
        <AppSidebar isCollapsed={sidebarCollapsed} setIsCollapsed={setSidebarCollapsed} />
      </div>

      {/* Mobile Sidebar (Fixed Overlay) */}
      <div
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800 transform transition-transform duration-300 ease-in-out sm:hidden ${
          mobileSidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 dark:border-gray-800">
          <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">Navigation</span>
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(false)}
            className="p-1 rounded-md text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
            aria-label="Close sidebar"
          >
            <X size={18} />
          </button>
        </div>
        <AppSidebar isCollapsed={false} setIsCollapsed={() => {}} />
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-y-auto relative">
        <button
          type="button"
          onClick={() => setMobileSidebarOpen(true)}
          className="fixed top-4 left-4 z-50 p-2 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 shadow-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-800 sm:hidden"
          aria-label="Open sidebar"
        >
          <Menu size={20} />
        </button>
{mobileSidebarOpen && (
  <div
    className="fixed inset-0 z-30 bg-black/40 sm:hidden"
    onClick={() => setMobileSidebarOpen(false)}
  />
)}
        ...
                <main className="flex-1 p-6 md:p-10 lg:p-16">
                  <div className="max-w-7xl mx-auto">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12">
                      <div className="text-left">
                        <h1 className="text-4xl font-extrabold text-gray-900 dark:text-gray-100 tracking-tight">{pageTitle}</h1>
                        <p className="mt-3 text-lg text-gray-500 dark:text-gray-400">
                          Welcome back, <span className="font-semibold text-primary-900 dark:text-primary-400">{displayName}</span>
                        </p>
                      </div>

                      {/* Header Actions: Search & Notifications */}
                      <div className="flex items-center gap-4 self-end md:self-auto">
                        <button className="p-3 rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 text-gray-400 hover:text-primary-900 transition-all shadow-sm group">
                          <SearchIcon size={20} className="group-hover:scale-110 transition-transform" />
                        </button>
                        <button className="p-3 rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 text-gray-400 hover:text-primary-900 transition-all shadow-sm group relative">
                          <Bell size={20} className="group-hover:scale-110 transition-transform" />
                          <span className="absolute top-2 right-2 h-2.5 w-2.5 bg-red-500 border-2 border-white dark:border-gray-900 rounded-full animate-pulse" />
                        </button>
                        <div className="h-10 w-px bg-gray-200 dark:bg-gray-800 mx-2 hidden md:block" />
                        <button className="hidden md:flex items-center gap-3 pl-2 group">
                          <div className="h-10 w-10 rounded-xl bg-primary-900 flex items-center justify-center text-white font-black text-xs group-hover:scale-105 transition-transform">
                            {displayName[0]}
                          </div>
                        </button>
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
