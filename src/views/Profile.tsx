import React from 'react';
import { Card } from 'flowbite-react';
import { User, Shield, BadgeCheck, Mail, IdCard, Building, Tags } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const Profile: React.FC = () => {
  const { user } = useAuth();
  const profile = user?.profile;

  return (
    <div className="space-y-6">
      <Card>
        <h2 className="text-xl font-bold mb-4">Account Information</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex items-center gap-3">
            <User className="h-5 w-5 text-primary-900" />
            <div>
              <p className="text-xs text-gray-500">Account ID</p>
              <p className="font-medium">{user?.accountId || '—'}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Shield className="h-5 w-5 text-primary-900" />
            <div>
              <p className="text-xs text-gray-500">Role</p>
              <p className="font-medium">{user?.role || '—'}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <BadgeCheck className="h-5 w-5 text-green-600" />
            <div>
              <p className="text-xs text-gray-500">Status</p>
              <p className="font-medium">{profile?.status || '—'}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <IdCard className="h-5 w-5 text-primary-900" />
            <div>
              <p className="text-xs text-gray-500">Access Level</p>
              <p className="font-medium">{profile?.accessLevel || '—'}</p>
            </div>
          </div>
        </div>
      </Card>

      <Card>
        <h2 className="text-xl font-bold mb-4">Personal Information</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex items-center gap-3">
            <User className="h-5 w-5 text-primary-900" />
            <div>
              <p className="text-xs text-gray-500">First Name</p>
              <p className="font-medium">{profile?.firstName || '—'}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <User className="h-5 w-5 text-primary-900" />
            <div>
              <p className="text-xs text-gray-500">Last Name</p>
              <p className="font-medium">{profile?.lastName || '—'}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Building className="h-5 w-5 text-primary-900" />
            <div>
              <p className="text-xs text-gray-500">Department</p>
              <p className="font-medium">{profile?.department || '—'}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Tags className="h-5 w-5 text-primary-900" />
            <div>
              <p className="text-xs text-gray-500">Category</p>
              <p className="font-medium">{profile?.category || '—'}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Mail className="h-5 w-5 text-primary-900" />
            <div>
              <p className="text-xs text-gray-500">GTID</p>
              <p className="font-medium">{profile?.GTID || '—'}</p>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
};

export default Profile;
