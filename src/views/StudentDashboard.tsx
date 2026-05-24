import React from 'react';
import { Card } from 'flowbite-react';
import { User, Fingerprint, BadgeCheck, Building, CalendarDays } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const StudentDashboard: React.FC = () => {
  const { user } = useAuth();
  const profile = user?.profile;

  const stats = [
    {
      label: "Account ID",
      value: user?.accountId || "—",
      icon: User,
      color: "text-primary-900",
      bg: "bg-primary-50"
    },
    {
      label: "Institutional ID",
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
      label: "Department",
      value: profile?.department || "—",
      icon: Building,
      color: "text-amber-600",
      bg: "bg-amber-50"
    },
  ];

  return (
    <div className="space-y-12 animate-in fade-in duration-500">
      {/* Profile Header */}
      <Card className="border-none shadow-sm overflow-hidden relative p-8 bg-white dark:bg-gray-900">
        <div className="absolute top-0 right-0 p-12 opacity-[0.03] dark:opacity-[0.05] pointer-events-none text-gray-900 dark:text-white">
          <User size={160} />
        </div>
        <div className="relative z-10 flex flex-col md:flex-row md:items-center gap-8">
          <div className="h-24 w-24 rounded-3xl bg-primary-900 flex items-center justify-center text-white text-3xl font-black shadow-xl shadow-primary-900/20">
            {user?.profile?.firstName?.[0]}{user?.profile?.lastName?.[0]}
          </div>
          <div className="space-y-2">
            <h2 className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">
              {profile?.firstName} {profile?.lastName}
            </h2>
            <div className="flex flex-wrap gap-3">
              <span className="px-3 py-1 rounded-xl bg-primary-50 dark:bg-primary-900/20 text-[10px] font-black uppercase tracking-widest text-primary-900 dark:text-primary-400 border border-primary-900/10">
                Verified Student
              </span>
              <span className="px-3 py-1 rounded-xl bg-gray-50 dark:bg-gray-800 text-[10px] font-black uppercase tracking-widest text-gray-500 dark:text-gray-400 border border-gray-100 dark:border-gray-700">
                Class of 2026
              </span>
            </div>
          </div>
        </div>
      </Card>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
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

      {/* Announcements / Upcoming Section */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-12">
        <Card className="xl:col-span-2 border-none shadow-sm p-10 flex flex-col items-center justify-center min-h-[300px] text-center space-y-6 bg-white dark:bg-gray-900">
          <div className="p-6 rounded-full bg-gray-50 dark:bg-gray-800 text-gray-200 dark:text-gray-700">
            <CalendarDays size={64} />
          </div>
          <div>
            <h3 className="text-xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Academic Timeline</h3>
            <p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-2 max-w-sm mx-auto leading-relaxed">
              Course schedules, grade reports, and enrollment milestones are currently being synchronized.
            </p>
          </div>
          <button className="px-8 py-3 rounded-2xl bg-gray-50 dark:bg-gray-800 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-600 cursor-not-allowed">
            System Synchronizing...
          </button>
        </Card>

        <Card className="border-none shadow-sm p-8 bg-white dark:bg-gray-900">
          <h3 className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight mb-8">System Pulse</h3>
          <div className="space-y-8">
            {[
              { title: "Registrar Sync", status: "Active", time: "2m ago" },
              { title: "Financial Portal", status: "Operational", time: "1h ago" },
              { title: "Clearance Engine", status: "Active", time: "Just now" },
            ].map((item) => (
              <div key={item.title} className="flex items-center justify-between group">
                <div className="flex items-center gap-4">
                  <div className="h-2 w-2 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)] dark:shadow-[0_0_12px_rgba(34,197,94,0.4)]" />
                  <div>
                    <p className="text-xs font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">{item.title}</p>
                    <p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">{item.time}</p>
                  </div>
                </div>
                <span className="text-[9px] font-black text-green-600 dark:text-green-500 uppercase tracking-[0.2em] bg-green-50 dark:bg-green-900/20 px-2 py-0.5 rounded-lg">
                  {item.status}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};

export default StudentDashboard;
