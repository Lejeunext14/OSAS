import React from "react";
import { Card } from "flowbite-react";
import { Download, FileBarChart, FileText, TrendingUp } from "lucide-react";

const reports = [
	{
		name: "Student Clearance Summary",
		owner: "Registrar",
		period: "May 2026",
		status: "Ready",
	},
	{
		name: "Organization Activity Report",
		owner: "Student Affairs",
		period: "Q2 2026",
		status: "Draft",
	},
	{
		name: "Account Status Audit",
		owner: "OIT Student Life",
		period: "May 2026",
		status: "Ready",
	},
];

const statusStyles: Record<string, string> = {
	Ready: "bg-green-50 text-green-700 ring-green-600/20",
	Draft: "bg-amber-50 text-amber-700 ring-amber-600/20",
};

const Report: React.FC = () => {
	return (
		<div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
			{/* Summary Grid */}
			<div className="grid grid-cols-1 gap-6 md:grid-cols-3">
				<Card className="border-none shadow-sm group hover:shadow-md transition-all p-4 bg-white dark:bg-gray-900">
					<div className="flex items-center justify-between">
						<div>
							<p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-2">Total Generated</p>
							<p className="text-5xl font-black text-primary-900 dark:text-primary-400 tracking-tighter">12</p>
						</div>
						<div className="p-4 rounded-2xl bg-primary-50 dark:bg-primary-900/20 group-hover:scale-110 transition-transform">
							<FileText className="h-7 w-7 text-primary-900 dark:text-primary-400" />
						</div>
					</div>
				</Card>
				<Card className="border-none shadow-sm group hover:shadow-md transition-all p-4 bg-white dark:bg-gray-900">
					<div className="flex items-center justify-between">
						<div>
							<p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-2">Ready to Export</p>
							<p className="text-5xl font-black text-green-600 dark:text-green-500 tracking-tighter">8</p>
						</div>
						<div className="p-4 rounded-2xl bg-green-50 dark:bg-green-900/20 group-hover:scale-110 transition-transform">
							<Download className="h-7 w-7 text-green-600 dark:text-green-500" />
						</div>
					</div>
				</Card>
				<Card className="border-none shadow-sm group hover:shadow-md transition-all p-4 bg-white dark:bg-gray-900">
					<div className="flex items-center justify-between">
						<div>
							<p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-2">Drafting</p>
							<p className="text-5xl font-black text-amber-600 dark:text-amber-500 tracking-tighter">4</p>
						</div>
						<div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-900/20 group-hover:scale-110 transition-transform">
							<FileBarChart className="h-7 w-7 text-amber-600 dark:text-amber-500" />
						</div>
					</div>
				</Card>
			</div>

			{/* Main Content */}
			<Card className="border-none shadow-sm overflow-hidden p-0 bg-white dark:bg-gray-900">
				<div className="border-b border-gray-50 dark:border-gray-800 px-10 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
					<div>
						<h2 className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Operational Intelligence</h2>
						<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">Automated campus analytics & exports</p>
					</div>
					<button
						type="button"
						className="px-8 py-4 rounded-2xl bg-primary-900 dark:bg-primary-800 text-[10px] font-black uppercase tracking-widest text-white transition hover:bg-black dark:hover:bg-primary-700 transition-colors shadow-lg shadow-primary-900/10 dark:shadow-primary-900/20 inline-flex items-center gap-3"
					>
						<TrendingUp className="h-5 w-5" />
						Generate Analysis
					</button>
				</div>

				<div className="overflow-x-auto">
					<table className="min-w-full divide-y divide-gray-50 dark:divide-gray-800 text-left">
						<thead>
							<tr className="bg-gray-50/50 dark:bg-gray-800/50">
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Document Name</th>
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Originating Office</th>
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Timeframe</th>
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Availability</th>
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500 text-right">Action</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-gray-50 dark:divide-gray-800 bg-white dark:bg-gray-900">
							{reports.map((report) => (
								<tr key={report.name} className="group hover:bg-primary-50/30 dark:hover:bg-primary-900/5 transition-colors">
									<td className="whitespace-nowrap px-10 py-6">
										<div className="flex items-center gap-4">
											<div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800 group-hover:bg-primary-900 dark:group-hover:bg-primary-400 group-hover:text-white dark:group-hover:text-black transition-colors">
												<FileText size={20} />
											</div>
											<p className="text-base font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
												{report.name}
											</p>
										</div>
									</td>
									<td className="whitespace-nowrap px-10 py-6 text-sm font-bold text-gray-700 dark:text-gray-300 tracking-tight uppercase">
										{report.owner}
									</td>
									<td className="whitespace-nowrap px-10 py-6 text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
										{report.period}
									</td>
									<td className="whitespace-nowrap px-10 py-6">
										<span
											className={`inline-flex rounded-2xl px-4 py-1.5 text-[10px] font-black uppercase tracking-widest ring-1 ring-inset ${statusStyles[report.status].replace('ring-', 'dark:ring-').replace('text-', 'dark:text-').replace('bg-', 'dark:bg-')}`}
										>
											{report.status}
										</span>
									</td>
									<td className="whitespace-nowrap px-10 py-6 text-right">
										<button
											type="button"
											className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 text-[10px] font-black uppercase tracking-widest text-gray-600 dark:text-gray-400 hover:border-primary-900 dark:hover:border-primary-400 hover:text-primary-900 dark:hover:text-primary-400 hover:shadow-sm transition-all"
										>
											<Download className="h-4 w-4" />
											Export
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

export default Report;
