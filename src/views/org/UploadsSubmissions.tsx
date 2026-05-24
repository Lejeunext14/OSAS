import React from "react";
import { Card } from "flowbite-react";
import { FileUp, Send, Upload } from "lucide-react";

const submissions = [
	{ file: "Member list - May 2026.csv", destination: "SAS", status: "Submitted" },
	{ file: "Officer roster.pdf", destination: "Admin", status: "Received" },
	{ file: "Clearance endorsement.xlsx", destination: "SAS", status: "Draft" },
];

const UploadsSubmissions: React.FC = () => {
	return (
		<div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
			{/* Action Header */}
			<Card className="border-none shadow-sm overflow-hidden relative p-8 bg-white dark:bg-gray-900">
				<div className="absolute top-0 right-0 p-12 opacity-[0.03] dark:opacity-[0.05] pointer-events-none text-gray-900 dark:text-white">
					<Upload size={160} />
				</div>
				
				<div className="relative z-10 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
					<div className="space-y-2">
						<h2 className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Data Pipeline</h2>
						<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Submit organization records for institutional review</p>
					</div>
					
					<div className="flex flex-col sm:flex-row gap-4">
						<div className="relative group">
							<div className="absolute -inset-0.5 bg-gradient-to-r from-primary-600 to-primary-900 rounded-2xl blur opacity-20 group-hover:opacity-40 transition duration-300"></div>
							<button
								type="button"
								className="relative w-full sm:w-auto inline-flex items-center justify-center gap-3 rounded-2xl bg-primary-900 dark:bg-primary-800 px-8 py-4 text-xs font-black uppercase tracking-widest text-white transition hover:bg-black dark:hover:bg-primary-700"
							>
								<FileUp className="h-5 w-5" />
								Initiate Upload
							</button>
						</div>
					</div>
				</div>
			</Card>

			{/* Submission Grid */}
			<div className="grid grid-cols-1 gap-8 md:grid-cols-3">
				{submissions.map((submission) => (
					<Card key={submission.file} className="border-none shadow-sm group hover:shadow-md transition-all p-8 flex flex-col bg-white dark:bg-gray-900">
						<div className="flex items-center justify-between mb-8">
							<div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800 text-primary-900 dark:text-primary-400 group-hover:bg-primary-900 dark:group-hover:bg-primary-400 group-hover:text-white dark:group-hover:text-black transition-all duration-300">
								<Send size={20} />
							</div>
							<span className={`inline-flex rounded-xl px-4 py-1.5 text-[9px] font-black uppercase tracking-widest ring-1 ring-inset ${
								submission.status === "Submitted" 
									? "bg-green-50 text-green-700 dark:text-green-500 ring-green-600/10 dark:ring-green-400/20" 
									: submission.status === "Received"
										? "bg-blue-50 text-blue-700 dark:text-blue-500 ring-blue-600/10 dark:ring-blue-400/20"
										: "bg-amber-50 text-amber-700 dark:text-amber-500 ring-amber-600/10 dark:ring-amber-400/20"
							}`}>
								{submission.status}
							</span>
						</div>
						<div className="flex-1">
							<p className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight leading-tight mb-2">{submission.file}</p>
							<div className="flex items-center gap-2 text-gray-400 dark:text-gray-500">
								<span className="text-[10px] font-bold uppercase tracking-widest">Routing To:</span>
								<span className="text-[10px] font-black uppercase tracking-widest text-gray-600 dark:text-gray-300 bg-gray-50 dark:bg-gray-800 px-2 py-0.5 rounded-lg border border-gray-100 dark:border-gray-700">{submission.destination}</span>
							</div>
						</div>
						<button className="mt-8 w-full py-3 rounded-xl bg-gray-50 dark:bg-gray-800 text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 hover:text-primary-900 dark:hover:text-primary-400 hover:bg-primary-50 dark:hover:bg-primary-900/10 transition-all border border-transparent hover:border-primary-100 dark:hover:border-primary-800">
							View Log
						</button>
					</Card>
				))}
			</div>
		</div>
	);
};

export default UploadsSubmissions;
