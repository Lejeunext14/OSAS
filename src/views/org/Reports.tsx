import React, { useState } from "react";
import { Card } from "flowbite-react";
import { Download, FileBarChart, PieChart, Activity, Users2 } from "lucide-react";
import ExportConfigModal from "../../components/org/ExportConfigModal";

const reports = [
	{ id: "missing", label: "Missing requirements report", desc: "List students with incomplete documentation", icon: Activity },
	{ id: "compliance", label: "Student compliance report", desc: "Overall organization compliance analytics", icon: PieChart },
	{ id: "history", label: "Submission history", desc: "Full audit log of institutional data uploads", icon: FileBarChart },
	{ id: "members", label: "Organization member list", desc: "Detailed register of all associated students", icon: Users2 },
];

const Reports: React.FC = () => {
	const [selectedReport, setSelectedReport] = useState<string | null>(null);

	return (
		<div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20">
			<Card className="border-none shadow-sm overflow-hidden relative p-8 bg-white dark:bg-gray-900">
				<div className="absolute top-0 right-0 p-12 opacity-[0.03] dark:opacity-[0.05] pointer-events-none text-gray-900 dark:text-white">
					<FileBarChart size={160} />
				</div>

				<div className="relative z-10 flex items-center gap-6 text-left">
					<div className="p-4 rounded-2xl bg-primary-900/5 dark:bg-primary-400/10 text-primary-900 dark:text-primary-400">
						<FileBarChart size={32} />
					</div>
					<div>
						<h2 className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Intelligence Hub</h2>
						<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">Generate analytics and compliance exports</p>
					</div>
				</div>
			</Card>

			<div className="grid grid-cols-1 gap-6">
				{reports.map((report) => (
					<Card 
						key={report.id} 
						className="border-none shadow-sm group hover:shadow-md transition-all p-8 bg-white dark:bg-gray-900 text-left"
					>
						<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
							<div className="flex items-center gap-6">
								<div className="h-14 w-14 rounded-2xl bg-gray-50 dark:bg-gray-800 flex items-center justify-center text-primary-900 dark:text-primary-400 group-hover:bg-primary-900 dark:group-hover:bg-primary-400 group-hover:text-white dark:group-hover:text-black transition-all duration-300 shadow-sm">
									<report.icon size={24} />
								</div>
								<div>
									<p className="text-xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight leading-none mb-1.5">{report.label}</p>
									<p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-[0.15em]">{report.desc}</p>
								</div>
							</div>
							<button
								type="button"
								onClick={() => setSelectedReport(report.label)}
								className="inline-flex items-center justify-center gap-2 rounded-2xl bg-primary-900 dark:bg-primary-800 px-8 py-4 text-[10px] font-black uppercase tracking-widest text-white transition hover:bg-black dark:hover:bg-primary-700 shadow-lg shadow-primary-900/10 dark:shadow-primary-900/20 active:scale-95"
							>
								<Download className="h-4 w-4" />
								Configure Export
							</button>
						</div>
					</Card>
				))}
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
