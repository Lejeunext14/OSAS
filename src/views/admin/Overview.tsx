import React from 'react';
import { Card } from 'flowbite-react';
import { Users, Building2, Flag } from 'lucide-react';

const AdminOverview: React.FC = () => {
    const stats = [
        { title: 'Total Students', value: '1,284', icon: Users, color: 'text-primary-900' },
        { title: 'Active Organizations', value: '42', icon: Building2, color: 'text-primary-900' },
        { title: 'Pending Flags', value: '3', icon: Flag, color: 'text-red-600' },
    ];

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {stats.map((stat, idx) => (
                    <Card key={idx} className="hover:shadow-md transition-shadow">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className={`text-3xl font-bold ${stat.color}`}>{stat.value}</p>
                                <p className="text-sm font-medium text-gray-500">{stat.title}</p>
                            </div>
                            <stat.icon className={`h-8 w-8 ${stat.color} opacity-20`} />
                        </div>
                    </Card>
                ))}
            </div>
            
            <Card className="h-96 flex items-center justify-center text-gray-400">
                <div className="text-center">
                    <LayoutDashboard className="h-12 w-12 mx-auto mb-4 opacity-20" />
                    <p>Role-Based Analytics Visualization Placeholder</p>
                </div>
            </Card>
        </div>
    );
};

// Internal icon for placeholder
import { LayoutDashboard } from 'lucide-react';

export default AdminOverview;
