# OMSCSync Dark Mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Apply comprehensive dark mode support to existing React components using Tailwind v4 standards and surgical updates.

**Architecture:** Add `dark:` variant classes to existing UI structures. Follow high-impact modern aesthetic used in `AdminOverview`. Ensure smooth transitions and correct contrast ratios for accessibility.

**Tech Stack:** React, Tailwind CSS v4, Lucide Icons, Flowbite-React.

---

### Task 1: Update Settings View
**Files:**
- Modify: `src/views/Settings.tsx`

- [ ] **Step 1: Update Settings view with modern layout and dark mode support**
```tsx
import React from 'react';
import { Card } from 'flowbite-react';
import { Lock, Bell, Shield, Download, Sun, Moon, Monitor } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

const Settings: React.FC = () => {
  const { theme, setTheme } = useTheme();

  const settingsItems = [
    { icon: Lock, label: 'Change Password', description: 'Update your password' },
    { icon: Bell, label: 'Notifications', description: 'Manage email alerts' },
    { icon: Shield, label: 'Two-Factor Auth', description: 'Enhance security' },
    { icon: Download, label: 'Data Export', description: 'Full account backup' },
  ];

  return (
    <div className="space-y-12 animate-in fade-in duration-500">
      <Card className="border-none shadow-sm overflow-hidden p-6 bg-white dark:bg-gray-900">
        <h2 className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase mb-10">Appearance</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          {[
            { id: 'light', label: 'Light', icon: Sun },
            { id: 'dark', label: 'Dark', icon: Moon },
            { id: 'system', label: 'System', icon: Monitor },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setTheme(item.id as any)}
              className={`p-6 rounded-2xl border-2 transition-all duration-300 text-left group ${
                theme === item.id 
                  ? 'border-primary-900 dark:border-primary-400 bg-primary-50/50 dark:bg-primary-900/20' 
                  : 'border-gray-50 dark:border-gray-800 hover:border-gray-200 dark:hover:border-gray-700 bg-white dark:bg-gray-900'
              }`}
            >
              <item.icon className={`h-6 w-6 mb-4 ${theme === item.id ? 'text-primary-900 dark:text-primary-400' : 'text-gray-400 dark:text-gray-500'}`} />
              <p className={`font-black uppercase tracking-tight ${theme === item.id ? 'text-gray-900 dark:text-gray-100' : 'text-gray-400 dark:text-gray-500'}`}>{item.label}</p>
            </button>
          ))}
        </div>
      </Card>

      <Card className="border-none shadow-sm overflow-hidden p-6 bg-white dark:bg-gray-900">
        <h2 className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase mb-10">Account Settings</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {settingsItems.map((item) => (
            <button key={item.label} className="flex items-center justify-between p-8 rounded-2xl bg-gray-50/50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-700 hover:border-primary-100 dark:hover:border-primary-900/30 transition-all duration-300 group">
              <div className="flex items-center gap-6">
                <div className="p-4 rounded-2xl bg-white dark:bg-gray-900 text-primary-900 dark:text-primary-400 shadow-sm group-hover:scale-110 transition-transform">
                  <item.icon size={24} />
                </div>
                <div>
                  <p className="font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">{item.label}</p>
                  <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">{item.description}</p>
                </div>
              </div>
              <span className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest px-3 py-1 bg-white dark:bg-gray-900 rounded-full shadow-sm">Coming Soon</span>
            </button>
          ))}
        </div>
      </Card>
    </div>
  );
};

export default Settings;
```

### Task 2: Update Student Clearance View
**Files:**
- Modify: `src/views/student/Clearance.tsx`

- [ ] **Step 1: Add dark mode variants to Clearance view**
```tsx
// Apply bg-white dark:bg-gray-900 to cards
// Apply dark:bg-primary-900/20 to icon backgrounds
// Apply dark:text-gray-100 to headings
// Apply dark:text-gray-500 to subheadings
// Update office rows with dark mode classes
```

### Task 3: Update Student Requirements Checklist
**Files:**
- Modify: `src/views/student/RequirementsChecklist.tsx`

- [ ] **Step 1: Add dark mode variants to RequirementsChecklist view**

### Task 4: Update MyPayments View
**Files:**
- Modify: `src/views/student/MyPayments.tsx`

- [ ] **Step 1: Add dark mode variants to MyPayments view**

### Task 5: Update Profile View
**Files:**
- Modify: `src/views/Profile.tsx`

- [ ] **Step 1: Add dark mode variants to Profile view**

### Task 6: Update Org Views (Students, Requirements, Reports, Uploads)
**Files:**
- Modify: `src/views/org/Students.tsx`
- Modify: `src/views/org/Requirements.tsx`
- Modify: `src/views/org/Reports.tsx`
- Modify: `src/views/org/UploadsSubmissions.tsx`

- [ ] **Step 1: Apply dark mode patterns to all Org views**

### Task 7: Update Login View
**Files:**
- Modify: `src/views/Login.tsx`

- [ ] **Step 1: Update Login view for dark mode**

---
