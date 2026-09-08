import React, { useState } from "react";
import { Card, Button } from "flowbite-react";
import { FileBarChart, Activity, Users2, ShieldCheck, FileSpreadsheet, FileText as FilePdf } from "lucide-react";
import ExportConfigModal from "../../components/org/ExportConfigModal";
import PieChart from "../../components/shared/PieChart";

const Reports: React.FC = () => {
	const [selectedReport, setSelectedReport] = useState<string | null>(null);

	const complianceData = [
		{ label: "Fully Compliant", value: 65, color: "#065f46" }, // primary-900
		{ label: "Missing Some", value: 25, color: "#d97706" }, // amber-600
		{ label: "No Records", value: 10, color: "#991b1b" }, // red-800
	];

	const reportCategories = [
		{ id: "missing", label: "Deficiency Ledger", desc: "List students with incomplete documentation", icon: Activity },
		{ id: "compliance", label: "Clearance Requirements", desc: "Summary of organization clearance requirements", icon: ShieldCheck },
		{ id: "history", label: "Upload History", desc: "Full log of organization data uploads", icon: FileBarChart },
		{ id: "members", label: "Member Register", desc: "Detailed register of all associated students", icon: Users2 },
	];

	return (
		<div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-32">
			{/* Action Header */}
			<Card className="border-none shadow-sm overflow-hidden relative p-8 bg-white dark:bg-gray-900">
				<div className="absolute top-0 right-0 p-12 opacity-[0.03] dark:opacity-[0.05] pointer-events-none text-gray-900 dark:text-white">
					<FileBarChart size={160} />
				</div>

				<div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8 text-left">
					<div className="flex items-center gap-6">
						<div className="p-4 rounded-2xl bg-primary-900/5 dark:bg-primary-400/10 text-primary-900 dark:text-primary-400">
							<FileBarChart size={32} />
						</div>
						<div>
							<h2 className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Reports Center</h2>
							<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">Institutional analytics and compliance monitoring</p>
						</div>
					</div>
					<div className="flex gap-4">
						<Button color="gray" className="rounded-2xl border-gray-100 dark:border-gray-800 uppercase text-[10px] font-black tracking-widest h-12">
							<FileSpreadsheet className="h-4 w-4 mr-2" />
							Export Sheets
						</Button>
						<Button className="bg-primary-900 hover:bg-black rounded-2xl uppercase text-[10px] font-black tracking-widest h-12 shadow-xl shadow-primary-900/20">
							<FilePdf className="h-4 w-4 mr-2" />
							Generate PDF
						</Button>
					</div>
				</div>
			</Card>

			<div className="grid grid-cols-1 xl:grid-cols-3 gap-10">
				<div className="xl:col-span-2 space-y-10">
					{/* Requirements Analytics */}
					<Card className="border-none shadow-sm p-10 bg-white dark:bg-gray-900 rounded-4xl">
						<div className="flex items-center justify-between mb-12 text-left">
							<div className="space-y-1">
								<h3 className="text-xl font-black text-gray-900 dark:text-white uppercase tracking-tight">Requirements Compliance</h3>
								<p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Real-time member status distribution</p>
							</div>
							<div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700">
								<Activity size={14} className="text-green-500" />
								<span className="text-[10px] font-black text-gray-900 dark:text-gray-100 uppercase tracking-widest">Live Data</span>
							</div>
						</div>
						
						<div className="py-6">
							<PieChart data={complianceData} size={280} />
						</div>
					</Card>

					{/* Available Reports List */}
					<div className="grid grid-cols-1 md:grid-cols-2 gap-6">
						{reportCategories.map((report) => (
							<button 
								key={report.id}
								onClick={() => setSelectedReport(report.label)}
								className="group flex items-start gap-6 p-8 rounded-4xl bg-white dark:bg-gray-900 border border-transparent hover:border-primary-900/20 hover:shadow-2xl hover:shadow-primary-900/5 transition-all text-left shadow-sm"
							>
								<div className="p-4 rounded-2xl bg-gray-50 dark:bg-gray-800 text-primary-900 dark:text-primary-400 group-hover:bg-primary-900 dark:group-hover:bg-primary-400 group-hover:text-white dark:group-hover:text-black transition-all">
									<report.icon size={24} />
								</div>
								<div className="space-y-2">
									<p className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">{report.label}</p>
									<p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest leading-relaxed">{report.desc}</p>
								</div>
							</button>
						))}
					</div>
				</div>

				<div className="space-y-10">
					{/* Quick Stats Summary */}
					<Card className="border-none shadow-sm p-8 bg-white dark:bg-gray-900 rounded-4xl text-left">
						<h3 className="text-xs font-black text-gray-400 uppercase tracking-[0.2em] mb-8">Performance KPIs</h3>
						<div className="space-y-10">
							{[
								{ label: "Avg. Completion Time", val: "4.2 Days", color: "text-blue-600" },
								{ label: "Outstanding Fees", val: "₱12,450", color: "text-red-600" },
								{ label: "Active Members", val: "142", color: "text-primary-900" },
								{ label: "Approval Rating", val: "94.8%", color: "text-green-600" },
							].map((stat, i) => (
								<div key={i} className="relative">
									<p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1">{stat.label}</p>
									<p className={`text-2xl font-black ${stat.color} dark:text-white tracking-tighter`}>{stat.val}</p>
									<div className="absolute top-0 right-0 h-10 w-1 bg-gray-100 dark:bg-gray-800 rounded-full" />
								</div>
							))}
						</div>
					</Card>

					{/* System Integrity Notification (Reuse from Dashboard pattern) */}
					<Card className="border-none shadow-sm bg-primary-900 dark:bg-primary-950 p-8 rounded-4xl text-left relative overflow-hidden">
						<div className="absolute top-0 right-0 p-8 opacity-10 text-white pointer-events-none">
							<Activity size={80} />
						</div>
						<div className="relative z-10 space-y-4">
							<div className="flex items-center gap-2 text-[10px] font-black text-primary-200 uppercase tracking-[0.2em]">
								<ShieldCheck size={12} />
								Institutional Sync
							</div>
							<p className="text-xs font-bold text-white leading-relaxed opacity-90">
								All reports are verified against the registrar's official master list. Compliance data is synchronized every 15 minutes.
							</p>
						</div>
					</Card>
				</div>
			</div>

			<ExportConfigModal 
				show={!!selectedReport}
				onClose={() => setSelectedReport(null)}
				reportName={selectedReport || ""}
			/>
		</div>
	);
};

export default Reports;
