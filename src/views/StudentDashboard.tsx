import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Card } from 'flowbite-react';
import { 
  User, 
  Fingerprint, 
  BadgeCheck, 
  ClipboardCheck, 
  ShieldCheck,
  GraduationCap,
  History,
  Activity,
  FileText,
  AlertTriangle
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const StudentDashboard: React.FC = () => {
  const { user } = useAuth();
  const profile = user?.profile;
  const navigate = useNavigate();

  const stats = [
    {
      label: "Student ID",
      value: user?.studentId || "—",
      icon: User,
      color: "text-primary-900",
      bg: "bg-primary-50"
    },
    {
      label: "Reference ID",
      value: profile?.GTID || "—",
      icon: Fingerprint,
      color: "text-blue-600",
      bg: "bg-blue-50"
    },
    {
      label: "Current Status",
      value: profile?.status || "—",
      icon: BadgeCheck,
      color: "text-green-600",
      bg: "bg-green-50"
    },
    {
      label: "Academic Program",
      value: profile?.course || "—",
      icon: GraduationCap,
      color: "text-amber-600",
      bg: "bg-amber-50"
    },
  ];

  const quickNav = [
    { label: "My Requirements", icon: ClipboardCheck, desc: "Office & document checklist", to: "/student/requirements" },
    { label: "Permit Slips", icon: FileText, desc: "Request campus slips", to: "#" },
    { label: "Violation Records", icon: AlertTriangle, desc: "Conduct and incidents", to: "#" },
  ];

  return (
    <div className="space-y-12 animate-in fade-in duration-500 max-w-7xl mx-auto pb-20">
      {/* Profile Header */}
      <Card className="border-none shadow-sm overflow-hidden relative p-8 bg-white dark:bg-gray-900">
        <div className="absolute top-0 right-0 p-12 opacity-[0.03] dark:opacity-[0.05] pointer-events-none text-gray-900 dark:text-white">
          <GraduationCap size={160} />
        </div>
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-8 text-left">
          <div className="flex items-center gap-8">
            <div className="h-24 w-24 rounded-3xl bg-primary-900 flex items-center justify-center text-white text-3xl font-black shadow-xl shadow-primary-900/20">
              {user?.profile?.firstName?.[0]}{user?.profile?.lastName?.[0]}
            </div>
            <div className="space-y-2">
              <h2 className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">
                {profile?.firstName} {profile?.lastName}
              </h2>
              <div className="flex flex-wrap gap-3">
                <span className="px-3 py-1 rounded-xl bg-primary-50 dark:bg-primary-900/20 text-[10px] font-black uppercase tracking-widest text-primary-900 dark:text-primary-400 border border-primary-900/10 flex items-center gap-1.5">
                  <ShieldCheck size={12} />
                  Enrolled Student
                </span>
                <span className="px-3 py-1 rounded-xl bg-gray-50 dark:bg-gray-800 text-[10px] font-black uppercase tracking-widest text-gray-500 dark:text-gray-400 border border-gray-100 dark:border-gray-700">
                  Class of 2026
                </span>
              </div>
            </div>
          </div>
          <div className="bg-gray-50 dark:bg-gray-800 px-6 py-4 rounded-2xl border border-gray-100 dark:border-gray-700">
             <div className="flex items-center gap-3">
                <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                <span className="text-[10px] font-black text-gray-900 dark:text-gray-100 uppercase tracking-[0.2em]">Status Updated</span>
             </div>
          </div>
        </div>
      </Card>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 text-left">
        {stats.map((stat) => (
          <Card key={stat.label} className="relative overflow-hidden border-none shadow-sm hover:shadow-md transition-all duration-300 group bg-white dark:bg-gray-900">
            <div className={`absolute top-0 right-0 -mr-4 -mt-4 w-32 h-32 rounded-full ${stat.bg} dark:bg-primary-900/10 opacity-50 group-hover:scale-110 transition-transform duration-500`} />
            <div className="relative z-10 p-4">
              <div className="flex items-center gap-4 mb-4">
                <div className={`p-3 rounded-xl ${stat.bg} dark:bg-primary-900/20`}>
                  <stat.icon className={`h-6 w-6 ${stat.color} dark:text-primary-400`} />
                </div>
                <p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em] leading-none">
                  {stat.label}
                </p>
              </div>
              <p className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight truncate">{stat.value}</p>
            </div>
          </Card>
        ))}
      </div>

      {/* Main Grid: Navigation & System Status */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-10">
        {/* Quick Access */}
        <div className="xl:col-span-2 space-y-6 text-left">
          <h3 className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em] ml-1">Direct Inquiries</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {quickNav.map((nav) => (
              <button
                key={nav.label}
                onClick={() => navigate(nav.to)}
                className="flex flex-col items-start gap-6 p-8 rounded-[2.5rem] bg-white dark:bg-gray-900 border border-transparent hover:border-primary-900/10 dark:hover:border-primary-400/10 shadow-sm hover:shadow-xl transition-all duration-500 group text-left"
              >
                <div className="p-4 rounded-2xl bg-gray-50 dark:bg-gray-800 text-primary-900 dark:text-primary-400 group-hover:bg-primary-900 dark:group-hover:bg-primary-400 group-hover:text-white dark:group-hover:text-black transition-all duration-300">
                  <nav.icon size={28} />
                </div>
                <div className="flex-1 space-y-1">
                  <h4 className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">{nav.label}</h4>
                  <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed">{nav.desc}</p>
                </div>
              </button>
            ))}
          </div>

          <Card className="border-none shadow-sm p-10 flex flex-col items-center justify-center min-h-[280px] text-center space-y-6 bg-white dark:bg-gray-900 rounded-[2.5rem]">
            <div className="p-6 rounded-full bg-gray-50 dark:bg-gray-800 text-gray-200 dark:text-gray-700">
              <History size={64} />
            </div>
            <div className="space-y-2">
              <h3 className="text-xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Academic Records</h3>
              <p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest max-w-sm mx-auto leading-relaxed">
                Semester history and requirements records are currently being updated.
              </p>
            </div>
            <span className="text-[9px] font-black text-gray-400 uppercase tracking-[0.2em] bg-gray-50 dark:bg-gray-800 px-4 py-2 rounded-full">
              System Processing • Read Only
            </span>
          </Card>
        </div>

        {/* System Status (Align with Admin/Org) */}
        <div className="space-y-6 text-left">
          <h3 className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em] ml-1">System Status</h3>
          <Card className="border-none shadow-sm p-8 bg-white dark:bg-gray-900 rounded-[2.5rem]">
            <div className="space-y-8">
              {[
                { title: "Registrar Sync", status: "Active", time: "2m ago", icon: Activity },
                { title: "Financial Portal", status: "Ready", time: "1h ago", icon: Activity },
                { title: "Requirements System", status: "Active", time: "Just now", icon: Activity },
              ].map((item) => (
                <div key={item.title} className="flex items-center justify-between group">
                  <div className="flex items-center gap-4">
                    <div className="h-10 w-10 rounded-xl bg-gray-50 dark:bg-gray-800 flex items-center justify-center text-green-500">
                      <item.icon size={18} />
                    </div>
                    <div>
                      <p className="text-xs font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">{item.title}</p>
                      <p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">{item.time}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 bg-green-50 dark:bg-green-900/20 px-3 py-1 rounded-full">
                    <div className="h-1 w-1 rounded-full bg-green-500 animate-pulse" />
                    <span className="text-[9px] font-black text-green-600 dark:text-green-500 uppercase tracking-[0.2em]">
                      {item.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
            
            <div className="mt-10 pt-8 border-t border-gray-100 dark:border-gray-800 text-center">
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-[0.2em] leading-relaxed">
                System Data Security <br/>Active & Monitored
              </p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default StudentDashboard;
