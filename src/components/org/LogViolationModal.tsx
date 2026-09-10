import React, { useState } from "react";
import { ShieldAlert, AlertTriangle } from "lucide-react";
import CustomModal from "../shared/CustomModal";
import { api, type CreateViolationPayload } from "../../services/api";
import { useToast } from "../../context/ToastContext";

interface LogViolationModalProps {
	show: boolean;
	onClose: () => void;
	studentId: string;
	studentName: string;
	/** Called after a violation is successfully created so the parent can refresh. */
	onViolationLogged: () => void;
}

const SEVERITY_OPTIONS = [
	{ value: "MINOR", label: "Minor", color: "text-yellow-600 dark:text-yellow-400", bg: "bg-yellow-50 dark:bg-yellow-900/20" },
	{ value: "MODERATE", label: "Moderate", color: "text-orange-600 dark:text-orange-400", bg: "bg-orange-50 dark:bg-orange-900/20" },
	{ value: "MAJOR", label: "Major", color: "text-red-600 dark:text-red-400", bg: "bg-red-50 dark:bg-red-900/20" },
	{ value: "GRAVE", label: "Grave", color: "text-rose-900 dark:text-rose-400", bg: "bg-rose-50 dark:bg-rose-900/30" },
] as const;

type Severity = (typeof SEVERITY_OPTIONS)[number]["value"];

const defaultForm = {
	offenseTitle: "",
	incidentDate: new Date().toISOString().slice(0, 10),
	severity: "MINOR" as Severity,
	description: "",
	sanctionDetails: "",
};

const LogViolationModal: React.FC<LogViolationModalProps> = ({
	show,
	onClose,
	studentId,
	studentName,
	onViolationLogged,
}) => {
	const toast = useToast();
	const [form, setForm] = useState({ ...defaultForm });
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const resetAndClose = () => {
		setForm({ ...defaultForm });
		setError(null);
		onClose();
	};

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		if (!form.offenseTitle.trim() || !form.description.trim()) return;

		setSubmitting(true);
		setError(null);
		try {
			const payload: CreateViolationPayload = {
				studentId,
				offenseTitle: form.offenseTitle.trim(),
				description: form.description.trim(),
				severity: form.severity,
				incidentDate: new Date(form.incidentDate).toISOString(),
				...(form.sanctionDetails.trim() ? { sanctionDetails: form.sanctionDetails.trim() } : {}),
			};
			await api.violations.create(payload);
			toast.success("Violation Logged", `Case filed against ${studentName}`);
			onViolationLogged();
			resetAndClose();
		} catch (err) {
			const msg = err instanceof Error ? err.message : "Failed to log violation. Please try again.";
			setError(msg);
		} finally {
			setSubmitting(false);
		}
	};

	const labelClass =
		"block text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-2";
	const inputClass =
		"w-full px-4 py-3 rounded-2xl border border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm font-medium text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-900/10 dark:focus:ring-primary-400/20 transition-all";

	return (
		<CustomModal
			show={show}
			onClose={resetAndClose}
			title="Log Violation"
			subtitle={`Filing a violation record against ${studentName}`}
			icon={ShieldAlert}
		>
			<form onSubmit={handleSubmit} className="space-y-6">
				{/* Error banner */}
				{error && (
					<div className="flex items-center gap-3 p-4 rounded-2xl bg-red-50 dark:bg-red-900/10 text-red-600 dark:text-red-400">
						<AlertTriangle size={18} className="shrink-0" />
						<p className="text-xs font-bold">{error}</p>
					</div>
				)}

				{/* Offense Title */}
				<div>
					<label className={labelClass}>Offense Title *</label>
					<input
						type="text"
						required
						maxLength={200}
						value={form.offenseTitle}
						onChange={(e) => setForm((f) => ({ ...f, offenseTitle: e.target.value }))}
						placeholder="e.g. Failure to attend mandatory assembly"
						className={inputClass}
					/>
				</div>

				{/* Incident Date + Severity — side by side */}
				<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
					<div>
						<label className={labelClass}>Incident Date *</label>
						<input
							type="date"
							required
							value={form.incidentDate}
							max={new Date().toISOString().slice(0, 10)}
							onChange={(e) => setForm((f) => ({ ...f, incidentDate: e.target.value }))}
							className={inputClass}
						/>
					</div>

					<div>
						<label className={labelClass}>Severity Level *</label>
						<div className="grid grid-cols-2 gap-2">
							{SEVERITY_OPTIONS.map((opt) => (
								<button
									type="button"
									key={opt.value}
									onClick={() => setForm((f) => ({ ...f, severity: opt.value }))}
									className={`px-3 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest border-2 transition-all ${
										form.severity === opt.value
											? `border-current ${opt.color} ${opt.bg}`
											: "border-gray-100 dark:border-gray-700 text-gray-400 dark:text-gray-500 bg-white dark:bg-gray-800 hover:border-gray-200 dark:hover:border-gray-600"
									}`}
								>
									{opt.label}
								</button>
							))}
						</div>
					</div>
				</div>

				{/* Description */}
				<div>
					<label className={labelClass}>Description *</label>
					<textarea
						required
						rows={4}
						maxLength={2000}
						value={form.description}
						onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
						placeholder="Describe the incident in detail..."
						className={`${inputClass} resize-none`}
					/>
					<p className="mt-1 text-[10px] text-gray-400 dark:text-gray-500 font-bold text-right">
						{form.description.length}/2000
					</p>
				</div>

				{/* Sanction Details (optional) */}
				<div>
					<label className={labelClass}>Sanction Details <span className="normal-case font-bold text-gray-300 dark:text-gray-600">(optional)</span></label>
					<textarea
						rows={2}
						maxLength={1000}
						value={form.sanctionDetails}
						onChange={(e) => setForm((f) => ({ ...f, sanctionDetails: e.target.value }))}
						placeholder="Proposed or imposed sanction..."
						className={`${inputClass} resize-none`}
					/>
				</div>

				{/* Severity reminder */}
				{(form.severity === "MAJOR" || form.severity === "GRAVE") && (
					<div className="flex items-start gap-3 p-4 rounded-2xl bg-red-50 dark:bg-red-900/10 border border-red-100 dark:border-red-900/20">
						<AlertTriangle size={16} className="text-red-500 shrink-0 mt-0.5" />
						<p className="text-[10px] font-bold text-red-600 dark:text-red-400 leading-relaxed uppercase tracking-wider">
							{form.severity === "GRAVE"
								? "Grave violations are subject to SAS review and may affect the student's Good Moral clearance."
								: "Major violations will be flagged for administrative review."}
						</p>
					</div>
				)}

				{/* Actions */}
				<div className="flex gap-4 pt-2">
					<button
						type="button"
						onClick={resetAndClose}
						className="flex-1 py-3 rounded-2xl bg-gray-50 dark:bg-gray-800 text-[10px] font-black uppercase tracking-widest text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-all border border-gray-100 dark:border-gray-700"
					>
						Cancel
					</button>
					<button
						type="submit"
						disabled={submitting || !form.offenseTitle.trim() || !form.description.trim()}
						className="flex-1 py-3 rounded-2xl bg-red-600 hover:bg-red-700 dark:bg-red-700 dark:hover:bg-red-600 text-white text-[10px] font-black uppercase tracking-widest shadow-xl shadow-red-600/20 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
					>
						{submitting ? "Filing…" : "File Violation"}
					</button>
				</div>
			</form>
		</CustomModal>
	);
};

export default LogViolationModal;
