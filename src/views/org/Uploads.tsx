import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Card } from "flowbite-react";
import { FileUp, Send, Upload, Search, History, Loader2, Download, FileSpreadsheet, FileText, FolderDown, ChevronDown, ChevronUp } from "lucide-react";
import InitiateUploadModal, { type Submission as UploadType } from "../../components/org/InitiateUploadModal";
import SubmissionLogModal from "../../components/org/SubmissionLogModal";
import { api, type AcademicTermRecord, type ArchiveDocumentItem, type StudentGuidelineItem } from "../../services/api";

function formatBytes(bytes: number | null | undefined): string {
	if (!bytes || bytes <= 0) return "0 B";
	const k = 1024;
	const sizes = ["B", "KB", "MB", "GB"];
	const i = Math.floor(Math.log(bytes) / Math.log(k));
	return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

function getFileIcon(fileName: string) {
	const lower = fileName.toLowerCase();
	if (lower.endsWith(".xlsx") || lower.endsWith(".xls") || lower.endsWith(".csv")) {
		return <FileSpreadsheet className="text-emerald-600 dark:text-emerald-400" size={20} />;
	}
	return <FileText className="text-blue-600 dark:text-blue-400" size={20} />;
}

function docToSubmission(doc: ArchiveDocumentItem): UploadType {
	return {
		id: doc.id.slice(0, 8).toUpperCase(),
		file: doc.originalName,
		destination: doc.origin.type === "organization" ? (doc.origin.orgCode ?? "SAS") : "SAS",
		status: doc.status === "VERIFIED" ? "Received" : "Submitted",
		timestamp: new Date(doc.uploadedAt).toLocaleString(),
	};
}

const OrgUploads: React.FC = () => {
	const [uploads, setUploads] = useState<ArchiveDocumentItem[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [uploading, setUploading] = useState(false);

	// Official templates state
	const [templates, setTemplates] = useState<StudentGuidelineItem[]>([]);
	const [templatesLoading, setTemplatesLoading] = useState(true);
	const [downloadingId, setDownloadingId] = useState<string | null>(null);
	const [downloadingStudentTemplate, setDownloadingStudentTemplate] = useState(false);
	const [showTemplatesSection, setShowTemplatesSection] = useState(true);

	const [showUploadModal, setShowAddModal] = useState(false);
	const [selectedUpload, setSelectedUpload] = useState<UploadType | null>(null);

	// Archive documents carry no term of their own, so the semester scope filters
	// the history by upload date within that term's start/end range.
	const [termsList, setTermsList] = useState<AcademicTermRecord[]>([]);
	const [selectedTermId, setSelectedTermId] = useState<string>("");

	useEffect(() => {
		api.terms.getAll()
			.then(setTermsList)
			.catch(() => { /* non-critical */ });
	}, []);

	const visibleUploads = useMemo(() => {
		const term = termsList.find((t) => t.id === selectedTermId);
		if (!term) return uploads;
		const start = new Date(term.startDate).getTime();
		const end = new Date(term.endDate).getTime() + 86_400_000;
		return uploads.filter((doc) => {
			const uploadedAt = new Date(doc.uploadedAt).getTime();
			return uploadedAt >= start && uploadedAt <= end;
		});
	}, [uploads, selectedTermId, termsList]);

	const loadUploads = useCallback(async () => {
		try {
			const data = await api.documents.list();
			setUploads(data);
			setError(null);
		} catch (e) {
			setError(e instanceof Error ? e.message : "Could not load uploads");
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		const initData = async () => {
			await loadUploads();
			try {
				const data = await api.guidelines.list();
				const orgTemplates = data.filter((g) => {
					const cat = (g.category || "").toLowerCase();
					return cat.includes("template") || cat.includes("org") || cat.includes("form") || cat.includes("clearance");
				});
				setTemplates(orgTemplates.length > 0 ? orgTemplates : data);
			} catch (e) {
				console.error("Failed to load templates:", e);
			} finally {
				setTemplatesLoading(false);
			}
		};
		initData();
	}, [loadUploads]);

	const handleDownloadTemplate = async (templateId: string, fileName: string) => {
		setDownloadingId(templateId);
		try {
			await api.guidelines.download(templateId, fileName);
		} catch (e) {
			setError(e instanceof Error ? e.message : "Template download failed");
		} finally {
			setDownloadingId(null);
		}
	};

	const handleDownloadStudentTemplate = async () => {
		setDownloadingStudentTemplate(true);
		setError(null);
		try {
			await api.dataIntegration.downloadTemplate();
		} catch (e) {
			setError(e instanceof Error ? e.message : "Student template download failed");
		} finally {
			setDownloadingStudentTemplate(false);
		}
	};

	const handleUpload = async (submission: { file: File; destination: string }) => {
		setUploading(true);
		setError(null);
		try {
			await api.documents.upload(submission.file, { description: `${submission.destination}` });
			await loadUploads();
		} catch (e) {
			setError(e instanceof Error ? e.message : "Upload failed");
		} finally {
			setUploading(false);
		}
	};

	const handleDownload = (docId: string) => {
		api.documents.download(docId).catch((e) => {
			setError(e instanceof Error ? e.message : "Download failed");
		});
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
						<h2 className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Upload History</h2>
						<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Manage and track organization record uploads</p>
					</div>
					
					<div className="flex flex-col sm:flex-row gap-4">
						{termsList.length > 0 && (
							<select
								aria-label="Upload calendar semester scope"
								value={selectedTermId}
								onChange={(e) => setSelectedTermId(e.target.value)}
								className="h-12 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs font-black uppercase tracking-widest text-gray-700 dark:text-gray-200 px-5 focus:ring-2 focus:ring-primary-900/10 cursor-pointer"
							>
								<option value="">All uploads</option>
								{termsList.map((t) => (
									<option key={t.id} value={t.id}>
										{t.academicYear} {t.term.replace('_SEMESTER', '').replace('FIRST', '1st Sem').replace('SECOND', '2nd Sem').replace('SUMMER', 'Summer')}{t.isActive ? ' (Active)' : ''}
									</option>
								))}
							</select>
						)}
						{error ? (
							<p className="text-xs font-bold text-red-600 dark:text-red-400">{error}</p>
						) : null}
						<div className="relative group">
							<div className="absolute -inset-0.5 bg-linear-to-r from-primary-600 to-primary-900 rounded-lg blur opacity-20 group-hover:opacity-40 transition duration-300"></div>
							<button
								type="button"
								disabled={uploading}
								onClick={() => setShowAddModal(true)}
								className="relative w-full sm:w-auto inline-flex items-center justify-center gap-3 rounded-lg bg-primary-900 dark:bg-primary-800 px-8 py-4 text-xs font-black uppercase tracking-widest text-white transition hover:bg-black dark:hover:bg-primary-700 shadow-xl shadow-primary-900/20 disabled:opacity-60 disabled:cursor-not-allowed"
							>
								<FileUp className="h-5 w-5" />
								{uploading ? "Uploading..." : "Upload Document"}
							</button>
						</div>
					</div>
				</div>
			</Card>

			{/* Student roster template shared with the SAS import workflow */}
			<Card className="border-none shadow-sm p-8 bg-white dark:bg-gray-900 text-left">
				<div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
					<div className="flex items-center gap-4">
						<div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400">
							<FileSpreadsheet size={24} />
						</div>
						<div>
							<h3 className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
								Student Data Template
							</h3>
							<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-0.5">
								Download the official roster spreadsheet to prepare student records for SAS
							</p>
						</div>
					</div>
					<button
						type="button"
						disabled={downloadingStudentTemplate}
						onClick={handleDownloadStudentTemplate}
						className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-primary-900 px-6 py-3 text-[10px] font-black uppercase tracking-widest text-white transition-colors hover:bg-black disabled:cursor-not-allowed disabled:opacity-50"
					>
						{downloadingStudentTemplate ? (
							<>
								<Loader2 size={14} className="animate-spin" />
								Downloading...
							</>
						) : (
							<>
								<Download size={14} />
								Download Template
							</>
						)}
					</button>
				</div>
			</Card>

			{/* Official Downloadable Document Templates Section */}
			<Card className="border-none shadow-sm p-8 bg-white dark:bg-gray-900 text-left">
				<div className="flex items-center justify-between cursor-pointer" onClick={() => setShowTemplatesSection(!showTemplatesSection)}>
					<div className="flex items-center gap-4">
						<div className="p-3.5 rounded-lg bg-primary-50 dark:bg-primary-950/40 text-primary-900 dark:text-primary-400">
							<FolderDown size={24} />
						</div>
						<div>
							<div className="flex items-center gap-2">
								<h3 className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
									Official Organization Templates
								</h3>
								<span className="inline-flex px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200/50 dark:border-emerald-900/30">
									SAS Standard
								</span>
							</div>
							<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-0.5">
								Download authorized university forms and spreadsheets before submission
							</p>
						</div>
					</div>
					<button
						type="button"
						className="p-2 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
						title={showTemplatesSection ? "Collapse templates" : "Expand templates"}
					>
						{showTemplatesSection ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
					</button>
				</div>

				{showTemplatesSection && (
					<div className="mt-6 pt-6 border-t border-gray-100 dark:border-gray-800">
						{templatesLoading ? (
							<div className="py-8 flex items-center justify-center gap-3">
								<Loader2 className="h-5 w-5 animate-spin text-primary-900 dark:text-primary-400" />
								<p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Loading templates...</p>
							</div>
						) : templates.length === 0 ? (
							<div className="py-8 text-center text-gray-400 dark:text-gray-500 text-xs font-medium">
								No downloadable templates are currently published by SAS Admin.
							</div>
						) : (
							<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
								{templates.map((tpl) => (
									<div
										key={tpl.id}
										className="p-5 rounded-lg bg-gray-50/70 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800 hover:border-primary-300 dark:hover:border-primary-800 transition-all flex flex-col justify-between group"
									>
										<div className="space-y-3">
											<div className="flex items-start justify-between gap-3">
												<div className="p-2.5 rounded-lg bg-white dark:bg-gray-700 shadow-xs shrink-0">
													{getFileIcon(tpl.fileName)}
												</div>
												{tpl.category && (
													<span className="inline-flex px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider bg-gray-200/60 dark:bg-gray-700 text-gray-700 dark:text-gray-300">
														{tpl.category}
													</span>
												)}
											</div>
											<div>
												<p className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight line-clamp-1" title={tpl.title}>
													{tpl.title}
												</p>
												<p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-1">
													{tpl.fileName} • {formatBytes(tpl.fileSize)}
												</p>
												{tpl.description && (
													<p className="text-xs font-medium text-gray-500 dark:text-gray-400 mt-2 line-clamp-2">
														{tpl.description}
													</p>
												)}
											</div>
										</div>
										<button
											type="button"
											disabled={downloadingId === tpl.id}
											onClick={() => handleDownloadTemplate(tpl.id, tpl.fileName)}
											className="mt-4 w-full py-2.5 px-4 rounded-lg bg-white dark:bg-gray-700 hover:bg-primary-900 hover:text-white dark:hover:bg-primary-600 text-gray-700 dark:text-gray-200 text-[10px] font-black uppercase tracking-widest shadow-xs transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
										>
											{downloadingId === tpl.id ? (
												<>
													<Loader2 size={12} className="animate-spin" />
													Downloading...
												</>
											) : (
												<>
													<Download size={12} />
													Download Template
												</>
											)}
										</button>
									</div>
								))}
							</div>
						)}
					</div>
				)}
			</Card>

			{/* Upload Grid */}
			{loading ? (
				<div className="py-24 flex flex-col items-center justify-center gap-4">
					<Loader2 className="h-8 w-8 animate-spin text-primary-900 dark:text-primary-400" />
					<p className="text-xs font-black text-gray-400 uppercase tracking-widest">Loading uploads...</p>
				</div>
			) : (
				<div className="grid grid-cols-1 gap-8 md:grid-cols-2 xl:grid-cols-3">
					{visibleUploads.map((doc) => {
						const submission = docToSubmission(doc);
						return (
							<Card key={doc.id} className="border-none shadow-sm group hover:shadow-md transition-all p-8 flex flex-col bg-white dark:bg-gray-900 text-left">
								<div className="flex items-center justify-between mb-8">
									<div className="p-3 rounded-lg bg-gray-50 dark:bg-gray-800 text-primary-900 dark:text-primary-400 group-hover:bg-primary-900 dark:group-hover:bg-primary-400 group-hover:text-white dark:group-hover:text-black transition-all duration-300 shadow-sm">
										<Send size={20} />
									</div>
									<span className={`inline-flex rounded-lg px-4 py-1.5 text-[9px] font-black uppercase tracking-widest ring-1 ring-inset ${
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
										<p className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight leading-tight mb-2 truncate" title={doc.originalName}>
											{doc.originalName}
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
										onClick={() => setSelectedUpload(submission)}
										className="flex-1 py-3 rounded-lg bg-gray-300 dark:bg-gray-800 text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 hover:text-primary-900 dark:hover:text-primary-400 hover:bg-primary-50 dark:hover:bg-primary-900/10 transition-all border border-transparent hover:border-primary-100 dark:hover:border-primary-800"
									>
										View Log
									</button>
									<button 
										onClick={() => handleDownload(doc.id)}
										className="flex-1 py-3 rounded-lg bg-gray-300 dark:bg-gray-800 text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 hover:text-primary-900 dark:hover:text-primary-400 hover:bg-primary-50 dark:hover:bg-primary-900/10 transition-all border border-transparent hover:border-primary-100 dark:hover:border-primary-800"
									>
										Download
									</button>
								</div>
							</Card>
						);
					})}
					{visibleUploads.length === 0 && !error && (
						<div className="col-span-full py-20 text-center border-2 border-dashed border-gray-100 dark:border-gray-800 rounded-xl">
							<Search size={48} className="mx-auto mb-4 text-gray-300" />
							<p className="text-lg font-black text-gray-400 uppercase tracking-tight">{selectedTermId ? "No Uploads In This Semester" : "No Uploads Detected"}</p>
							<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">{selectedTermId ? "Pick another semester or clear the filter" : "Initiate an upload to start the pipeline"}</p>
						</div>
					)}
				</div>
			)}

			<InitiateUploadModal 
				show={showUploadModal}
				onClose={() => setShowAddModal(false)}
				onUpload={handleUpload}
			/>

			<SubmissionLogModal 
				show={!!selectedUpload}
				onClose={() => setSelectedUpload(null)}
				submission={selectedUpload}
			/>
		</div>
	);
};

export default OrgUploads;