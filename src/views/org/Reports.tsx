import React from "react";
import { Card } from "flowbite-react";
import { Download, FileBarChart } from "lucide-react";

const reports = [
	"Missing requirements report",
	"Student compliance report",
	"Submission history",
	"Organization member list",
];

const Reports: React.FC = () => {
	return (
		<div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
			<Card className="border-none shadow-sm overflow-hidden relative p-8 bg-white dark:bg-gray-900">
				<div className="absolute top-0 right-0 p-12 opacity-[0.03] dark:opacity-[0.05] pointer-events-none text-gray-900 dark:text-white">
					<FileBarChart size={160} />
				</div>

				<div className="relative z-10 flex items-center gap-6">
					<div className="p-4 rounded-2xl bg-primary-900/5 dark:bg-primary-400/10 text-primary-900 dark:text-primary-400">
						<FileBarChart size={32} />
					</div>
					<div>
						<h2 className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Intelligence Hub</h2>
						<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">Generate analytics and compliance exports</p>
					</div>
				</div>
			</Card>

			<div className="grid grid-cols-1 gap-4">
				{reports.map((report) => (
					<Card 
						key={report} 
						className="border-none shadow-sm group hover:shadow-md transition-all p-8 bg-white dark:bg-gray-900"
					>
						<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
							<div className="flex items-center gap-6">
								<div className="h-12 w-12 rounded-2xl bg-gray-50 dark:bg-gray-800 flex items-center justify-center text-primary-900 dark:text-primary-400 group-hover:bg-primary-900 dark:group-hover:bg-primary-400 group-hover:text-white dark:group-hover:text-black transition-all duration-300">
									<FileBarChart size={20} />
								</div>
								<div>
									<p className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">{report}</p>
									<p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-0.5">Automated System Report</p>
								</div>
							</div>
							<button
								type="button"
								className="inline-flex items-center justify-center gap-2 rounded-2xl bg-primary-900 dark:bg-primary-800 px-8 py-3 text-[10px] font-black uppercase tracking-widest text-white transition hover:bg-black dark:hover:bg-primary-700 shadow-lg shadow-primary-900/10 dark:shadow-primary-900/20"
							>
								<Download className="h-4 w-4" />
								Export Data
							</button>
						</div>
					</Card>
				))}
			</div>
		</div>
	);
};

export default Reports;
