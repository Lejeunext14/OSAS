import React, { useEffect, useState } from "react";
import { Button, Badge } from "flowbite-react";
import { FileText, Download, Calendar, User, Info, Loader2 } from "lucide-react";
import CustomModal from "../shared/CustomModal";
import ImportPreviewTable from "./report/ImportPreviewTable";
import { api, type ImportBatchDetailResponse } from "../../services/api";

interface OrganizationReport {
	id: string;
	sourceId: string;
	batchId: string | null;
	name: string;
	orgName: string;
	category: string;
	uploadDate: string;
	fileSize: string;
	fileType: string;
	status: string;
	description: string;
}

interface ReportViewerModalProps {
	report: OrganizationReport | null;
	onClose: () => void;
	onDownload?: (id: string) => void;
	onVerify?: (id: string) => void;
}

const ReportViewerModal: React.FC<ReportViewerModalProps> = ({ report, onClose, onDownload, onVerify }) => {
	const [preview, setPreview] = useState<ImportBatchDetailResponse | null>(null);
	const [previewError, setPreviewError] = useState<string | null>(null);
	const [previewBatchId, setPreviewBatchId] = useState<string | null>(null);

	const activeBatchId = report?.batchId ?? null;
	const previewReady = previewBatchId === activeBatchId;

	useEffect(() => {
		if (!activeBatchId) return;

		let cancelled = false;
		api.reports
			.getImportBatch(activeBatchId)
			.then((detail) => {
				if (cancelled) return;
				setPreview(detail);
				setPreviewError(null);
				setPreviewBatchId(activeBatchId);
			})
			.catch((err: Error) => {
				if (cancelled) return;
				setPreview(null);
				setPreviewError(err?.message ?? "Failed to load preview");
				setPreviewBatchId(activeBatchId);
			});
		return () => {
			cancelled = true;
		};
	}, [activeBatchId]);

	if (!report) return null;

	const labelClass = "text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 ml-1";

	return (
		<CustomModal
			show={!!report}
			onClose={onClose}
			title="Document Analysis"
			subtitle={`Archive Ref: ${report.id}`}
			icon={FileText}
		>
			<div className="space-y-10 text-left animate-in fade-in slide-in-from-bottom-4 duration-300">
				{/* Document Header */}
				<div className="p-8 rounded-[2rem] bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800">
					<div className="flex items-start justify-between mb-6">
						<div className="p-4 rounded-2xl bg-white dark:bg-gray-800 shadow-sm border border-gray-100 dark:border-gray-700 text-primary-900 dark:text-primary-400">
							<FileText size={32} />
						</div>
						<Badge color={report.status === "Verified" ? "success" : "warning"} className="rounded-full px-4 py-1 uppercase text-[10px] font-black tracking-widest">
							{report.status}
						</Badge>
					</div>
					<h4 className="text-2xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight leading-tight mb-2">
						{report.name}
					</h4>
					<p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed">
						{report.description}
					</p>
				</div>

				{/* Metadata Grid */}
				<div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
					<div className="space-y-6">
						<div className="space-y-2">
							<p className={labelClass}>Originating Group</p>
							<div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800">
								<User size={16} className="text-primary-900 dark:text-primary-400" />
								<span className="text-sm font-bold text-gray-700 dark:text-gray-300">{report.orgName}</span>
							</div>
						</div>
						<div className="space-y-2">
							<p className={labelClass}>Submission Date</p>
							<div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800">
								<Calendar size={16} className="text-primary-900 dark:text-primary-400" />
								<span className="text-sm font-bold text-gray-700 dark:text-gray-300">{report.uploadDate}</span>
							</div>
						</div>
					</div>
					<div className="space-y-6">
						<div className="space-y-2">
							<p className={labelClass}>File Specifications</p>
							<div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800">
								<Info size={16} className="text-primary-900 dark:text-primary-400" />
								<span className="text-sm font-bold text-gray-700 dark:text-gray-300">{report.fileType} • {report.fileSize}</span>
							</div>
						</div>
						<div className="space-y-2">
							<p className={labelClass}>Organization Category</p>
							<div className="px-4 py-3 rounded-2xl bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800">
								<span className="text-sm font-bold text-gray-700 dark:text-gray-300 uppercase tracking-tight">{report.category}</span>
							</div>
						</div>
					</div>
				</div>

				{/* Content Preview */}
				{report.batchId ? (
					<div className="space-y-4">
						<div className="flex items-baseline justify-between flex-wrap gap-4">
							<div className="text-left">
								<p className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 ml-1">Imported Content Preview</p>
								{previewReady && preview ? (
									<h5 className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight mt-2">
										{preview.rows.length} row{preview.rows.length === 1 ? "" : "s"} • {preview.term}
									</h5>
								) : null}
							</div>
							{previewReady && preview ? (
								<div className="flex items-center gap-3">
									<Badge color="success" className="rounded-full px-4 py-1.5 uppercase text-[10px] font-black tracking-widest">{preview.createdCount} created</Badge>
									<Badge color="blue" className="rounded-full px-4 py-1.5 uppercase text-[10px] font-black tracking-widest">{preview.updatedCount} updated</Badge>
								</div>
							) : null}
						</div>

{!previewReady ? (
						<div className="flex items-center justify-center gap-3 p-10 rounded-2xl bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800">
							<Loader2 className="h-6 w-6 animate-spin text-primary-900 dark:text-primary-400" />
							<p className="text-xs font-black text-gray-400 uppercase tracking-widest">Loading preview...</p>
						</div>
					) : previewError ? (
						<div className="p-10 rounded-2xl bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800">
							<p className="text-sm font-bold text-red-600 dark:text-red-400">{previewError}</p>
						</div>
					) : preview && preview.rows.length > 0 ? (
						<ImportPreviewTable rows={preview.rows} />
					) : preview ? (
						<div className="p-10 rounded-2xl bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800">
							<p className="text-sm font-bold text-gray-500 dark:text-gray-400">This file contained no usable rows</p>
						</div>
					) : null}
					</div>
				) : null}

				{/* Action Footer */}
				<div className="pt-8 border-t border-gray-50 dark:border-gray-800 flex flex-col sm:flex-row gap-4">
					{report.status === "Pending" && onVerify ? (
						<Button 
							color="light" 
							onClick={() => onVerify(report.sourceId)} 
							className="flex-1 rounded-2xl border-none bg-green-100 dark:bg-green-900/30 uppercase text-[10px] font-black tracking-widest text-green-700 dark:text-green-400 h-14"
						>
							Verify Document
						</Button>
					) : null}
					<Button 
						color="gray" 
						onClick={onClose} 
						className="flex-1 rounded-2xl border-none bg-gray-500 dark:bg-gray-800 uppercase text-[10px] font-black tracking-widest transition-all hover:bg-gray-100 dark:hover:bg-gray-700 h-14"
					>
						Close Preview
					</Button>
					<Button
						className="flex-[2] bg-primary-900 hover:bg-black rounded-2xl uppercase text-[10px] font-black tracking-widest shadow-lg shadow-primary-900/20 transition-all active:scale-95 h-14"
						onClick={() => onDownload?.(report.sourceId)}
					>
						<Download className="h-4 w-4 mr-2" />
						Download Document
					</Button>
				</div>
			</div>
		</CustomModal>
	);
};

export default ReportViewerModal;
