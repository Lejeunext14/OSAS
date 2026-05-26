import React from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "flowbite-react";
import { CheckCircle2, ClipboardList, LayoutDashboard, History, AlertCircle, FileCheck } from "lucide-react";

const requirements = [
	{ name: "Student ID copy", status: "Submitted", date: "May 20, 2026", type: "Digital ID" },
	{ name: "Enrollment form", status: "Submitted", date: "May 21, 2026", type: "Document" },
	{ name: "Clearance request form", status: "Pending", date: "Required", type: "Form Entry" },
	{ name: "Organization endorsement", status: "Not required", date: "Auto-waived", type: "Exemption" },
];

const RequirementsChecklist: React.FC = () => {
	const navigate = useNavigate();

	return (
		<div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-7xl mx-auto pb-20">
			{/* Action Header Card - Aligned with Admin/Org */}
			<Card className="border-none shadow-sm overflow-hidden relative p-8 bg-white dark:bg-gray-900">
				<div className="absolute top-0 right-0 p-12 opacity-[0.03] dark:opacity-[0.05] pointer-events-none text-gray-900 dark:text-white">
					<ClipboardList size={160} />
				</div>

				<div className="relative z-10 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between text-left">
					<div className="space-y-2">
						<div className="flex items-center gap-4 mb-4">
							<div className="p-4 rounded-2xl bg-primary-900/5 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400 shadow-sm">
								<ClipboardList size={32} />
							</div>
							<div>
								<h2 className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Requirements</h2>
								<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">Institutional Compliance Checklist</p>
							</div>
						</div>
					</div>
					
					<button 
						onClick={() => navigate('/student')}
						className="flex items-center gap-3 px-8 py-4 rounded-2xl bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 text-[10px] font-black uppercase tracking-widest hover:scale-105 transition-all shadow-lg shadow-gray-900/10 active:scale-95"
					>
						<LayoutDashboard size={14} />
						Return to Overview
					</button>
				</div>
			</Card>

			{/* Main Content List */}
			<div className="space-y-4">
				<h3 className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em] ml-2 text-left">Fulfillment Status</h3>
				{requirements.map((item) => (
					<Card
						key={item.name}
						className="border-none shadow-sm group hover:shadow-md transition-all p-8 bg-white dark:bg-gray-900 text-left"
					>
						<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
							<div className="flex items-center gap-8">
								<div className={`p-4 rounded-2xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-700 transition-all duration-300 shadow-sm ${
									item.status === "Submitted" ? "text-green-600 dark:text-green-500" : "text-gray-400"
								}`}>
									{item.status === "Submitted" ? <FileCheck size={24} /> : <AlertCircle size={24} />}
								</div>
								<div>
									<div className="flex items-center gap-3 mb-1">
										<p className="text-xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight leading-none">{item.name}</p>
										<span className="px-2 py-0.5 rounded-lg bg-gray-50 dark:bg-gray-800 text-[9px] font-black uppercase text-gray-400 dark:text-gray-500 tracking-widest border border-gray-100 dark:border-gray-700">
											{item.type}
										</span>
									</div>
									<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">{item.date}</p>
								</div>
							</div>
							<div className="mt-4 sm:mt-0">
								<span className={`inline-flex rounded-2xl px-6 py-2.5 text-[10px] font-black uppercase tracking-[0.2em] ring-1 ring-inset ${
									item.status === "Submitted"
										? "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 ring-green-600/10 dark:ring-green-500/20"
										: item.status === "Pending"
											? "bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 ring-amber-600/10 dark:ring-amber-500/20"
											: "bg-gray-50 dark:bg-gray-800 text-gray-500 dark:text-gray-400 ring-gray-200 dark:ring-gray-700"
								}`}>
									{item.status}
								</span>
							</div>
						</div>
					</Card>
				))}
			</div>

			{/* System Notice */}
			<div className="flex items-center gap-6 p-8 rounded-[2.5rem] border-2 border-dashed border-gray-100 dark:border-gray-800 text-left">
				<div className="h-12 w-12 rounded-2xl bg-gray-50 dark:bg-gray-800 flex items-center justify-center text-gray-400 shrink-0">
					<History size={20} />
				</div>
				<div>
					<p className="text-xs font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Requirement Archival</p>
					<p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1 max-w-xl">
						Documents are stored in the institutional record for 4 academic years. Contact your department registrar for physical file retrieval.
					</p>
				</div>
			</div>
		</div>
	);
};

export default RequirementsChecklist;
