import React from "react";
import { Card } from "flowbite-react";
import {
	AlertTriangle,
	Building2,
	CheckCircle2,
	ChevronRight,
	ClipboardCheck,
	Clock3,
	FileText,
	TrendingUp,
	Users,
} from "lucide-react";

const activity = [
	{
		title: "Clearance queue reviewed",
		detail: "24 student clearances were checked by registrar staff.",
		time: "Today, 9:30 AM",
	},
	{
		title: "Organization records updated",
		detail: "OMSC Agora submitted updated officer information.",
		time: "Today, 8:45 AM",
	},
	{
		title: "Monthly report prepared",
		detail: "Student activity and clearance status report is ready.",
		time: "Yesterday, 4:10 PM",
	},
];

const AdminOverview: React.FC = () => {
	const stats = [
		{ 
			title: "Total Students", 
			value: "1,284", 
			icon: Users, 
			color: "text-blue-600",
			bg: "bg-blue-50",
			trend: "+12% from last month"
		},
		{ 
			title: "Active Organizations", 
			value: "42", 
			icon: Building2, 
			color: "text-primary-900",
			bg: "bg-primary-50",
			trend: "2 pending approval"
		},
		{ 
			title: "Pending Clearances", 
			value: "18", 
			icon: ClipboardCheck, 
			color: "text-amber-600",
			bg: "bg-amber-50",
			trend: "High priority"
		},
		{ 
			title: "Open Reports", 
			value: "6", 
			icon: FileText, 
			color: "text-green-600",
			bg: "bg-green-50",
			trend: "All current"
		},
	];

	return (
		<div className="space-y-12 animate-in fade-in duration-500">
			{/* Stats Grid */}
			<div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
				{stats.map((stat) => (
					<Card key={stat.title} className="relative overflow-hidden border-none shadow-sm hover:shadow-md transition-all duration-300 group bg-white dark:bg-gray-900">
						<div className={`absolute top-0 right-0 -mr-4 -mt-4 w-32 h-32 rounded-full ${stat.bg} dark:bg-primary-900/10 opacity-50 group-hover:scale-110 transition-transform duration-500`} />
						<div className="relative z-10 p-4">
							<div className="flex items-center gap-4 mb-4">
								<div className={`p-3 rounded-xl ${stat.bg} dark:bg-primary-900/20`}>
									<stat.icon className={`h-6 w-6 ${stat.color} dark:text-primary-400`} />
								</div>
								<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest leading-none">
									{stat.title}
								</p>
							</div>
							<div className="flex items-baseline gap-2">
								<p className="text-4xl font-black text-gray-900 dark:text-gray-100 tracking-tight">{stat.value}</p>
							</div>
							<p className="mt-3 text-[10px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-tighter">
								{stat.trend}
							</p>
						</div>
					</Card>
				))}
			</div>

			<div className="grid grid-cols-1 gap-10 xl:grid-cols-3">
				{/* Operations Card */}
				<div className="xl:col-span-2 space-y-10">
					<Card className="border-none shadow-sm overflow-hidden p-6 bg-white dark:bg-gray-900">
						<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 mb-10">
							<div>
								<h2 className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Admin Operations</h2>
								<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1.5">Live campus synchronization status</p>
							</div>
							<div className="flex items-center gap-2">
								<div className="flex -space-x-2">
									{[1, 2, 3].map((i) => (
										<div key={i} className="w-10 h-10 rounded-full border-2 border-white dark:border-gray-800 bg-gray-200 dark:bg-gray-700 flex items-center justify-center text-[10px] font-bold text-gray-500 shadow-sm">
											{String.fromCharCode(64 + i)}
										</div>
									))}
								</div>
								<span className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest ml-2">
									+4 active
								</span>
							</div>
						</div>

						<div className="grid grid-cols-1 gap-8 sm:grid-cols-3">
							<div className="p-8 rounded-2xl bg-gray-50/50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-700 group hover:border-green-100 dark:hover:border-green-900/30 hover:bg-green-50/30 dark:hover:bg-green-900/10 transition-all duration-300">
								<div className="flex items-center justify-between mb-6">
									<CheckCircle2 className="h-8 w-8 text-green-600 dark:text-green-500" />
									<span className="text-[10px] font-black text-green-600 dark:text-green-500 uppercase tracking-widest bg-green-50 dark:bg-green-900/20 px-3 py-1 rounded-full">Good</span>
								</div>
								<p className="text-4xl font-black text-gray-900 dark:text-gray-100 tracking-tight">91%</p>
								<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-2">Clearance completion</p>
								<div className="mt-6 h-2 w-full bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
									<div className="h-full bg-green-500 rounded-full" style={{ width: '91%' }} />
								</div>
							</div>

							<div className="p-8 rounded-2xl bg-gray-50/50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-700 group hover:border-amber-100 dark:hover:border-amber-900/30 hover:bg-amber-50/30 dark:hover:bg-amber-900/10 transition-all duration-300">
								<div className="flex items-center justify-between mb-6">
									<Clock3 className="h-8 w-8 text-amber-600 dark:text-amber-500" />
									<span className="text-[10px] font-black text-amber-600 dark:text-amber-500 uppercase tracking-widest bg-amber-50 dark:bg-amber-900/20 px-3 py-1 rounded-full">Avg</span>
								</div>
								<p className="text-4xl font-black text-gray-900 dark:text-gray-100 tracking-tight">2.4h</p>
								<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-2">Review latency</p>
								<div className="mt-6 flex gap-1.5">
									{[1, 2, 3, 4, 5].map((i) => (
										<div key={i} className={`h-2 flex-1 rounded-full ${i <= 3 ? 'bg-amber-400' : 'bg-gray-100 dark:bg-gray-700'}`} />
									))}
								</div>
							</div>

							<div className="p-8 rounded-2xl bg-gray-50/50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-700 group hover:border-red-100 dark:hover:border-red-900/30 hover:bg-red-50/30 dark:hover:bg-red-900/10 transition-all duration-300">
								<div className="flex items-center justify-between mb-6">
									<AlertTriangle className="h-8 w-8 text-red-600 dark:text-red-500" />
									<span className="text-[10px] font-black text-red-600 dark:text-red-500 uppercase tracking-widest bg-red-50 dark:bg-red-900/20 px-3 py-1 rounded-full">Alert</span>
								</div>
								<p className="text-4xl font-black text-gray-900 dark:text-gray-100 tracking-tight">3</p>
								<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-2">Stuck records</p>
								<button className="mt-6 text-[10px] font-black text-red-600 dark:text-red-400 uppercase tracking-widest hover:underline text-left">
									View bottlenecks &rarr;
								</button>
							</div>
						</div>
					</Card>

					{/* Quick Actions */}
					<div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
						<button className="flex items-center justify-between p-10 rounded-2xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-sm hover:border-primary-200 dark:hover:border-primary-800 hover:shadow-md transition-all duration-300 group text-left">
							<div className="flex items-center gap-6">
								<div className="p-5 rounded-2xl bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400 group-hover:scale-110 transition-transform">
									<Users size={32} />
								</div>
								<div>
									<p className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Enroll Student</p>
									<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">Manual entry wizard</p>
								</div>
							</div>
							<div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800 group-hover:bg-primary-900 dark:group-hover:bg-primary-400 group-hover:text-white dark:group-hover:text-black transition-colors">
								<ChevronRight size={20} />
							</div>
						</button>

						<button className="flex items-center justify-between p-10 rounded-2xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-sm hover:border-primary-200 dark:hover:border-primary-800 hover:shadow-md transition-all duration-300 group text-left">
							<div className="flex items-center gap-6">
								<div className="p-5 rounded-2xl bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 group-hover:scale-110 transition-transform">
									<TrendingUp size={32} />
								</div>
								<div>
									<p className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Export Audit</p>
									<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">Full system PDF/CSV</p>
								</div>
							</div>
							<div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800 group-hover:bg-green-600 dark:group-hover:bg-green-400 group-hover:text-white dark:group-hover:text-black transition-colors">
								<ChevronRight size={20} />
							</div>
						</button>
					</div>
				</div>

				{/* Activity Feed */}
				<Card className="border-none shadow-sm p-8 bg-white dark:bg-gray-900">
					<div className="flex items-center justify-between mb-10">
						<h2 className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Recent</h2>
						<button className="text-xs font-black text-primary-900 dark:text-primary-400 uppercase tracking-widest hover:underline">
							View all
						</button>
					</div>
					<div className="space-y-10">
						{activity.map((item, idx) => (
							<div key={item.title} className="relative group">
								{idx !== activity.length - 1 && (
									<div className="absolute top-12 left-3 -ml-px h-full w-0.5 bg-gray-100 dark:bg-gray-800 group-hover:bg-primary-100 dark:group-hover:bg-primary-900/30 transition-colors" />
								)}
								<div className="flex gap-8">
									<div className="relative z-10 flex h-6 w-6 items-center justify-center rounded-full bg-primary-50 dark:bg-primary-900/20 ring-[12px] ring-white dark:ring-gray-900 group-hover:scale-110 transition-transform mt-1.5">
										<div className="h-2 w-2 rounded-full bg-primary-900 dark:bg-primary-400" />
									</div>
									<div className="flex-1">
										<p className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">{item.title}</p>
										<p className="text-sm text-gray-500 dark:text-gray-400 mt-2 leading-relaxed">{item.detail}</p>
										<p className="mt-4 text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest flex items-center gap-2">
											<Clock3 size={14} />
											{item.time}
										</p>
									</div>
								</div>
							</div>
						))}
					</div>
				</Card>
			</div>
		</div>
	);
};

export default AdminOverview;
