import React from "react";
import { Card } from "flowbite-react";
import { Download, FileText } from "lucide-react";

const ClearanceForm: React.FC = () => {
	return (
		<div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
			<Card className="border-none shadow-sm overflow-hidden relative p-10 bg-white dark:bg-gray-900">
				<div className="absolute top-0 right-0 p-12 opacity-[0.03] dark:opacity-[0.05] pointer-events-none text-gray-900 dark:text-white">
					<FileText size={160} />
				</div>

				<div className="relative z-10 flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
					<div className="flex items-start gap-6">
						<div className="p-4 rounded-2xl bg-primary-900/5 dark:bg-primary-400/10 text-primary-900 dark:text-primary-400 mt-1">
							<FileText size={32} />
						</div>
						<div>
							<h2 className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Clearance Form</h2>
							<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1 max-w-xl leading-relaxed">
								Official institutional clearance document. Required for final submission and validation across all campus departments.
							</p>
						</div>
					</div>
					
					<div className="relative group">
						<div className="absolute -inset-0.5 bg-gradient-to-r from-primary-600 to-primary-900 rounded-2xl blur opacity-20 group-hover:opacity-40 transition duration-300"></div>
						<button
							type="button"
							className="relative w-full md:w-auto inline-flex items-center justify-center gap-3 rounded-2xl bg-primary-900 dark:bg-primary-800 px-10 py-5 text-xs font-black uppercase tracking-widest text-white transition hover:bg-black dark:hover:bg-primary-700 shadow-xl shadow-primary-900/20"
						>
							<Download className="h-5 w-5" />
							Download Form
						</button>
					</div>
				</div>
			</Card>
		</div>
	);
};

export default ClearanceForm;
