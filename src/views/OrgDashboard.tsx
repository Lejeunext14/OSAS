import React, { useMemo } from "react";
import { Card } from "flowbite-react";
import { BadgeCheck, Clock3, Users, ShieldCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { USER_REGISTRY } from "../services/mockRegistry";
import { REQUIREMENTS_RECORDS } from "../services/dataMocks";

const OrgDashboard: React.FC = () => {
	const { user } = useAuth();
	const profile = user?.profile;

    // Aggregate statistics based on the data-driven model
    const stats = useMemo(() => {
        const members = USER_REGISTRY.filter(u => u.role === 'Student');
        const totalCount = members.length;
        
        // Mocking: A member is "Cleared" if their progress in REQUIREMENTS_RECORDS is 100
        const clearedMembers = members.filter(m => {
            const record = REQUIREMENTS_RECORDS.find(r => r.studentId === m.studentId);
            return record && record.progress === 100;
        });
        
        const clearedCount = clearedMembers.length;
        const pendingCount = totalCount - clearedCount;
        const clearanceRate = totalCount > 0 ? Math.round((clearedCount / totalCount) * 100) : 0;

        return [
            {
                label: "Total Members",
                value: totalCount.toString(),
                icon: Users,
                color: "text-primary-900",
                bg: "bg-primary-50",
                trend: "Base Directory"
            },
            {
                label: "Cleared Members",
                value: clearedCount.toString(),
                icon: ShieldCheck,
                color: "text-green-600",
                bg: "bg-green-50",
                trend: "Requirement fulfillment"
            },
            {
                label: "Pending Members",
                value: pendingCount.toString(),
                icon: Clock3,
                color: "text-amber-600",
                bg: "bg-amber-50",
                trend: "Review required"
            },
            {
                label: "Clearance Rate",
                value: `${clearanceRate}%`,
                icon: BadgeCheck,
                color: "text-blue-600",
                bg: "bg-blue-50",
                trend: "Target: 100%"
            },
        ];
    }, []);

	return (
		<div className="space-y-12 animate-in fade-in duration-500">
			{/* Organization Header */}
			<Card className="border-none shadow-sm overflow-hidden relative p-8 bg-white dark:bg-gray-900">
				<div className="absolute top-0 right-0 p-12 opacity-[0.03] dark:opacity-[0.05] pointer-events-none">
					<BadgeCheck size={160} />
				</div>
				<div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-8 text-left">
					<div className="flex items-center gap-8">
						<div className="h-24 w-24 rounded-3xl bg-primary-900 flex items-center justify-center text-white text-3xl font-black shadow-xl shadow-primary-900/20">
							{profile?.orgName?.[0] || "O"}
						</div>
						<div className="space-y-2">
							<h2 className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">
								{profile?.orgName} Workspace
							</h2>
							<div className="flex flex-wrap gap-3">
								<span className="px-3 py-1 rounded-xl bg-green-50 dark:bg-green-900/20 text-[10px] font-black uppercase tracking-widest text-green-700 dark:text-green-400 border border-green-600/10 flex items-center gap-1.5">
									<BadgeCheck size={12} />
									Partner Organization
								</span>
								<span className="px-3 py-1 rounded-xl bg-gray-50 dark:bg-gray-800 text-[10px] font-black uppercase tracking-widest text-gray-500 dark:text-gray-400 border border-gray-100 dark:border-gray-700">
									Q2 2026 Active
								</span>
							</div>
						</div>
					</div>
				</div>
			</Card>

			{/* Stats Grid */}
			<div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 text-left">
				{stats.map((stat) => (
					<Card key={stat.label} className="relative overflow-hidden border-none shadow-sm hover:shadow-md transition-all duration-300 group bg-white dark:bg-gray-900">
						<div className={`absolute top-0 right-0 -mr-4 -mt-4 w-32 h-32 rounded-full ${stat.bg} dark:bg-gray-800 opacity-50 group-hover:scale-110 transition-transform duration-500`} />
						<div className="relative z-10 p-4">
							<div className="flex items-center gap-4 mb-4">
								<div className={`p-3 rounded-xl ${stat.bg} dark:bg-gray-800`}>
									<stat.icon className={`h-6 w-6 ${stat.color} dark:text-primary-400`} />
								</div>
								<p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em] leading-none">
									{stat.label}
								</p>
							</div>
							<p className="text-4xl font-black text-gray-900 dark:text-gray-100 tracking-tight">{stat.value}</p>
							<p className="mt-3 text-[10px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-tighter">
								{stat.trend}
							</p>
						</div>
					</Card>
				))}
			</div>

			{/* Operation Status */}
			<Card className="border-none shadow-sm p-10 bg-gray-50/30 dark:bg-gray-800/30 text-left">
				<div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
					<div className="space-y-2">
						<h3 className="text-xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Requirements System</h3>
						<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest leading-relaxed max-w-2xl">
							The automated review system is currently processing member status updates. Data is synchronized with the central academic repository every 24 hours.
						</p>
					</div>
					<div className="flex items-center gap-4 bg-white dark:bg-gray-900 p-6 rounded-3xl border border-gray-100 dark:border-gray-800 shadow-sm">
						<div className="h-3 w-3 rounded-full bg-green-500 animate-pulse shadow-[0_0_12px_rgba(34,197,94,0.8)]" />
						<span className="text-xs font-black text-gray-900 dark:text-gray-100 uppercase tracking-[0.2em]">System Ready</span>
					</div>
				</div>
			</Card>
		</div>
	);
};

export default OrgDashboard;
