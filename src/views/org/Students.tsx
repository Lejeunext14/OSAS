import React from "react";
import { Card } from "flowbite-react";
import { Search, Users } from "lucide-react";

const students = [
	{ name: "Alex Burdell", accountId: "ST903ABC123", requirementStatus: "Complete" },
	{ name: "Mika Santos", accountId: "ST903DEF456", requirementStatus: "Missing Requirements" },
	{ name: "Noel Garcia", accountId: "ST903GHI789", requirementStatus: "For Review" },
];

const Students: React.FC = () => {
	return (
		<div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
			{/* Action Header */}
			<Card className="border-none shadow-sm overflow-hidden relative p-8 bg-white dark:bg-gray-900">
				<div className="absolute top-0 right-0 p-12 opacity-[0.03] dark:opacity-[0.05] pointer-events-none text-gray-900 dark:text-white">
					<Users size={160} />
				</div>
				
				<div className="relative z-10 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
					<div className="space-y-2">
						<h2 className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Organization Members</h2>
						<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Global list of associated student accounts</p>
					</div>
					
					<div className="flex flex-col sm:flex-row gap-4">
						<div className="relative group">
							<div className="absolute -inset-0.5 bg-gradient-to-r from-primary-600 to-primary-900 rounded-2xl blur opacity-20 group-hover:opacity-40 transition duration-300"></div>
							<button
								type="button"
								className="relative w-full sm:w-auto inline-flex items-center justify-center gap-3 rounded-2xl bg-primary-900 dark:bg-primary-800 px-8 py-4 text-xs font-black uppercase tracking-widest text-white transition hover:bg-black dark:hover:bg-primary-700"
							>
								<Users className="h-5 w-5" />
								Add Member
							</button>
						</div>
					</div>
				</div>

				<div className="mt-12 pt-12 border-t border-gray-100 dark:border-gray-800 flex flex-col gap-8 xl:flex-row xl:items-center xl:justify-between">
					<div className="w-full xl:max-w-2xl">
						<div className="relative">
							<div className="absolute inset-y-0 left-0 pl-6 flex items-center pointer-events-none">
								<Search className="h-5 w-5 text-gray-400 dark:text-gray-500" />
							</div>
							<input
								type="text"
								className="block w-full pl-14 pr-6 py-4 bg-gray-50 dark:bg-gray-800 border-none rounded-2xl text-base font-medium text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:ring-2 focus:ring-primary-900/10 transition-all"
								placeholder="Search members by name or account ID..."
							/>
						</div>
					</div>
					
					<div className="flex items-center gap-3 bg-gray-50 dark:bg-gray-800 px-6 py-3 rounded-2xl border border-gray-100 dark:border-gray-700">
						<div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
						<span className="text-[10px] font-black text-gray-900 dark:text-gray-100 uppercase tracking-[0.2em]">Real-time Sync Active</span>
					</div>
				</div>
			</Card>

			{/* Table Card */}
			<Card className="border-none shadow-sm overflow-hidden p-0 bg-white dark:bg-gray-900">
				<div className="overflow-x-auto">
					<table className="min-w-full divide-y divide-gray-50 dark:divide-gray-800 text-left">
						<thead>
							<tr className="bg-gray-50/50 dark:bg-gray-800/50">
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Student Identity</th>
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Account ID</th>
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Compliance Stage</th>
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500 text-right">Action</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-gray-50 dark:divide-gray-800 bg-white dark:bg-gray-900">
							{students.map((student) => (
								<tr key={student.accountId} className="group hover:bg-primary-50/30 dark:hover:bg-primary-900/5 transition-colors">
									<td className="whitespace-nowrap px-10 py-6">
										<div className="flex items-center gap-6">
											<div className="h-12 w-12 rounded-2xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-500 dark:text-gray-400 font-black text-sm group-hover:bg-primary-900 dark:group-hover:bg-primary-400 group-hover:text-white dark:group-hover:text-black transition-all duration-300 shadow-sm">
												{student.name.split(' ').map(n => n[0]).join('')}
											</div>
											<p className="text-base font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
												{student.name}
											</p>
										</div>
									</td>
									<td className="whitespace-nowrap px-10 py-6">
										<span className="inline-flex items-center px-3 py-1.5 rounded-xl bg-gray-50 dark:bg-gray-800 text-[10px] font-bold text-gray-600 dark:text-gray-400 border border-gray-100 dark:border-gray-700 font-mono">
											{student.accountId}
										</span>
									</td>
									<td className="whitespace-nowrap px-10 py-6">
										<span className={`inline-flex rounded-2xl px-4 py-1.5 text-[10px] font-black uppercase tracking-widest ring-1 ring-inset ${
											student.requirementStatus === "Complete" 
												? "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 ring-green-600/10 dark:ring-green-500/20" 
												: "bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 ring-amber-600/10 dark:ring-amber-500/20"
										}`}>
											{student.requirementStatus}
										</span>
									</td>
									<td className="whitespace-nowrap px-10 py-6 text-right">
										<button className="px-5 py-2.5 rounded-2xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 text-[10px] font-black uppercase tracking-widest text-gray-600 dark:text-gray-400 hover:border-primary-900 dark:hover:border-primary-400 hover:text-primary-900 dark:hover:text-primary-400 hover:shadow-sm transition-all">
											Review Docs
										</button>
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</Card>
		</div>
	);
};

export default Students;
