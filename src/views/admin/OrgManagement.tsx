import React from "react";
import { Card } from "flowbite-react";
import { Building2, CalendarCheck, Settings, Users } from "lucide-react";
import { USER_REGISTRY } from "../../services/mockRegistry";

const OrgManagement: React.FC = () => {
	const orgs = USER_REGISTRY.filter((user) => user.role === "Organization");

	return (
		<div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
			{/* Stats Grid */}
			<div className="grid grid-cols-1 gap-6 md:grid-cols-3">
				<Card className="border-none shadow-sm group hover:shadow-md transition-all p-4">
					<div className="flex items-center justify-between">
						<div>
							<p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Total Registered</p>
							<p className="text-5xl font-black text-primary-900 tracking-tighter">{orgs.length}</p>
						</div>
						<div className="p-4 rounded-2xl bg-primary-50 group-hover:scale-110 transition-transform">
							<Building2 className="h-7 w-7 text-primary-900" />
						</div>
					</div>
				</Card>
				<Card className="border-none shadow-sm group hover:shadow-md transition-all p-4">
					<div className="flex items-center justify-between">
						<div>
							<p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Active Programs</p>
							<p className="text-5xl font-black text-green-600 tracking-tighter">38</p>
						</div>
						<div className="p-4 rounded-2xl bg-green-50 group-hover:scale-110 transition-transform">
							<CalendarCheck className="h-7 w-7 text-green-600" />
						</div>
					</div>
				</Card>
				<Card className="border-none shadow-sm group hover:shadow-md transition-all p-4">
					<div className="flex items-center justify-between">
						<div>
							<p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Awaiting Review</p>
							<p className="text-5xl font-black text-amber-600 tracking-tighter">7</p>
						</div>
						<div className="p-4 rounded-2xl bg-amber-50 group-hover:scale-110 transition-transform">
							<Users className="h-7 w-7 text-amber-600" />
						</div>
					</div>
				</Card>
			</div>

			{/* Main Content */}
			<Card className="border-none shadow-sm overflow-hidden p-0">
				<div className="border-b border-gray-50 px-10 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
					<div>
						<h2 className="text-2xl font-black text-gray-900 tracking-tight uppercase">Organization Directory</h2>
						<p className="text-sm font-bold text-gray-400 uppercase tracking-widest mt-1">Verified campus student groups</p>
					</div>
					<div className="flex gap-3">
						<button className="px-6 py-3 rounded-2xl bg-gray-50 text-[10px] font-black uppercase tracking-widest text-gray-600 hover:bg-gray-100 transition-colors">
							Filter Type
						</button>
						<button className="px-6 py-3 rounded-2xl bg-primary-900 text-[10px] font-black uppercase tracking-widest text-white hover:bg-black transition-colors shadow-lg shadow-primary-900/10">
							Add Group
						</button>
					</div>
				</div>
				
				<div className="overflow-x-auto">
					<table className="min-w-full divide-y divide-gray-50 text-left">
						<thead>
							<tr className="bg-gray-50/50">
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Entity</th>
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Account</th>
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Classification</th>
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Current Status</th>
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 text-right">Action</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-gray-50 bg-white">
							{orgs.map((org) => (
								<tr key={org.id} className="group hover:bg-primary-50/30 transition-colors">
									<td className="whitespace-nowrap px-10 py-6">
										<div className="flex items-center gap-6">
											<div className="h-12 w-12 rounded-2xl bg-primary-900/5 flex items-center justify-center text-primary-900 font-black text-sm group-hover:bg-primary-900 group-hover:text-white transition-all duration-300 shadow-sm border border-primary-900/10">
												{org.profile.orgName?.[0]}
											</div>
											<p className="text-base font-black text-gray-900 uppercase tracking-tight">
												{org.profile.orgName}
											</p>
										</div>
									</td>
									<td className="whitespace-nowrap px-10 py-6">
										<span className="inline-flex items-center px-3 py-1.5 rounded-xl bg-gray-50 text-[10px] font-bold text-gray-600 border border-gray-100">
											{org.accountId}
										</span>
									</td>
									<td className="whitespace-nowrap px-10 py-6 text-xs font-bold text-gray-700 tracking-tight uppercase">
										{org.profile.category}
									</td>
									<td className="whitespace-nowrap px-10 py-6">
										<span className="inline-flex rounded-2xl bg-green-50 px-4 py-1.5 text-[10px] font-black uppercase tracking-widest text-green-700 ring-1 ring-green-600/20 ring-inset">
											{org.profile.status}
										</span>
									</td>
									<td className="whitespace-nowrap px-10 py-6 text-right">
										<button
											type="button"
											className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-white border border-gray-100 text-[10px] font-black uppercase tracking-widest text-gray-600 hover:border-primary-900 hover:text-primary-900 hover:shadow-sm transition-all"
										>
											<Settings className="h-4 w-4" />
											Configure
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

export default OrgManagement;
