import React, { useState } from "react";
import { ShieldCheck, AlertTriangle, Loader2 } from "lucide-react";
import CustomModal from "./CustomModal";

interface VerifyStudentIdModalProps {
	show: boolean;
	onClose: () => void;
	onConfirm: () => Promise<void> | void;
	studentName: string;
	schoolId: string;
	birthdate?: string;
	course?: string;
	yearLevel?: string | number;
	section?: string;
	campus?: string;
	isLoading?: boolean;
}

export const VerifyStudentIdModal: React.FC<VerifyStudentIdModalProps> = ({
	show,
	onClose,
	onConfirm,
	studentName,
	schoolId,
	birthdate,
	course,
	yearLevel,
	section,
	campus,
	isLoading = false,
}) => {
	const [submitting, setSubmitting] = useState(false);

	const handleConfirm = async () => {
		try {
			setSubmitting(true);
			await onConfirm();
		} finally {
			setSubmitting(false);
		}
	};

	const busy = isLoading || submitting;

	return (
		<CustomModal
			show={show}
			onClose={busy ? () => {} : onClose}
			title="Physical ID Verification"
			subtitle="SAS In-Person Credential Inspection"
			icon={ShieldCheck}
			iconColor="text-amber-600 dark:text-amber-400"
			maxWidth="max-w-lg"
		>
			<div className="space-y-6">
				{/* Primary Confirmation Notice */}
				<div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-left">
					<div className="flex items-start gap-3">
						<ShieldCheck className="w-6 h-6 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
						<div className="space-y-1.5">
							<h4 className="text-sm font-bold text-gray-900 dark:text-gray-100 leading-snug">
								Physically verify student ID and approve account for {studentName} ({schoolId})?
							</h4>
							<p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
								This confirms you have inspected their physical Student ID card, verified the spelling of their name and credentials, and wish to activate their account.
							</p>
						</div>
					</div>
				</div>

				{/* Declared Student Credentials Card */}
				<div className="rounded-2xl border border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/40 p-4 space-y-3 text-left">
					<div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">
						Cross-Reference Credentials
					</div>
					<div className="grid grid-cols-2 gap-3 text-xs">
						<div>
							<span className="text-gray-500 dark:text-gray-400 block text-[10px] uppercase font-semibold">
								Full Name
							</span>
							<span className="font-bold text-gray-900 dark:text-white text-sm">
								{studentName}
							</span>
						</div>
						<div>
							<span className="text-gray-500 dark:text-gray-400 block text-[10px] uppercase font-semibold">
								School ID
							</span>
							<span className="font-bold text-primary-700 dark:text-primary-400 font-mono text-sm">
								{schoolId}
							</span>
						</div>
						{course && (
							<div>
								<span className="text-gray-500 dark:text-gray-400 block text-[10px] uppercase font-semibold">
									Course / Program
								</span>
								<span className="font-semibold text-gray-800 dark:text-gray-200">
									{course}
								</span>
							</div>
						)}
						{(yearLevel || section) && (
							<div>
								<span className="text-gray-500 dark:text-gray-400 block text-[10px] uppercase font-semibold">
									Year & Section
								</span>
								<span className="font-semibold text-gray-800 dark:text-gray-200">
									Year {yearLevel} - Section {section}
								</span>
							</div>
						)}
						{birthdate && (
							<div>
								<span className="text-gray-500 dark:text-gray-400 block text-[10px] uppercase font-semibold">
									Birthdate
								</span>
								<span className="font-semibold text-gray-800 dark:text-gray-200">
									{birthdate}
								</span>
							</div>
						)}
						{campus && (
							<div>
								<span className="text-gray-500 dark:text-gray-400 block text-[10px] uppercase font-semibold">
									Campus
								</span>
								<span className="font-semibold text-gray-800 dark:text-gray-200">
									{campus}
								</span>
							</div>
						)}
					</div>
				</div>

				{/* Audit Notice */}
				<div className="flex items-start gap-2 text-[11px] text-gray-500 dark:text-gray-400 italic text-left">
					<AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
					<span>
						An immutable audit log will record your administrator ID, the verification timestamp, and the activated student ID.
					</span>
				</div>

				{/* Action Buttons */}
				<div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100 dark:border-gray-800">
					<button
						type="button"
						onClick={onClose}
						disabled={busy}
						className="px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors disabled:opacity-50"
					>
						Cancel
					</button>
					<button
						type="button"
						onClick={handleConfirm}
						disabled={busy}
						className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-md hover:shadow-lg transition-all flex items-center gap-2 disabled:opacity-50"
					>
						{busy ? (
							<>
								<Loader2 className="w-4 h-4 animate-spin" />
								<span>Verifying...</span>
							</>
						) : (
							<>
								<ShieldCheck className="w-4 h-4" />
								<span>Approve & Activate Account</span>
							</>
						)}
					</button>
				</div>
			</div>
		</CustomModal>
	);
};

export default VerifyStudentIdModal;
