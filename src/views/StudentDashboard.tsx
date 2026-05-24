import React from 'react';
import { Card } from 'flowbite-react';
import { User, Fingerprint, BadgeCheck, Building, CalendarDays } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const StudentDashboard: React.FC = () => {
  const { user } = useAuth();
  const profile = user?.profile;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-3xl font-bold text-primary-900">{user?.accountId || '—'}</p>
              <p className="text-sm font-medium text-gray-500">Account ID</p>
            </div>
            <User className="h-8 w-8 text-primary-900 opacity-20" />
          </div>
        </Card>
        <Card className="hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-3xl font-bold text-primary-900">{profile?.GTID || '—'}</p>
              <p className="text-sm font-medium text-gray-500">GTID</p>
            </div>
            <Fingerprint className="h-8 w-8 text-primary-900 opacity-20" />
          </div>
        </Card>
        <Card className="hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-3xl font-bold text-green-600">{profile?.status || '—'}</p>
              <p className="text-sm font-medium text-gray-500">Status</p>
            </div>
            <BadgeCheck className="h-8 w-8 text-green-600 opacity-20" />
          </div>
        </Card>
        <Card className="hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-3xl font-bold text-primary-900">{profile?.department || '—'}</p>
              <p className="text-sm font-medium text-gray-500">Department</p>
            </div>
            <Building className="h-8 w-8 text-primary-900 opacity-20" />
          </div>
        </Card>
      </div>

      <Card className="h-48 flex items-center justify-center text-gray-400">
        <div className="text-center">
          <CalendarDays className="h-12 w-12 mx-auto mb-4 opacity-20" />
          <p>Course Schedule & Grades — Coming Soon</p>
        </div>
      </Card>
    </div>
  );
};

export default StudentDashboard;
