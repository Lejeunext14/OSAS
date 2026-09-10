import React from 'react';
import { Card } from 'flowbite-react';
import { 
  User, 
  Shield, 
  BadgeCheck, 
  IdCard, 
  Building, 
  Tags, 
  Building2, 
  GraduationCap, 
  MapPin, 
  Calendar,
  Layers,
  FileCheck
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const Profile: React.FC = () => {
  const { user } = useAuth();
  const profile = user?.profile;
  const role = user?.role;

  const isStudent = role === 'Student';
  const isOrg = role === 'Organization';

  // Quick stat / summary blocks at the top
  const idLabel = isStudent ? 'Student ID' : 
                  isOrg ? 'Organization Code' : 'Admin ID';
  
  const displayId = isStudent ? (profile?.schoolId || user?.studentId || user?.id) :
                    isOrg ? (profile?.orgCode || user?.orgId || user?.id) : (user?.adminId || user?.id);

  const infoBlocks = isStudent ? [
    { icon: IdCard, label: idLabel, value: displayId, color: 'text-blue-600', bg: 'bg-blue-50' },
    { icon: Shield, label: 'Role', value: user?.role, color: 'text-primary-900', bg: 'bg-primary-50' },
    { icon: BadgeCheck, label: 'Status', value: profile?.status || 'ACTIVE', color: 'text-green-600', bg: 'bg-green-50' },
    { icon: GraduationCap, label: 'Course', value: profile?.course || '—', color: 'text-amber-600', bg: 'bg-amber-50' },
  ] : isOrg ? [
    { icon: IdCard, label: idLabel, value: displayId, color: 'text-blue-600', bg: 'bg-blue-50' },
    { icon: Shield, label: 'Role', value: 'Organization', color: 'text-primary-900', bg: 'bg-primary-50' },
    { icon: BadgeCheck, label: 'Status', value: profile?.orgStatus || profile?.status || 'ACTIVE', color: 'text-green-600', bg: 'bg-green-50' },
    { icon: Tags, label: 'Category', value: profile?.category || 'Student Organization', color: 'text-amber-600', bg: 'bg-amber-50' },
  ] : [
    { icon: IdCard, label: idLabel, value: displayId, color: 'text-blue-600', bg: 'bg-blue-50' },
    { icon: Shield, label: 'Role', value: user?.role || 'Admin', color: 'text-primary-900', bg: 'bg-primary-50' },
    { icon: BadgeCheck, label: 'Status', value: profile?.status || 'ACTIVE', color: 'text-green-600', bg: 'bg-green-50' },
    { icon: Building, label: 'Unit', value: profile?.department || 'Student Affairs & Services', color: 'text-amber-600', bg: 'bg-amber-50' },
  ];

  // Role-specific detailed information cards
  const sectionTitle = isStudent ? 'Personal Information' : 
                        isOrg ? 'Organization Profile' : 'Administrator Profile';

  const sectionSubtitle = isStudent ? 'Verified student record and campus affiliation' :
                          isOrg ? 'Official student organization accreditation details' : 
                          'Administrative credentials and departmental oversight';

  const SectionIcon = isStudent ? User : isOrg ? Building2 : Shield;

  const detailFields = isStudent ? [
    { icon: User, label: 'First Name', value: profile?.firstName },
    { icon: User, label: 'Last Name', value: profile?.lastName },
    { icon: IdCard, label: 'Student Number', value: profile?.schoolId },
    { icon: GraduationCap, label: 'Course / Program', value: profile?.course },
    { icon: Building, label: 'Department / College', value: profile?.department },
    { icon: Calendar, label: 'Year Level', value: profile?.year || profile?.yearLevel },
    { icon: Layers, label: 'Section', value: profile?.section },
    { icon: MapPin, label: 'Campus', value: profile?.campus },
  ] : isOrg ? [
    { icon: Building2, label: 'Organization Name', value: profile?.orgName },
    { icon: IdCard, label: 'Organization Code', value: profile?.orgCode },
    { icon: Tags, label: 'Category', value: profile?.category },
    { icon: GraduationCap, label: 'Target Program / Scope', value: profile?.targetCourse || 'Campus-wide / All Programs' },
    { icon: FileCheck, label: 'Clearance Status', value: profile?.orgStatus || profile?.status || 'ACTIVE' },
    { icon: Building, label: 'Parent Office', value: 'Office of Student Affairs and Services (SAS)' },
  ] : [
    { icon: User, label: 'Officer Name', value: [profile?.firstName, profile?.lastName].filter(Boolean).join(' ') || 'SAS Administrator' },
    { icon: IdCard, label: 'Admin Account ID', value: displayId },
    { icon: Building, label: 'Office / Department', value: profile?.department || 'Office of Student Affairs and Services (SAS)' },
    { icon: Shield, label: 'Authority Scope', value: 'Institutional Clearance & Requirements Supervision' },
    { icon: BadgeCheck, label: 'System Access', value: user?.role === 'SuperAdmin' ? 'Super Administrator (Full Root Access)' : 'SAS Supervisor (Clearance & Compliance)' },
    { icon: MapPin, label: 'Campus', value: profile?.campus || 'San Jose Campus (Main)' },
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
              <SectionIcon size={24} />
            </div>
            <div>
              <h2 className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">
                {sectionTitle}
              </h2>
              <p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">
                {sectionSubtitle}
              </p>
            </div>
          </div>
        </div>

        <div className="p-10 grid grid-cols-1 md:grid-cols-2 gap-8">
          {detailFields.map((info) => (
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
