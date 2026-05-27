import React, { useState } from "react";
import { Card } from "flowbite-react";
import { FileUp, Send, Upload, Trash2, Search, History } from "lucide-react";
import InitiateUploadModal, { type Submission } from "../../components/org/InitiateUploadModal";
import SubmissionLogModal from "../../components/org/SubmissionLogModal";

const UploadsSubmissions: React.FC = () => {
	const [submissions, setSubmissions] = useState<Submission[]>([
		{ id: "1", file: "Member list - May 2026.csv", destination: "SAS", status: "Submitted", timestamp: "2026-05-24 10:30 AM" },
		{ id: "2", file: "Officer roster.pdf", destination: "SAS", status: "Received", timestamp: "2026-05-22 02:15 PM" },
		{ id: "3", file: "Requirements endorsement.xlsx", destination: "SAS", status: "Draft", timestamp: "2026-05-26 09:00 AM" },
	]);

	const [showUploadModal, setShowAddModal] = useState(false);
	const [selectedSubmission, setSelectedSubmission] = useState<Submission | null>(null);

	const handleUpload = (data: Omit<Submission, 'id' | 'timestamp' | 'status'>) => {
		const newSubmission: Submission = {
			id: Math.random().toString(36).substr(2, 9),
			file: data.file,
			destination: data.destination,
			status: "Submitted",
			timestamp: new Date().toLocaleString()
		};
		setSubmissions([newSubmission, ...submissions]);
	};

	const handleDelete = (id: string) => {
		setSubmissions(submissions.filter(s => s.id !== id));
	};

	return (
		<div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20">
			{/* Action Header */}
			<Card className="border-none shadow-sm overflow-hidden relative p-8 bg-white dark:bg-gray-900">
				<div className="absolute top-0 right-0 p-12 opacity-[0.03] dark:opacity-[0.05] pointer-events-none text-gray-900 dark:text-white">
					<Upload size={160} />
				</div>
				
				<div className="relative z-10 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between text-left">
					<div className="space-y-2">
						<h2 className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Submission History</h2>
						<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Submit organization records for institutional review</p>
					</div>
					
					<div className="flex flex-col sm:flex-row gap-4">
						<div className="relative group">
							<div className="absolute -inset-0.5 bg-gradient-to-r from-primary-600 to-primary-900 rounded-2xl blur opacity-20 group-hover:opacity-40 transition duration-300"></div>
							<button
								type="button"
								onClick={() => setShowAddModal(true)}
								className="relative w-full sm:w-auto inline-flex items-center justify-center gap-3 rounded-2xl bg-primary-900 dark:bg-primary-800 px-8 py-4 text-xs font-black uppercase tracking-widest text-white transition hover:bg-black dark:hover:bg-primary-700 shadow-xl shadow-primary-900/20"
							>
								<FileUp className="h-5 w-5" />
								Upload Document
							</button>
						</div>
					</div>
				</div>
			</Card>

			{/* Submission Grid */}
			<div className="grid grid-cols-1 gap-8 md:grid-cols-2 xl:grid-cols-3">
				{submissions.map((submission) => (
					<Card key={submission.id} className="border-none shadow-sm group hover:shadow-md transition-all p-8 flex flex-col bg-white dark:bg-gray-900 text-left">
						<div className="flex items-center justify-between mb-8">
							<div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800 text-primary-900 dark:text-primary-400 group-hover:bg-primary-900 dark:group-hover:bg-primary-400 group-hover:text-white dark:group-hover:text-black transition-all duration-300 shadow-sm">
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
						<div className="flex-1 space-y-4">
							<div>
								<p className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight leading-tight mb-2 truncate" title={submission.file}>
									{submission.file}
								</p>
								<div className="flex items-center gap-2 text-gray-400 dark:text-gray-500">
									<span className="text-[10px] font-bold uppercase tracking-widest">Routing To:</span>
									<span className="text-[10px] font-black uppercase tracking-widest text-gray-600 dark:text-gray-300 bg-gray-50 dark:bg-gray-800 px-2 py-0.5 rounded-lg border border-gray-100 dark:border-gray-700">{submission.destination}</span>
								</div>
							</div>
							<div className="flex items-center gap-2 text-gray-400 dark:text-gray-500">
								<History size={12} />
								<span className="text-[10px] font-bold uppercase tracking-widest">{submission.timestamp}</span>
							</div>
						</div>
						<div className="mt-8 flex gap-3">
							<button 
								onClick={() => setSelectedSubmission(submission)}
								className="flex-1 py-3 rounded-xl bg-gray-300 dark:bg-gray-800 text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 hover:text-primary-900 dark:hover:text-primary-400 hover:bg-primary-50 dark:hover:bg-primary-900/10 transition-all border border-transparent hover:border-primary-100 dark:hover:border-primary-800"
							>
								View Log
							</button>
							{submission.status === "Draft" && (
								<button 
									onClick={() => handleDelete(submission.id)}
									className="p-3 rounded-xl bg-red-50 dark:bg-red-900/10 text-red-500 hover:bg-red-500 hover:text-white transition-all shadow-sm shadow-red-500/10"
								>
									<Trash2 size={16} />
								</button>
							)}
						</div>
					</Card>
				))}
				{submissions.length === 0 && (
					<div className="col-span-full py-20 text-center border-2 border-dashed border-gray-100 dark:border-gray-800 rounded-[3rem]">
						<Search size={48} className="mx-auto mb-4 text-gray-300" />
						<p className="text-lg font-black text-gray-400 uppercase tracking-tight">No Submissions Detected</p>
						<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">Initiate an upload to start the pipeline</p>
					</div>
				)}
			</div>

			<InitiateUploadModal 
				show={showUploadModal}
				onClose={() => setShowAddModal(false)}
				onUpload={handleUpload}
			/>

			<SubmissionLogModal 
				show={!!selectedSubmission}
				onClose={() => setSelectedSubmission(null)}
				submission={selectedSubmission}
			/>
		</div>
	);
};

export default UploadsSubmissions;
