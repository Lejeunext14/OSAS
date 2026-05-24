import React from "react";
import { Card } from "flowbite-react";
import { CalendarDays, Users } from "lucide-react";

const MyClub: React.FC = () => {
	return (
		<div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
			<Card className="border-none shadow-sm overflow-hidden relative p-8 bg-white dark:bg-gray-900">
				<div className="absolute top-0 right-0 p-12 opacity-[0.03] dark:opacity-[0.05] pointer-events-none text-gray-900 dark:text-white">
					<Users size={160} />
				</div>
				<div className="relative z-10 flex items-center gap-6">
					<div className="p-4 rounded-2xl bg-primary-900/5 dark:bg-primary-400/10 text-primary-900 dark:text-primary-400">
						<Users size={32} />
					</div>
					<div>
						<h2 className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Club Hub</h2>
						<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">Official student organization membership</p>
					</div>
				</div>
			</Card>

			<div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
				<Card className="border-none shadow-sm group hover:shadow-md transition-all p-10 bg-white dark:bg-gray-900">
					<div className="flex flex-col gap-6">
						<div className="flex items-center justify-between">
							<p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">Active Membership</p>
							<span className="px-3 py-1 rounded-xl bg-green-50 dark:bg-green-900/20 text-[9px] font-black uppercase tracking-widest text-green-700 dark:text-green-500 ring-1 ring-green-600/10 dark:ring-green-400/20">Verified</span>
						</div>
						<div className="flex items-center gap-6">
							<div className="h-20 w-20 rounded-3xl bg-primary-900 flex items-center justify-center text-white text-3xl font-black shadow-xl shadow-primary-900/20">
								OA
							</div>
							<div>
								<p className="text-3xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tighter">OMSC Agora</p>
								<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">Student Organization</p>
							</div>
						</div>
						<div className="pt-6 border-t border-gray-50 dark:border-gray-800 flex items-center justify-between">
							<div className="flex items-center gap-2 text-gray-400 dark:text-gray-500">
								<CalendarDays size={14} />
								<span className="text-[10px] font-black uppercase tracking-widest">Joined May 2026</span>
							</div>
							<button className="text-[10px] font-black uppercase tracking-widest text-primary-900 dark:text-primary-400 hover:underline">
								View Directory
							</button>
						</div>
					</div>
				</Card>

				<Card className="border-none shadow-sm p-10 bg-gray-50/50 dark:bg-gray-800/50 flex flex-col items-center justify-center text-center space-y-6">
					<div className="p-5 rounded-full bg-white dark:bg-gray-900 text-gray-200 dark:text-gray-700 shadow-inner">
						<CalendarDays size={48} />
					</div>
					<div>
						<p className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Organization Events</p>
						<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">Check back later for meeting schedules</p>
					</div>
				</Card>
			</div>
		</div>
	);
};

export default MyClub;
