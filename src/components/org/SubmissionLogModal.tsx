import React from "react";
import { Button } from "flowbite-react";
import { Send, CheckCircle2, ShieldCheck, FileText } from "lucide-react";
import CustomModal from "../shared/CustomModal";
import type { Submission } from './InitiateUploadModal';

interface SubmissionLogModalProps {
	show: boolean;
	onClose: () => void;
	submission: Submission | null;
}

const SubmissionLogModal: React.FC<SubmissionLogModalProps> = ({ show, onClose, submission }) => {
	if (!submission) return null;

	const getStatusColor = (status: string) => {
		switch (status) {
			case "Submitted": return "text-blue-600";
			case "Received": return "text-green-600";
			case "Draft": return "text-amber-500";
			default: return "text-gray-400";
		}
	};

	return (
		<CustomModal
			show={show}
			onClose={onClose}
			title="Submission Log"
			subtitle="Audit trail and routing details"
			icon={FileText}
		>
			<div className="space-y-10">
				{/* File Info Header */}
				<div className="flex items-center gap-6 p-6 rounded-[2rem] bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800">
					<div className="p-4 rounded-2xl bg-white dark:bg-gray-900 text-primary-900 dark:text-primary-400 shadow-sm">
						<FileText size={32} />
					</div>
					<div className="flex-1 text-left min-w-0">
						<p className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight truncate">{submission.file}</p>
						<div className="flex items-center gap-2 mt-1">
							<span className={`text-[10px] font-black uppercase tracking-widest ${getStatusColor(submission.status)}`}>
								{submission.status}
							</span>
							<span className="text-gray-300">•</span>
							<span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">ID: {submission.id}</span>
						</div>
					</div>
				</div>

				{/* Routing Details */}
				<div className="grid grid-cols-2 gap-4">
					<div className="p-5 rounded-2xl bg-gray-50 dark:bg-gray-800/30 border border-gray-50 dark:border-gray-800 text-left">
						<p className="text-[9px] font-black text-gray-400 uppercase tracking-[0.2em] mb-2">Destination</p>
						<p className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">{submission.destination}</p>
					</div>
					<div className="p-5 rounded-2xl bg-gray-50 dark:bg-gray-800/30 border border-gray-50 dark:border-gray-800 text-left">
						<p className="text-[9px] font-black text-gray-400 uppercase tracking-[0.2em] mb-2">Timestamp</p>
						<p className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight truncate">{submission.timestamp}</p>
					</div>
				</div>

				{/* Audit Timeline */}
				<div className="text-left px-2">
					<h3 className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em] mb-6">Activity Timeline</h3>
					<div className="space-y-8">
						<div className="flex gap-4 relative">
							<div className="absolute top-8 bottom-[-24px] left-4 w-0.5 bg-gray-100 dark:bg-gray-800" />
							<div className="z-10 w-8 h-8 rounded-full bg-green-50 dark:bg-green-900/20 flex items-center justify-center text-green-600 shrink-0">
								<Send size={14} />
							</div>
							<div className="pt-1">
								<p className="text-xs font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Record Initiated</p>
								<p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">{submission.timestamp}</p>
							</div>
						</div>

						<div className="flex gap-4 relative">
							{submission.status !== "Draft" && <div className="absolute top-8 bottom-[-24px] left-4 w-0.5 bg-gray-100 dark:bg-gray-800" />}
							<div className={`z-10 w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${submission.status !== "Draft" ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-600' : 'bg-gray-50 dark:bg-gray-800 text-gray-300'}`}>
								<ShieldCheck size={14} />
							</div>
							<div className="pt-1">
								<p className={`text-xs font-black uppercase tracking-tight ${submission.status !== "Draft" ? 'text-gray-900 dark:text-gray-100' : 'text-gray-400'}`}>Integrity Check</p>
								<p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">System-level Validation</p>
							</div>
						</div>

						{submission.status === "Received" && (
							<div className="flex gap-4">
								<div className="z-10 w-8 h-8 rounded-full bg-green-50 dark:bg-green-900/20 flex items-center justify-center text-green-600 shrink-0">
									<CheckCircle2 size={14} />
								</div>
								<div className="pt-1">
									<p className="text-xs font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Institutional Receipt</p>
									<p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">Awaiting Review by {submission.destination}</p>
								</div>
							</div>
						)}
					</div>
				</div>

				<div className="pt-4">
					<Button
						color="gray"
						onClick={onClose}
						className="w-full rounded-2xl border-none bg-gray-100 dark:bg-gray-800 uppercase text-[10px] font-black tracking-widest h-12"
					>
						Close Log
					</Button>
				</div>
			</div>
		</CustomModal>
	);
};

export default SubmissionLogModal;
