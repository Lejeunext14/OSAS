import React, { useCallback, useEffect, useState } from "react";
import { Card } from "flowbite-react";
import { FileUp, Send, Upload, Search, History, Loader2 } from "lucide-react";
import InitiateUploadModal, { type Submission as UploadType } from "../../components/org/InitiateUploadModal";
import SubmissionLogModal from "../../components/org/SubmissionLogModal";
import { api, type ArchiveDocumentItem } from "../../services/api";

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

	const [showUploadModal, setShowAddModal] = useState(false);
	const [selectedUpload, setSelectedUpload] = useState<UploadType | null>(null);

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
	const load = async () => {
		await loadUploads();
	};
	load();
}, [loadUploads]);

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
						{error ? (
							<p className="text-xs font-bold text-red-600 dark:text-red-400">{error}</p>
						) : null}
						<div className="relative group">
							<div className="absolute -inset-0.5 bg-linear-to-r from-primary-600 to-primary-900 rounded-2xl blur opacity-20 group-hover:opacity-40 transition duration-300"></div>
							<button
								type="button"
								disabled={uploading}
								onClick={() => setShowAddModal(true)}
								className="relative w-full sm:w-auto inline-flex items-center justify-center gap-3 rounded-2xl bg-primary-900 dark:bg-primary-800 px-8 py-4 text-xs font-black uppercase tracking-widest text-white transition hover:bg-black dark:hover:bg-primary-700 shadow-xl shadow-primary-900/20 disabled:opacity-60 disabled:cursor-not-allowed"
							>
								<FileUp className="h-5 w-5" />
								{uploading ? "Uploading..." : "Upload Document"}
							</button>
						</div>
					</div>
				</div>
			</Card>

			{/* Upload Grid */}
			{loading ? (
				<div className="py-24 flex flex-col items-center justify-center gap-4">
					<Loader2 className="h-8 w-8 animate-spin text-primary-900 dark:text-primary-400" />
					<p className="text-xs font-black text-gray-400 uppercase tracking-widest">Loading uploads...</p>
				</div>
			) : (
				<div className="grid grid-cols-1 gap-8 md:grid-cols-2 xl:grid-cols-3">
					{uploads.map((doc) => {
						const submission = docToSubmission(doc);
						return (
							<Card key={doc.id} className="border-none shadow-sm group hover:shadow-md transition-all p-8 flex flex-col bg-white dark:bg-gray-900 text-left">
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
										className="flex-1 py-3 rounded-xl bg-gray-300 dark:bg-gray-800 text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 hover:text-primary-900 dark:hover:text-primary-400 hover:bg-primary-50 dark:hover:bg-primary-900/10 transition-all border border-transparent hover:border-primary-100 dark:hover:border-primary-800"
									>
										View Log
									</button>
									<button 
										onClick={() => handleDownload(doc.id)}
										className="flex-1 py-3 rounded-xl bg-gray-300 dark:bg-gray-800 text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 hover:text-primary-900 dark:hover:text-primary-400 hover:bg-primary-50 dark:hover:bg-primary-900/10 transition-all border border-transparent hover:border-primary-100 dark:hover:border-primary-800"
									>
										Download
									</button>
								</div>
							</Card>
						);
					})}
					{uploads.length === 0 && !error && (
						<div className="col-span-full py-20 text-center border-2 border-dashed border-gray-100 dark:border-gray-800 rounded-[3rem]">
							<Search size={48} className="mx-auto mb-4 text-gray-300" />
							<p className="text-lg font-black text-gray-400 uppercase tracking-tight">No Uploads Detected</p>
							<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">Initiate an upload to start the pipeline</p>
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