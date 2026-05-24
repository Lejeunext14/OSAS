import React from 'react';
import { Card } from 'flowbite-react';
import { Lock, Bell, Shield, Download } from 'lucide-react';

const settingsItems = [
  { icon: Lock, label: 'Change Password', description: 'Update your password', color: 'text-primary-900' },
  { icon: Bell, label: 'Notification Preferences', description: 'Manage email notifications', color: 'text-primary-900' },
  { icon: Shield, label: 'Two-Factor Authentication', description: 'Enhance account security', color: 'text-primary-900' },
  { icon: Download, label: 'Data Export', description: 'Export your data', color: 'text-primary-900' },
];

const Settings: React.FC = () => {
  return (
    <div className="space-y-6">
      <Card>
        <h2 className="text-xl font-bold mb-6">Account Settings</h2>
        <div className="divide-y">
          {settingsItems.map((item, idx) => (
            <div key={idx} className="flex items-center justify-between py-4">
              <div className="flex items-center gap-3">
                <item.icon className={`h-5 w-5 ${item.color}`} />
                <div>
                  <p className="font-medium">{item.label}</p>
                  <p className="text-sm text-gray-500">{item.description}</p>
                </div>
              </div>
              <span className="text-xs bg-gray-100 text-gray-500 px-2 py-1 rounded-full">Coming Soon</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};

export default Settings;
