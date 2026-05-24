import React, { useState, useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import AppNavbar from "../components/Navbar";
import AppSidebar from "../components/Sidebar";

const AuthLayout: React.FC = () => {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const pageTitle =
    location.pathname
      .split("/")
      .filter(Boolean)
      .pop()
      ?.replace(/[-_]/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase()) || "Dashboard";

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
    <div className="bg-gray-50 min-h-screen">
      <AppNavbar />

      <button
        type="button"
        onClick={() => setMobileSidebarOpen(true)}
        className="fixed top-4 left-4 z-50 p-2 rounded-lg bg-white border border-gray-200 shadow-sm text-gray-600 hover:text-gray-900 hover:bg-gray-100 sm:hidden"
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

      <div
        className={`fixed inset-y-0 left-0 z-40 w-64 pt-20 bg-white border-r border-gray-200 transform transition-transform duration-300 ease-in-out sm:translate-x-0 sm:static sm:inset-auto sm:z-auto sm:pt-20 ${
          mobileSidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 sm:hidden">
          <span className="text-sm font-semibold text-gray-700">Navigation</span>
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(false)}
            className="p-1 rounded-md text-gray-500 hover:text-gray-700 hover:bg-gray-100"
            aria-label="Close sidebar"
          >
            <X size={18} />
          </button>
        </div>
        <AppSidebar isCollapsed={sidebarCollapsed} setIsCollapsed={setSidebarCollapsed} />
      </div>

      <main
        className={`p-4 pt-20 transition-all duration-300 ${
          sidebarCollapsed ? "sm:ml-20" : "sm:ml-64"
        }`}
      >
        <div className="p-4 mt-4">
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-gray-900">{pageTitle}</h1>
            <p className="mt-1 text-sm text-gray-500">
              Welcome back, <span className="font-semibold text-primary-900">{displayName}</span>
            </p>
          </div>
          <Outlet />
        </div>
      </main>

      <footer
        className={`p-4 bg-white border-t border-gray-200 shadow md:flex md:items-center md:justify-between md:p-6 transition-all duration-300 ${
          sidebarCollapsed ? "sm:pl-20" : "sm:pl-72"
        }`}
      >
        <span className="text-sm text-gray-500 sm:text-center">
          © 2026{" "}
          <a href="#" className="hover:underline">
            OMSC Sync™
          </a>
          . Occidental Mindoro State College.
        </span>
        <ul className="flex flex-wrap items-center mt-3 text-sm font-medium text-gray-500 sm:mt-0">
          <li>
            <a href="#" className="hover:underline me-4 md:me-6">
              Privacy Policy
            </a>
          </li>
          <li>
            <a href="#" className="hover:underline me-4 md:me-6">
              Terms of Service
            </a>
          </li>
          <li>
            <a href="#" className="hover:underline">
              Contact
            </a>
          </li>
        </ul>
      </footer>
    </div>
  );
};

export default AuthLayout;
