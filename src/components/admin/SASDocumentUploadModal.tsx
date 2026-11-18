import React, { useState, useRef } from "react";
import { Label, TextInput, Select } from "flowbite-react";
import { Upload, CheckCircle2, AlertCircle, Paperclip } from "lucide-react";
import CustomModal from "../shared/CustomModal";
import { api } from "../../services/api";

interface SASDocumentUploadModalProps {
	show: boolean;
	onClose: () => void;
	onSuccess: () => void;
}

const REPORT_CATEGORIES = [
	"Accomplishment Report",
	"Narrative Report",
	"Activity & Event Documentation",
	"Financial Liquidation Report",
	"Student Affairs General Archive",
];

export const SASDocumentUploadModal: React.FC<SASDocumentUploadModalProps> = ({
	show,
	onClose,
	onSuccess,
}) => {
	const [file, setFile] = useState<File | null>(null);
	const [category, setCategory] = useState<string>("Accomplishment Report");
	const [description, setDescription] = useState<string>("");
	const [uploading, setUploading] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const fileInputRef = useRef<HTMLInputElement>(null);

	const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		const selected = e.target.files?.[0];
		if (selected) {
			if (selected.size > 15 * 1024 * 1024) {
				setError("File size exceeds 15MB limit.");
				setFile(null);
				return;
			}
			setFile(selected);
			setError(null);
		}
	};

	const handleReset = () => {
		setFile(null);
		setCategory("Accomplishment Report");
		setDescription("");
		setError(null);
		if (fileInputRef.current) fileInputRef.current.value = "";
	};

	const handleClose = () => {
		handleReset();
		onClose();
	};

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		if (!file) {
			setError("Please select a report file to upload.");
			return;
		}

		setUploading(true);
		setError(null);
		try {
			await api.documents.upload(file, {
				category,
				description: description.trim() || undefined,
			});
			handleClose();
			onSuccess();
		} catch (err) {
			setError(err instanceof Error ? err.message : "Failed to upload document.");
		} finally {
			setUploading(false);
		}
	};

	return (
		<CustomModal
			show={show}
			onClose={handleClose}
			title="Upload SAS Report Document"
			subtitle="Submit Accomplishment, Narrative, or Official SAS Reports"
			icon={Upload}
			maxWidth="max-w-xl"
		>
			<form onSubmit={handleSubmit} className="space-y-6 text-left">
				{error && (
					<div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/40 text-red-700 dark:text-red-400 text-xs flex items-center gap-2">
						<AlertCircle size={16} className="shrink-0" />
						<span>{error}</span>
					</div>
				)}

				<div className="space-y-2">
					<Label className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
						Report Category <span className="text-red-500">*</span>
					</Label>
					<Select
						value={category}
						onChange={(e) => setCategory(e.target.value)}
						required
					>
						{REPORT_CATEGORIES.map((cat) => (
							<option key={cat} value={cat}>
								{cat}
							</option>
						))}
					</Select>
				</div>

				<div className="space-y-2">
					<Label className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
						Report Summary / Notes (Optional)
					</Label>
					<TextInput
						placeholder="e.g. End of Semester Accomplishment Report for AY 2025-2026"
						value={description}
						onChange={(e) => setDescription(e.target.value)}
					/>
				</div>

				<div className="space-y-2">
					<Label className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
						Report File Document <span className="text-red-500">*</span>
					</Label>
					<div
						onClick={() => fileInputRef.current?.click()}
						className="border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-3xl p-6 text-center hover:border-primary-900/40 dark:hover:border-primary-400/40 transition-colors cursor-pointer bg-gray-50/50 dark:bg-gray-800/30"
					>
						<input
							ref={fileInputRef}
							type="file"
							accept=".pdf,.docx,.doc,.xlsx,.xls,.png,.jpg,.jpeg"
							onChange={handleFileChange}
							className="hidden"
						/>
						{file ? (
							<div className="flex items-center justify-center gap-3 text-primary-900 dark:text-primary-400">
								<Paperclip size={20} />
								<div className="text-left">
									<p className="text-xs font-black truncate max-w-xs">{file.name}</p>
									<p className="text-[10px] text-gray-400">{(file.size / (1024 * 1024)).toFixed(2)} MB</p>
								</div>
							</div>
						) : (
							<div className="space-y-2">
								<Upload size={32} className="mx-auto text-gray-400" />
								<p className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
									Click to Browse or Drag File Here
								</p>
								<p className="text-[10px] text-gray-400">
									Supported formats: PDF, DOCX, XLSX, Images (Up to 15MB)
								</p>
							</div>
						)}
					</div>
				</div>

				<div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-800">
					<button
						type="button"
						onClick={handleClose}
						disabled={uploading}
						className="px-5 py-2.5 rounded-2xl text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition"
					>
						Cancel
					</button>
					<button
						type="submit"
						disabled={uploading || !file}
						className="px-6 py-2.5 rounded-2xl text-xs font-bold uppercase tracking-wider bg-primary-900 dark:bg-primary-500 text-white dark:text-gray-900 hover:opacity-95 disabled:opacity-50 transition shadow-md flex items-center gap-2"
					>
						{uploading ? (
							<span>Uploading Report...</span>
						) : (
							<>
								<CheckCircle2 size={16} />
								Submit & Archive Report
							</>
						)}
					</button>
				</div>
			</form>
		</CustomModal>
	);
};

export default SASDocumentUploadModal;
