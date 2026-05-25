import React, { useState } from 'react';
import { Card, Button, Label, TextInput } from 'flowbite-react';
import { 
  Lock, 
  Bell, 
  Download, 
  Sun, 
  Moon, 
  Monitor, 
  Check, 
  ShieldCheck, 
  Smartphone,
  Mail,
  ArrowRight,
  Eye,
  EyeOff,
  FileText
} from 'lucide-react';
import { useTheme, type Theme } from '../context/ThemeContext';
import CustomModal from '../components/shared/CustomModal';

const Settings: React.FC = () => {
  const { theme, setTheme } = useTheme();
  
  // Modal States
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [showNotificationModal, setShowNotificationModal] = useState(false);
  const [showSecurityModal, setShowSecurityModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);

  // Form States
  const [showPassword, setShowPassword] = useState(false);
  const [notifs, setNotifs] = useState({
    email: true,
    browser: false,
    security: true,
    updates: false
  });

  const CustomSwitch = ({ checked, onChange }: { checked: boolean; onChange: () => void }) => (
    <button
      onClick={onChange}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary-900 focus:ring-offset-2 ${
        checked ? 'bg-primary-900' : 'bg-gray-200 dark:bg-gray-700'
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  );

  const labelClass = "text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500 ml-1";
  const inputClass = "[&>div>input]:rounded-2xl [&>div>input]:border-gray-100 [&>div>input]:bg-gray-50/50 [&>div>input]:p-4 [&>div>input]:text-sm [&>div>input]:font-bold dark:[&>div>input]:bg-gray-800/50 dark:[&>div>input]:border-gray-700 dark:[&>div>input]:text-gray-100 dark:[&>div>input]:placeholder-gray-500";

  return (
    <div className="space-y-12 animate-in fade-in duration-500 max-w-6xl mx-auto">
      {/* Header */}
      <div className="text-left space-y-2">
        <h1 className="text-4xl font-black text-gray-900 dark:text-gray-100 tracking-tighter uppercase">Settings</h1>
        <p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Personalize your system and security preferences</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
        {/* Left Column: Appearance */}
        <div className="lg:col-span-1 space-y-10">
          <Card className="border-none shadow-sm overflow-hidden p-8 bg-white dark:bg-gray-900">
            <div className="flex items-center gap-3 mb-8">
              <Sun className="h-5 w-5 text-primary-900 dark:text-primary-400" />
              <h2 className="text-xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Interface</h2>
            </div>
            <div className="space-y-4">
              {[
                { id: 'light', label: 'Light Mode', icon: Sun },
                { id: 'dark', label: 'Dark Mode', icon: Moon },
                { id: 'system', label: 'System Pref', icon: Monitor },
              ].map((item) => (
                <button
                  key={item.id}
                  onClick={() => setTheme(item.id as Theme)}
                  className={`w-full flex items-center justify-between p-6 rounded-2xl border-2 transition-all duration-300 group ${
                    theme === item.id 
                      ? 'border-primary-900 dark:border-primary-400 bg-primary-50/50 dark:bg-primary-900/10' 
                      : 'border-transparent bg-gray-50/50 dark:bg-gray-800/30 hover:border-gray-200 dark:hover:border-gray-700'
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <div className={`p-2.5 rounded-xl ${theme === item.id ? 'bg-white dark:bg-gray-800 shadow-sm' : ''}`}>
                      <item.icon className={`h-5 w-5 ${theme === item.id ? 'text-primary-900 dark:text-primary-400' : 'text-gray-400'}`} />
                    </div>
                    <span className={`text-xs font-black uppercase tracking-widest ${theme === item.id ? 'text-gray-900 dark:text-gray-100' : 'text-gray-400 dark:text-gray-500'}`}>
                      {item.label}
                    </span>
                  </div>
                  {theme === item.id && <Check size={16} className="text-primary-900 dark:text-primary-400" />}
                </button>
              ))}
            </div>
          </Card>
        </div>

        {/* Right Column: Categories */}
        <div className="lg:col-span-2 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-left">
            {/* Password */}
            <button 
              onClick={() => setShowPasswordModal(true)}
              className="flex flex-col p-8 rounded-[2rem] bg-white dark:bg-gray-900 border border-transparent hover:border-primary-900/10 dark:hover:border-primary-400/10 shadow-sm hover:shadow-xl transition-all duration-300 group"
            >
              <div className="p-4 rounded-2xl bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400 w-fit mb-6 group-hover:scale-110 transition-transform">
                <Lock size={28} />
              </div>
              <h3 className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight mb-2">Password</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed mb-6">Update your institutional account credentials.</p>
              <div className="mt-auto flex items-center gap-2 text-[10px] font-black text-primary-900 dark:text-primary-400 uppercase tracking-[0.2em] group-hover:gap-4 transition-all">
                Change Now <ArrowRight size={14} />
              </div>
            </button>

            {/* Notifications */}
            <button 
              onClick={() => setShowNotificationModal(true)}
              className="flex flex-col p-8 rounded-[2rem] bg-white dark:bg-gray-900 border border-transparent hover:border-green-600/10 dark:hover:border-green-400/10 shadow-sm hover:shadow-xl transition-all duration-300 group text-left"
            >
              <div className="p-4 rounded-2xl bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 w-fit mb-6 group-hover:scale-110 transition-transform">
                <Bell size={28} />
              </div>
              <h3 className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight mb-2">Notifications</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed mb-6">Control how you receive system alerts and news.</p>
              <div className="mt-auto flex items-center gap-2 text-[10px] font-black text-green-600 dark:text-green-400 uppercase tracking-[0.2em] group-hover:gap-4 transition-all">
                Manage Alerts <ArrowRight size={14} />
              </div>
            </button>

            {/* Security */}
            <button 
              onClick={() => setShowSecurityModal(true)}
              className="flex flex-col p-8 rounded-[2rem] bg-white dark:bg-gray-900 border border-transparent hover:border-amber-600/10 dark:hover:border-amber-400/10 shadow-sm hover:shadow-xl transition-all duration-300 group text-left"
            >
              <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-500 w-fit mb-6 group-hover:scale-110 transition-transform">
                <ShieldCheck size={28} />
              </div>
              <h3 className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight mb-2">Two-Factor Auth</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed mb-6">Secure your access with biometric or SMS verification.</p>
              <div className="mt-auto flex items-center gap-2 text-[10px] font-black text-amber-600 dark:text-amber-400 uppercase tracking-[0.2em] group-hover:gap-4 transition-all">
                Setup Secure <ArrowRight size={14} />
              </div>
            </button>

            {/* Data Export */}
            <button 
              onClick={() => setShowExportModal(true)}
              className="flex flex-col p-8 rounded-[2rem] bg-white dark:bg-gray-900 border border-transparent hover:border-gray-900/10 dark:hover:border-gray-400/10 shadow-sm hover:shadow-xl transition-all duration-300 group text-left"
            >
              <div className="p-4 rounded-2xl bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-400 w-fit mb-6 group-hover:scale-110 transition-transform">
                <Download size={28} />
              </div>
              <h3 className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight mb-2">Personal Data</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed mb-6">Export your full activity log and institutional record.</p>
              <div className="mt-auto flex items-center gap-2 text-[10px] font-black text-gray-600 dark:text-gray-400 uppercase tracking-[0.2em] group-hover:gap-4 transition-all">
                Export Data <ArrowRight size={14} />
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Modals */}
      
      {/* Password Modal */}
      <CustomModal
        show={showPasswordModal}
        onClose={() => setShowPasswordModal(false)}
        title="Security Access"
        subtitle="Credentials Management"
        icon={Lock}
      >
        <div className="space-y-8">
          <div className="space-y-6">
            <div className="space-y-3">
              <Label className={labelClass}>Current Password</Label>
              <TextInput type="password" placeholder="••••••••" className={inputClass} />
            </div>
            <div className="space-y-3">
              <Label className={labelClass}>New Password</Label>
              <div className="relative">
                <TextInput type={showPassword ? "text" : "password"} placeholder="Enter strong password" className={inputClass} />
                <button 
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-6 flex items-center text-gray-400 hover:text-gray-900 dark:hover:text-gray-100"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>
            <div className="space-y-3">
              <Label className={labelClass}>Confirm New Password</Label>
              <TextInput type="password" placeholder="Confirm strong password" className={inputClass} />
            </div>
          </div>
          <Button className="w-full bg-primary-900 hover:bg-black rounded-2xl uppercase text-[10px] font-black tracking-widest h-14" onClick={() => setShowPasswordModal(false)}>
            Update Credentials
          </Button>
        </div>
      </CustomModal>

      {/* Notification Modal */}
      <CustomModal
        show={showNotificationModal}
        onClose={() => setShowNotificationModal(false)}
        title="Preferences"
        subtitle="Communication Channels"
        icon={Bell}
        iconColor="text-green-600"
      >
        <div className="space-y-8">
          <div className="divide-y divide-gray-50 dark:divide-gray-800">
            {[
              { id: 'email', label: 'Email Notifications', desc: 'Receive clearance updates via email' },
              { id: 'browser', label: 'Push Notifications', desc: 'Desktop alerts for urgent reviews' },
              { id: 'security', label: 'Security Alerts', desc: 'Alerts for logins from new devices' },
              { id: 'updates', label: 'System Updates', desc: 'News about OMSC Sync platform' },
            ].map((item) => (
              <div key={item.id} className="py-6 flex items-center justify-between first:pt-0 last:pb-0">
                <div className="space-y-1">
                  <p className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">{item.label}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">{item.desc}</p>
                </div>
                <CustomSwitch 
                  checked={notifs[item.id as keyof typeof notifs]} 
                  onChange={() => setNotifs({...notifs, [item.id]: !notifs[item.id as keyof typeof notifs]})} 
                />
              </div>
            ))}
          </div>
          <Button className="w-full bg-green-600 hover:bg-green-700 rounded-2xl uppercase text-[10px] font-black tracking-widest h-14" onClick={() => setShowNotificationModal(false)}>
            Save Preferences
          </Button>
        </div>
      </CustomModal>

      {/* 2FA Modal */}
      <CustomModal
        show={showSecurityModal}
        onClose={() => setShowSecurityModal(false)}
        title="Multi-Factor Auth"
        subtitle="Enhanced Access Protection"
        icon={ShieldCheck}
        iconColor="text-amber-600"
      >
        <div className="space-y-10">
          <div className="p-6 rounded-3xl bg-amber-50 dark:bg-amber-900/10 border border-amber-100 dark:border-amber-900/20">
            <p className="text-sm text-amber-700 dark:text-amber-500 leading-relaxed font-bold">
              Adding a second layer of security ensures that only you can access your institutional account.
            </p>
          </div>
          <div className="space-y-4">
            <button className="w-full flex items-center justify-between p-6 rounded-2xl bg-gray-50 dark:bg-gray-800 hover:bg-white dark:hover:bg-gray-700 border border-transparent hover:border-amber-600/30 transition-all group shadow-sm">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-xl bg-white dark:bg-gray-900 text-amber-600">
                  <Smartphone size={20} />
                </div>
                <div className="text-left">
                  <p className="text-xs font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Authenticator App</p>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Recommended</p>
                </div>
              </div>
              <ArrowRight size={16} className="text-gray-300 group-hover:text-amber-600 transition-colors" />
            </button>
            <button className="w-full flex items-center justify-between p-6 rounded-2xl bg-gray-50 dark:bg-gray-800 hover:bg-white dark:hover:bg-gray-700 border border-transparent hover:border-amber-600/30 transition-all group shadow-sm">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-xl bg-white dark:bg-gray-900 text-amber-600">
                  <Mail size={20} />
                </div>
                <div className="text-left">
                  <p className="text-xs font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Email Verification</p>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Standard</p>
                </div>
              </div>
              <ArrowRight size={16} className="text-gray-300 group-hover:text-amber-600 transition-colors" />
            </button>
          </div>
        </div>
      </CustomModal>

      {/* Export Modal */}
      <CustomModal
        show={showExportModal}
        onClose={() => setShowExportModal(false)}
        title="Privacy & Data"
        subtitle="Information Portability"
        icon={Download}
      >
        <div className="space-y-8 text-center">
          <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed px-4">
            Request a comprehensive archive of your institutional data, including clearance history, profile metadata, and activity logs.
          </p>
          <div className="grid grid-cols-2 gap-4">
            <button 
              className="p-8 rounded-[2rem] border-2 border-gray-100 dark:border-gray-800 hover:border-primary-900 transition-all group bg-white dark:bg-gray-900"
              onClick={() => setShowExportModal(false)}
            >
              <FileText className="h-10 w-10 mx-auto mb-4 text-gray-400 group-hover:text-primary-900 dark:group-hover:text-primary-400 transition-colors" />
              <p className="text-[10px] font-black uppercase tracking-widest text-gray-600 dark:text-gray-300">JSON Archive</p>
            </button>
            <button 
              className="p-8 rounded-[2rem] border-2 border-gray-100 dark:border-gray-800 hover:border-primary-900 transition-all group bg-white dark:bg-gray-900"
              onClick={() => setShowExportModal(false)}
            >
              <Download className="h-10 w-10 mx-auto mb-4 text-gray-400 group-hover:text-primary-900 dark:group-hover:text-primary-400 transition-colors" />
              <p className="text-[10px] font-black uppercase tracking-widest text-gray-600 dark:text-gray-300">CSV Spreadsheet</p>
            </button>
          </div>
          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-[0.2em] pt-4">
            Processing may take up to 24 hours
          </p>
        </div>
      </CustomModal>
    </div>
  );
};

export default Settings;
