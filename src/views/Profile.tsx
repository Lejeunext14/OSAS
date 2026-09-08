import React from 'react';
import { Card } from 'flowbite-react';
import { User, Shield, BadgeCheck, Mail, IdCard, Building, Tags } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const Profile: React.FC = () => {
  const { user } = useAuth();
  const profile = user?.profile;

  const idLabel = user?.role === 'Student' ? 'Student ID' : 
                  user?.role === 'Organization' ? 'Organization ID' : 'Admin ID';
  
  const displayId = user?.role === 'Student' ? user?.studentId :
                    user?.role === 'Organization' ? user?.orgId : user?.adminId;

  const infoBlocks = [
    { icon: IdCard, label: idLabel, value: displayId, color: 'text-blue-600', bg: 'bg-blue-50' },
    { icon: Shield, label: 'Role', value: user?.role, color: 'text-primary-900', bg: 'bg-primary-50' },
    { icon: BadgeCheck, label: 'Status', value: profile?.status, color: 'text-green-600', bg: 'bg-green-50' },
    { icon: Tags, label: 'Access Level', value: profile?.accessLevel, color: 'text-amber-600', bg: 'bg-amber-50' },
  ];

  const personalInfo = [
    { icon: User, label: 'First Name', value: profile?.firstName },
    { icon: User, label: 'Last Name', value: profile?.lastName },
    { icon: Building, label: 'Department', value: profile?.department },
    { icon: Mail, label: 'Student Number', value: profile?.schoolId },
  ];

  return (
    <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {infoBlocks.map((block) => (
          <Card key={block.label} className="border-none shadow-sm bg-white dark:bg-gray-900">
            <div className="flex items-center gap-4">
              <div className={`p-3 rounded-xl ${block.bg} dark:bg-primary-900/20`}>
                <block.icon className={`h-6 w-6 ${block.color} dark:text-primary-400`} />
              </div>
              <div>
                <p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest leading-none mb-1">
                  {block.label}
                </p>
                <p className="text-lg font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">
                  {block.value || '—'}
                </p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Card className="border-none shadow-sm overflow-hidden p-0 bg-white dark:bg-gray-900">
        <div className="border-b border-gray-50 dark:border-gray-800 px-10 py-8">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-2xl bg-primary-900/5 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
              <User size={24} />
            </div>
            <div>
              <h2 className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Personal Information</h2>
              <p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">Verified campus identity details</p>
            </div>
          </div>
        </div>

        <div className="p-10 grid grid-cols-1 md:grid-cols-2 gap-8">
          {personalInfo.map((info) => (
            <div key={info.label} className="flex items-center gap-6 p-6 rounded-2xl bg-gray-50/50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-700">
              <div className="p-4 rounded-xl bg-white dark:bg-gray-900 text-primary-900 dark:text-primary-400 shadow-sm">
                <info.icon size={20} />
              </div>
              <div>
                <p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-1">{info.label}</p>
                <p className="text-lg font-bold text-gray-900 dark:text-gray-100 tracking-tight uppercase">{info.value || '—'}</p>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};

export default Profile;
