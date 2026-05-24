import React from "react";
import { Card } from "flowbite-react";
import { CheckCircle2, ClipboardList, Upload } from "lucide-react";

const requirements = [
	{ name: "Student ID copy", status: "Submitted" },
	{ name: "Enrollment form", status: "Submitted" },
	{ name: "Clearance request form", status: "Pending" },
	{ name: "Organization endorsement", status: "Not required" },
];

const RequirementsChecklist: React.FC = () => {
	return (
		<div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
			<Card className="border-none shadow-sm overflow-hidden relative p-8 bg-white dark:bg-gray-900">
				<div className="absolute top-0 right-0 p-12 opacity-[0.03] dark:opacity-[0.05] pointer-events-none text-gray-900 dark:text-white">
					<ClipboardList size={160} />
				</div>

				<div className="relative z-10 flex flex-col gap-8 sm:flex-row sm:items-center sm:justify-between">
					<div className="flex items-center gap-6">
						<div className="p-4 rounded-2xl bg-primary-900/5 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
							<ClipboardList size={32} />
						</div>
						<div>
							<h2 className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Requirements</h2>
							<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">Pre-clearance documentation checklist</p>
						</div>
					</div>
					
					<div className="relative group">
						<div className="absolute -inset-0.5 bg-gradient-to-r from-primary-600 to-primary-900 rounded-2xl blur opacity-20 group-hover:opacity-40 transition duration-300"></div>
						<button
							type="button"
							className="relative w-full sm:w-auto inline-flex items-center justify-center gap-3 rounded-2xl bg-primary-900 dark:bg-primary-800 px-8 py-4 text-xs font-black uppercase tracking-widest text-white transition hover:bg-black dark:hover:bg-primary-700"
						>
							<Upload className="h-5 w-5" />
							Upload Document
						</button>
					</div>
				</div>

				<div className="mt-12 space-y-4 relative z-10">
					{requirements.map((item) => (
						<div 
							key={item.name} 
							className="flex flex-col sm:flex-row sm:items-center justify-between rounded-3xl border border-gray-50 dark:border-gray-800 bg-gray-50/30 dark:bg-gray-800/30 p-6 hover:border-primary-100 dark:hover:border-primary-800 hover:bg-white dark:hover:bg-gray-800 hover:shadow-sm transition-all duration-300 group"
						>
							<div className="flex items-center gap-6">
								<div className="p-3 rounded-xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-700 text-primary-900 dark:text-primary-400 group-hover:bg-primary-900 dark:group-hover:bg-primary-400 group-hover:text-white dark:group-hover:text-black transition-colors duration-300 shadow-sm">
									<CheckCircle2 className="h-5 w-5" />
								</div>
								<p className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">{item.name}</p>
							</div>
							<div className="mt-4 sm:mt-0">
								<span className="inline-flex rounded-2xl bg-white dark:bg-gray-900 px-6 py-2 text-[10px] font-black uppercase tracking-[0.2em] text-gray-500 dark:text-gray-400 border border-gray-100 dark:border-gray-800 group-hover:border-primary-100 dark:group-hover:border-primary-800 transition-colors">
									{item.status}
								</span>
							</div>
						</div>
					))}
				</div>
			</Card>
		</div>
	);
};

export default RequirementsChecklist;
