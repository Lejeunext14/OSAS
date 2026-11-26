import React from "react";
import { ArrowRightLeft, Loader2 } from "lucide-react";
import CustomModal from "../shared/CustomModal";

interface CarryOverSemesterModalProps {
	show: boolean;
	onClose: () => void;
	onConfirm: () => Promise<void> | void;
	termLabel: string;
	isLoading?: boolean;
}

const CarryOverSemesterModal: React.FC<CarryOverSemesterModalProps> = ({
	show,
	onClose,
	onConfirm,
	termLabel,
	isLoading = false,
}) => {
	return (
		<CustomModal
			show={show}
			onClose={isLoading ? () => {} : onClose}
			title="Carry Over Last Semester"
			subtitle="Semester enrollment rollover"
			icon={ArrowRightLeft}
			iconColor="text-blue-600 dark:text-blue-400"
			maxWidth="max-w-lg"
		>
			<div className="space-y-6">
				<div className="p-5 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 text-left">
					<h4 className="text-base font-bold text-gray-900 dark:text-gray-100 leading-snug">
						Carry over last semester&apos;s approved students into {termLabel}?
					</h4>
					<p className="mt-3 text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
						They will be added as Pending ID Validation. No student is approved and no clearance requirements are created until SAS validates their physical ID.
					</p>
				</div>

				<div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100 dark:border-gray-800">
					<button
						type="button"
						onClick={onClose}
						disabled={isLoading}
						className="px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors disabled:opacity-50"
					>
						Cancel
					</button>
					<button
						type="button"
						onClick={onConfirm}
						disabled={isLoading}
						className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md hover:shadow-lg transition-all flex items-center gap-2 disabled:opacity-50"
					>
						{isLoading ? (
							<>
								<Loader2 className="w-4 h-4 animate-spin" />
								<span>Carrying Over...</span>
							</>
						) : (
							<>
								<ArrowRightLeft className="w-4 h-4" />
								<span>Carry Over Students</span>
							</>
						)}
					</button>
				</div>
			</div>
		</CustomModal>
	);
};

export default CarryOverSemesterModal;
