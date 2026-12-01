import React, { useEffect, useMemo, useRef, useState } from "react";
import TablePagination, { usePagination } from "../../components/shared/TablePagination";
import { Card, Select, Badge } from "flowbite-react";
import { Download, FileBarChart, FileText, Search, Filter, ExternalLink, FileInput, Database, ChevronLeft, Loader2, Archive, Upload, Trash2, AlertTriangle, IdCard } from "lucide-react";
import CustomModal from "../../components/shared/CustomModal";
import ReportViewerModal from "../../components/admin/ReportViewerModal";
import GrandTable, { type GrandTableColumn } from "../../components/admin/report/GrandTable";
import SASDocumentUploadModal from "../../components/admin/SASDocumentUploadModal";
import { readStoredTermScope, storeTermScope } from "../../utils/termScope";import { api,
	type AcademicTermRecord,
	type ArchiveDocumentItem,
	type ComplianceRosterRow,
	type ReportLedgerClearance,
	type ReportLedgerDocSubmission,
	type ReportLedgerImport,
	type ReportLedgerMembership,
	type ReportLedgerStudent,
	type ReportLedgerViolation,
	type ReportLedgersResponse,
	type ImportBatchRow,
	type ReportsSummaryResponse,
	type RecentActivityItem,
} from "../../services/api";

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

const statusStyles: Record<string, string> = {
	Verified: "bg-green-50 text-green-700 ring-green-600/20 dark:bg-green-900/20 dark:text-green-500 dark:ring-green-400/20",
	Pending: "bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-900/20 dark:text-amber-500 dark:ring-amber-400/20",
};

type ReportTabId = "archive" | "records";

type MasterlistDeleteKind = "student" | "membership" | "violation" | "submission" | "clearance";

interface MasterlistDeleteTarget {
	kind: MasterlistDeleteKind;
	id: string;
	label: string;
	detail: string;
}

type RecordType =
	| "students"
	| "roster"
	| "memberships"
	| "violations"
	| "documents"
	| "clearances"
	| "activity"
	| "imports";

const TABS: { id: ReportTabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
	{ id: "archive", label: "Organization Archive", icon: FileText },
	{ id: "records", label: "Masterlist", icon: Database },
];

const RECORD_FILTERS: { id: RecordType; label: string }[] = [
	{ id: "students", label: "Student Records" },
	{ id: "roster", label: "Student Clearance List" },
	{ id: "memberships", label: "Organization Members" },
	{ id: "violations", label: "Violation Records" },
	{ id: "documents", label: "Submitted Documents" },
	{ id: "clearances", label: "Clearance Status" },
	{ id: "activity", label: "User Activity Logs" },
	{ id: "imports", label: "Imported File Content" },
];

const STATUS_BADGE: Record<string, string> = {
	CLEARED: "bg-green-50 text-green-700 ring-green-600/20 dark:bg-green-900/20 dark:text-green-500 dark:ring-green-400/20",
	SUBMITTED: "bg-blue-50 text-blue-700 ring-blue-600/20 dark:bg-blue-900/20 dark:text-blue-500 dark:ring-blue-400/20",
	PENDING: "bg-gray-50 text-gray-600 ring-gray-600/20 dark:bg-gray-900/20 dark:text-gray-400 dark:ring-gray-400/20",
	FLAGGED: "bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-900/20 dark:text-red-500 dark:ring-red-400/20",
	DEFICIENT: "bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-900/20 dark:text-amber-500 dark:ring-amber-400/20",
	CREATED: "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-900/20 dark:text-emerald-500 dark:ring-emerald-400/20",
	UPDATED: "bg-blue-50 text-blue-700 ring-blue-600/20 dark:bg-blue-900/20 dark:text-blue-500 dark:ring-blue-400/20",
	ACTIVE: "bg-green-50 text-green-700 ring-green-600/20 dark:bg-green-900/20 dark:text-green-500 dark:ring-green-400/20",
	"Partially Cleared": "bg-blue-50 text-blue-700 ring-blue-600/20 dark:bg-blue-900/20 dark:text-blue-500 dark:ring-blue-400/20",
	"Not Cleared": "bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-900/20 dark:text-amber-500 dark:ring-amber-400/20",
	Cleared: "bg-green-50 text-green-700 ring-green-600/20 dark:bg-green-900/20 dark:text-green-500 dark:ring-green-400/20",
};

function statusPill(value: string): React.ReactNode {
	const style = STATUS_BADGE[value] ?? "bg-gray-50 text-gray-600 ring-gray-600/20 dark:bg-gray-900/20 dark:text-gray-400 dark:ring-gray-400/20";
	return (
		<span className={`inline-flex rounded-lg px-4 py-1.5 text-[10px] font-black uppercase tracking-widest ring-1 ring-inset ${style}`}>
			{value}
		</span>
	);
}

function formatDate(iso: string | null): string {
	if (!iso) return "—";
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return "—";
	return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function formatBytes(bytes: number | null | undefined): string {
	if (!bytes) return "—";
	const kb = bytes / 1024;
	if (kb < 1024) return `${kb.toFixed(0)} KB`;
	return `${(kb / 1024).toFixed(1)} MB`;
}

function fileExtension(name: string): string {
	const dot = name.lastIndexOf(".");
	return dot >= 0 ? name.slice(dot + 1).toUpperCase() : "FILE";
}

function baseName(name: string): string {
	const dot = name.lastIndexOf(".");
	return dot > 0 ? name.slice(0, dot) : name;
}

function archiveToReport(doc: ArchiveDocumentItem): OrganizationReport {
	return {
		id: doc.id.slice(0, 8).toUpperCase(),
		sourceId: doc.id,
		batchId: doc.batchId,
		name: baseName(doc.originalName),
		orgName: doc.origin.type === "organization" ? (doc.origin.orgCode ?? "Organization") : "SAS",
		category: doc.category ?? "—",
		uploadDate: formatDate(doc.uploadedAt),
		fileSize: formatBytes(doc.fileSize),
		fileType: fileExtension(doc.originalName),
		status: doc.status === "VERIFIED" ? "Verified" : "Pending",
		description: doc.description ?? "",
	};
}

const OrganizationArchiveSection: React.FC<{
	searchTerm: string;
	setSearchTerm: (v: string) => void;
	selectedCategory: string;
	setSelectedCategory: (v: string) => void;
	summary: ReportsSummaryResponse | null;
	summaryLoading: boolean;
	summaryError: string | null;
	documents: ArchiveDocumentItem[];
	documentsLoading: boolean;
	documentsError: string | null;
	refreshing: boolean;
	onRefresh: () => void;
	onInspect: (r: OrganizationReport) => void;
}> = ({
	searchTerm,
	setSearchTerm,
	selectedCategory,
	setSelectedCategory,
	summary,
	summaryLoading,
	summaryError,
	documents,
	documentsLoading,
	documentsError,
	refreshing,
	onRefresh,
	onInspect,
}) => {
	const [showUploadModal, setShowUploadModal] = useState(false);
	const [deleteTarget, setDeleteTarget] = useState<OrganizationReport | null>(null);
	const [deleteConfirm, setDeleteConfirm] = useState("");
	const [deleting, setDeleting] = useState(false);
	const [deleteError, setDeleteError] = useState<string | null>(null);
	const reportRows = useMemo(() => documents.map(archiveToReport), [documents]);

	const closeDeleteModal = () => {
		if (deleting) return;
		setDeleteTarget(null);
		setDeleteConfirm("");
		setDeleteError(null);
	};

	const openDeleteModal = (report: OrganizationReport) => {
		setDeleteTarget(report);
		setDeleteConfirm("");
		setDeleteError(null);
	};

	const handleDelete = async () => {
		if (!deleteTarget || deleteConfirm.trim().toUpperCase() !== "DELETE") return;
		setDeleting(true);
		setDeleteError(null);
		try {
			await api.documents.remove(deleteTarget.sourceId);
			setDeleteTarget(null);
			setDeleteConfirm("");
			onRefresh();
		} catch (e) {
			setDeleteError(e instanceof Error ? e.message : "Could not delete document");
		} finally {
			setDeleting(false);
		}
	};

	const categories = useMemo(() => {
		const set = new Set<string>();
		documents.forEach((d) => {
			if (d.category) set.add(d.category);
		});
		return ["All", ...Array.from(set).sort()];
	}, [documents]);

	const filteredReports = useMemo(() => {
		return reportRows.filter(report => {
			const matchesSearch = report.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
								 report.orgName.toLowerCase().includes(searchTerm.toLowerCase()) ||
								 report.id.toLowerCase().includes(searchTerm.toLowerCase());
			const matchesCategory = selectedCategory === "All" || report.category === selectedCategory;
			return matchesSearch && matchesCategory;
		});
	}, [searchTerm, selectedCategory, reportRows]);

	const { page: archivePage, setPage: setArchivePage, totalPages: archiveTotalPages, totalItems: archiveTotalItems, pageSize: archivePageSize, paginatedItems: paginatedReports } = usePagination(filteredReports);

	const statCards = useMemo(() => {
		const base = [
			{ label: "Total Students", icon: FileText, color: "text-primary-900", bg: "bg-primary-50" },
			{ label: "Fully Cleared", icon: Download, color: "text-green-600", bg: "bg-green-50" },
			{ label: "Not Cleared", icon: FileBarChart, color: "text-amber-600", bg: "bg-amber-50" },
			{ label: "Pending ID Validation", icon: IdCard, color: "text-blue-600", bg: "bg-blue-50" },
		];
		const values = summary
			? [String(summary.totalStudents), String(summary.completedCount), String(summary.needsAttentionCount), String(summary.pendingIdValidationCount ?? 0)]
			: summaryLoading
				? ["…", "…", "…", "…"]
				: ["—", "—", "—", "—"];
		return base.map((card, i) => ({ ...card, val: values[i] }));
	}, [summary, summaryLoading]);

	return (
		<>
			{summaryError ? (
				<p className="text-xs font-bold text-red-600 dark:text-red-400 mb-6">{summaryError}</p>
			) : null}
			{/* Summary Grid */}
			<div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
				{statCards.map((stat) => (
					<Card key={stat.label} className="border-none shadow-sm group hover:shadow-md transition-all p-4 bg-white dark:bg-gray-900 cursor-pointer">
						<div className="flex items-center justify-between">
							<div className="text-left">
								<p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-2">{stat.label}</p>
								<p className={`text-5xl font-black ${stat.color} dark:text-opacity-90 tracking-tighter`}>{stat.val}</p>
							</div>
							<div className={`p-4 rounded-lg ${stat.bg} dark:bg-gray-800 group-hover:scale-110 transition-transform`}>
								<stat.icon className={`h-7 w-7 ${stat.color}`} />
							</div>
						</div>
					</Card>
				))}
			</div>

			{/* Main Content */}
			<Card className="border-none shadow-sm overflow-hidden p-0 bg-white dark:bg-gray-900">
				<div className="border-b border-gray-50 dark:border-gray-800 px-10 py-8 flex flex-col xl:flex-row xl:items-end justify-between gap-10">
					<div className="space-y-8 flex-1">
						<div className="text-left">
							<h2 className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase leading-none">Organization Archive</h2>
						</div>

						<div className="relative max-w-2xl">
							<div className="absolute inset-y-0 left-0 pl-6 flex items-center pointer-events-none">
								<Search className="h-5 w-5 text-gray-400 dark:text-gray-500" />
							</div>
							<input
								type="text"
								placeholder="Search documents, group names, or IDs..."
								className="block w-full pl-14 pr-6 py-4 bg-gray-50 dark:bg-gray-800 border-none rounded-lg text-base font-medium text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:ring-2 focus:ring-primary-900/10 transition-all"
								value={searchTerm}
								onChange={(e) => setSearchTerm(e.target.value)}
							/>
						</div>
					</div>

					<div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-4">
						<div className="flex flex-col justify-end gap-3 text-left min-w-[200px]">
							<div className="flex items-center gap-2 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em] ml-1">
								<Filter size={12} />
								Filter Category
							</div>
							<Select
								value={selectedCategory}
								onChange={(e) => setSelectedCategory(e.target.value)}
								className="[&>div>select]:rounded-lg [&>div>select]:border-gray-100 [&>div>select]:bg-gray-50 dark:[&>div>select]:bg-gray-800 dark:[&>div>select]:border-gray-700 [&>div>select]:p-4 [&>div>select]:text-xs [&>div>select]:font-black [&>div>select]:uppercase [&>div>select]:tracking-widest"
							>
								{categories.map(cat => (
									<option key={cat} value={cat} className="dark:bg-gray-900">
										{cat === "All" ? "All Categories" : cat}
									</option>
								))}
							</Select>
						</div>

						<button
							type="button"
							onClick={() => setShowUploadModal(true)}
							className="inline-flex items-center justify-center gap-2 px-6 py-4 rounded-lg bg-primary-900 hover:bg-black text-white text-xs font-black uppercase tracking-widest shadow-xl shadow-primary-900/20 transition-all active:scale-95 cursor-pointer shrink-0 h-[52px]"
						>
							<Upload size={16} />
							Upload SAS Report
						</button>
					</div>
				</div>

				<div className="overflow-x-auto">
					<table className="min-w-full divide-y divide-gray-50 dark:divide-gray-800 text-left">
						<thead>
							<tr className="bg-gray-50/50 dark:bg-gray-800/50">
								<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Document</th>
								<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Origin</th>
								<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Category</th>
								<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Verification</th>
								<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500 text-right">Action</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-gray-50 dark:divide-gray-800 bg-white dark:bg-gray-900">
							{documentsLoading || refreshing ? (
								<tr>
									<td colSpan={5}>
										<div className="py-24 flex flex-col items-center justify-center gap-4">
											<Loader2 className="h-8 w-8 animate-spin text-primary-900 dark:text-primary-400" />
											<p className="text-xs font-black text-gray-400 uppercase tracking-widest">{refreshing ? "Refreshing archive..." : "Loading archive..."}</p>
										</div>
									</td>
								</tr>
							) : documentsError ? (
								<tr>
									<td colSpan={5}>
										<div className="py-16 flex flex-col items-center justify-center gap-4 text-center">
											<p className="text-sm font-bold text-red-600 dark:text-red-400">{documentsError}</p>
											<button
												onClick={onRefresh}
												className="text-[10px] font-black uppercase tracking-widest text-primary-900 dark:text-primary-400"
											>
												Refetch
											</button>
										</div>
									</td>
								</tr>
							) : filteredReports.length === 0 ? (
								<tr>
									<td colSpan={5}>
										<div className="py-16 flex flex-col items-center justify-center gap-4 text-center">
											<div className="h-12 w-12 rounded-lg bg-gray-50 dark:bg-gray-800 flex items-center justify-center text-gray-400 dark:text-gray-500">
												<FileText size={22} />
											</div>
											<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
												{documents.length === 0 ? "No documents uploaded yet" : "No documents match your filters"}
											</p>
										</div>
									</td>
								</tr>
							) : (
								paginatedReports.map((report) => (
									<tr 
										key={report.id} 
										onClick={() => onInspect(report)}
										className="group hover:bg-primary-50/30 dark:hover:bg-primary-900/5 transition-colors cursor-pointer"
									>
										<td className="whitespace-nowrap px-4 py-3">
											<div className="flex items-center gap-3">
												<div className="h-9 w-9 shrink-0 rounded-lg bg-primary-900/5 dark:bg-primary-400/10 flex items-center justify-center text-primary-900 dark:text-primary-400 group-hover:bg-primary-900 dark:group-hover:bg-primary-400 group-hover:text-white dark:group-hover:text-black transition-all">
													<FileText size={20} />
												</div>
												<div>
													<p className="text-base font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight group-hover:text-primary-900 dark:group-hover:text-primary-400 transition-colors">
														{report.name}
													</p>
													<p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1 font-mono">
														#{report.id} • {report.fileType}
													</p>
												</div>
											</div>
										</td>
										<td className="whitespace-nowrap px-4 py-3">
											<p className="text-sm font-bold text-gray-700 dark:text-gray-300 tracking-tight uppercase">{report.orgName}</p>
											<p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">{report.uploadDate}</p>
										</td>
										<td className="whitespace-nowrap px-4 py-3">
											<span className="inline-flex items-center px-3 py-1.5 rounded-lg bg-gray-50 dark:bg-gray-800 text-[10px] font-bold text-gray-600 dark:text-gray-400 border border-gray-100 dark:border-gray-700">
												{report.category}
											</span>
										</td>
										<td className="whitespace-nowrap px-4 py-3">
											<span className={`inline-flex rounded-lg px-4 py-1.5 text-[10px] font-black uppercase tracking-widest ring-1 ring-inset ${statusStyles[report.status]}`}>
												{report.status}
											</span>
										</td>
										<td className="whitespace-nowrap px-4 py-3 text-right">
											<div className="inline-flex items-center gap-2">
												<button
													type="button"
													onClick={(e) => {
														e.stopPropagation();
														openDeleteModal(report);
													}}
													title="Delete document"
													aria-label={`Delete ${report.name}`}
													className="inline-flex items-center justify-center h-9 w-9 shrink-0 rounded-lg bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 text-gray-400 hover:text-red-600 hover:border-red-200 dark:hover:border-red-900/50 hover:bg-red-50 dark:hover:bg-red-900/10 transition-all"
												>
													<Trash2 className="h-4 w-4" />
												</button>
												<div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 text-[10px] font-black uppercase tracking-widest text-gray-600 dark:text-gray-400 group-hover:border-primary-900 dark:group-hover:border-primary-400 group-hover:text-primary-900 dark:group-hover:text-primary-400 transition-all">
													<ExternalLink className="h-4 w-4" />
													Inspect
												</div>
											</div>
										</td>
									</tr>
								))
							)}
						</tbody>
					</table>
				</div>
				<TablePagination page={archivePage} totalPages={archiveTotalPages} totalItems={archiveTotalItems} pageSize={archivePageSize} onPageChange={setArchivePage} />
			</Card>

			{/* SAS Document / Narrative & Accomplishment Upload Modal */}
			<SASDocumentUploadModal
				show={showUploadModal}
				onClose={() => setShowUploadModal(false)}
				onSuccess={onRefresh}
			/>

			{/* Delete confirmation — requires typing DELETE */}
			<CustomModal
				show={!!deleteTarget}
				onClose={closeDeleteModal}
				title="Confirm Document Deletion"
				subtitle={deleteTarget ? `Archive Ref: ${deleteTarget.id}` : undefined}
				icon={Trash2}
				iconColor="text-red-600"
				maxWidth="max-w-md"
			>
				<div className="space-y-6 text-left">
					<div className="p-4 rounded-lg bg-gray-50 dark:bg-gray-800/50 space-y-2 border border-gray-100 dark:border-gray-700">
						<p className="text-xs font-bold text-gray-700 dark:text-gray-300">
							Are you sure you want to permanently delete <span className="font-black text-gray-900 dark:text-white">{deleteTarget?.name}</span>? This action cannot be undone.
						</p>
						<p className="text-[11px] font-medium text-gray-500 dark:text-gray-400">
							To proceed, please type <span className="font-mono font-black text-gray-900 dark:text-white uppercase tracking-wider">DELETE</span> below:
						</p>
					</div>

					<div className="space-y-2">
						<input
							type="text"
							autoFocus
							placeholder="Type DELETE to confirm"
							value={deleteConfirm}
							onChange={(e) => setDeleteConfirm(e.target.value)}
							className="w-full text-center rounded-lg border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-3.5 text-sm font-black uppercase tracking-widest text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-900/20"
						/>
					</div>

					{deleteError ? (
						<p className="text-xs font-bold text-red-600 dark:text-red-400">{deleteError}</p>
					) : null}

					<div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-800">
						<button
							type="button"
							onClick={closeDeleteModal}
							disabled={deleting}
							className="inline-flex items-center justify-center px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-none shadow-sm disabled:opacity-40 disabled:cursor-not-allowed"
						>
							Cancel
						</button>
						<button
							type="button"
							disabled={deleting || deleteConfirm.trim().toUpperCase() !== "DELETE"}
							onClick={handleDelete}
							className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg font-black uppercase tracking-widest text-xs text-white bg-red-600 hover:bg-red-700 transition-all shadow-md active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
						>
							{deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <AlertTriangle className="h-4 w-4" />}
							{deleting ? "Deleting..." : "Delete Document"}
						</button>
					</div>
				</div>
			</CustomModal>
		</>
	);
};

const studentColumns: GrandTableColumn<ReportLedgerStudent>[] = [
	{ key: "schoolId", label: "ID" },
	{ key: "name", label: "Name" },
	{ key: "course", label: "Program" },
	{ key: "yearLevel", label: "Year" },
	{ key: "section", label: "Section" },
	{ key: "department", label: "College" },
	{ key: "campus", label: "Campus" },
	{
		key: "status",
		label: "Status",
		render: (r) => statusPill(r.status),
		getSortValue: (r) => r.status,
		getCsvValue: (r) => r.status,
	},
];

const rosterColumns: GrandTableColumn<ComplianceRosterRow>[] = [
	{ key: "schoolId", label: "ID" },
	{ key: "name", label: "Name" },
	{ key: "course", label: "Program" },
	{ key: "department", label: "College" },
	{ key: "year", label: "Year" },
	{ key: "section", label: "Section" },
	{
		key: "progress",
		label: "Progress",
		getSortValue: (r) => (r.totalReqs > 0 ? r.progressedReqs / r.totalReqs : 0),
		render: (r) => (
			<span className="font-mono text-sm font-bold text-gray-700 dark:text-gray-300">
				{r.progressedReqs}/{r.totalReqs}
			</span>
		),
		getCsvValue: (r) => `${r.progressedReqs}/${r.totalReqs}`,
	},
	{
		key: "overallStatus",
		label: "Status",
		render: (r) => statusPill(r.overallStatus),
		getSortValue: (r) => r.overallStatus,
		getCsvValue: (r) => r.overallStatus,
	},
];

const membershipColumns: GrandTableColumn<ReportLedgerMembership>[] = [
	{ key: "schoolId", label: "Student ID" },
	{ key: "studentName", label: "Student" },
	{ key: "org", label: "Org" },
	{ key: "position", label: "Position" },
	{ key: "joinedAt", label: "Date Joined", render: (r) => formatDate(r.joinedAt) },
	{
		key: "status",
		label: "Status",
		render: (r) => statusPill(r.status),
		getSortValue: (r) => r.status,
		getCsvValue: (r) => r.status,
	},
];

const violationColumns: GrandTableColumn<ReportLedgerViolation>[] = [
	{ key: "caseNumber", label: "Case Number" },
	{ key: "schoolId", label: "Student ID" },
	{ key: "studentName", label: "Student" },
	{ key: "offenseTitle", label: "Offense" },
	{ key: "severity", label: "Severity" },
	{ key: "incidentDate", label: "Incident Date", render: (r) => formatDate(r.incidentDate) },
	{
		key: "status",
		label: "Status",
		render: (r) => statusPill(r.status),
		getSortValue: (r) => r.status,
		getCsvValue: (r) => r.status,
	},
];

const docColumns: GrandTableColumn<ReportLedgerDocSubmission>[] = [
	{ key: "schoolId", label: "Student ID" },
	{ key: "studentName", label: "Student" },
	{ key: "type", label: "Type" },
	{ key: "filename", label: "Filename" },
	{ key: "date", label: "Date", render: (r) => formatDate(r.date) },
	{
		key: "status",
		label: "Status",
		render: (r) => statusPill(r.status),
		getSortValue: (r) => r.status,
		getCsvValue: (r) => r.status,
	},
];

const clearanceColumns: GrandTableColumn<ReportLedgerClearance>[] = [
	{ key: "schoolId", label: "Student ID" },
	{ key: "studentName", label: "Student" },
	{ key: "requirement", label: "Requirement" },
	{
		key: "status",
		label: "Status",
		render: (r) => statusPill(r.status),
		getSortValue: (r) => r.status,
		getCsvValue: (r) => r.status,
	},
	{ key: "verifiedBy", label: "Verified By", render: (r) => r.verifiedBy ?? "—" },
	{ key: "verifiedAt", label: "Verified At", render: (r) => formatDate(r.verifiedAt) },
];

const importRowColumns: GrandTableColumn<ImportBatchRow>[] = [
	{ key: "rowNumber", label: "Row #", getSortValue: (r) => r.rowNumber },
	{ key: "schoolId", label: "Student ID" },
	{ key: "firstName", label: "First Name" },
	{ key: "lastName", label: "Last Name" },
	{ key: "course", label: "Program" },
	{ key: "yearLevel", label: "Year" },
	{ key: "section", label: "Section" },
	{ key: "department", label: "College" },
	{ key: "campus", label: "Campus" },
	{
		key: "action",
		label: "Action",
		render: (r) => statusPill(r.action),
		getSortValue: (r) => r.action,
		getCsvValue: (r) => r.action,
	},
];

const Report: React.FC = () => {
	const [activeTab, setActiveTab] = useState<ReportTabId>("archive");
	const [recordType, setRecordType] = useState<RecordType>("students");
	const [searchTerm, setSearchTerm] = useState("");
	const [selectedReport, setSelectedStudent] = useState<OrganizationReport | null>(null);
	const [selectedCategory, setSelectedCategory] = useState<string>("All");

	const [ledgers, setLedgers] = useState<ReportLedgersResponse | null>(null);
	const [ledgersLoading, setLedgersLoading] = useState(false);
	const [ledgersError, setLedgersError] = useState<string | null>(null);

	const [activityLogs, setActivityLogs] = useState<RecentActivityItem[]>([]);
	const [activityLoading, setActivityLoading] = useState(false);
	const [activityError, setActivityError] = useState<string | null>(null);

	// "" = the active term (server default), "ALL" = every semester on record.
	const [termScope, setTermScope] = useState<string>(() => readStoredTermScope());
	const [terms, setTerms] = useState<AcademicTermRecord[]>([]);
	const ledgersScopeRef = useRef<string | null>(null);

	const termScopeParams = useMemo(
		() => (termScope === "ALL" ? { allTerms: true as const } : termScope ? { termId: termScope } : {}),
		[termScope]
	);

	const [summary, setSummary] = useState<ReportsSummaryResponse | null>(null);
	const [summaryLoading, setSummaryLoading] = useState(true);
	const [summaryError, setSummaryError] = useState<string | null>(null);

	const [batches, setBatches] = useState<ReportLedgerImport[]>([]);
	const [batchesLoading, setBatchesLoading] = useState(false);
	const [batchesError, setBatchesError] = useState<string | null>(null);

	const { page: batchPage, setPage: setBatchPage, totalPages: batchTotalPages, totalItems: batchTotalItems, pageSize: batchPageSize, paginatedItems: paginatedBatches } = usePagination(batches);

	const [selectedBatch, setSelectedBatch] = useState<{ meta: ReportLedgerImport; rows: ImportBatchRow[] } | null>(null);
	const [batchDetailLoading, setBatchDetailLoading] = useState(false);
	const [batchDetailError, setBatchDetailError] = useState<string | null>(null);

	const [publishingId, setPublishingId] = useState<string | null>(null);
	const [publishError, setPublishError] = useState<string | null>(null);

	const [masterlistDeleteTarget, setMasterlistDeleteTarget] = useState<MasterlistDeleteTarget | null>(null);
	const [masterlistDeleteConfirm, setMasterlistDeleteConfirm] = useState("");
	const [masterlistDeleting, setMasterlistDeleting] = useState(false);
	const [masterlistDeleteError, setMasterlistDeleteError] = useState<string | null>(null);

	const [exporting, setExporting] = useState(false);
	const [exportError, setExportError] = useState<string | null>(null);

	const [documents, setDocuments] = useState<ArchiveDocumentItem[]>([]);
	const [documentsLoading, setDocumentsLoading] = useState(true);
	const [documentsError, setDocumentsError] = useState<string | null>(null);
	const [refreshing, setRefreshing] = useState(false);

	const loadDocuments = async (): Promise<void> => {
		try {
			const data = await api.documents.list();
			setDocuments(data);
			setDocumentsError(null);
		} catch (e) {
			setDocumentsError(e instanceof Error ? e.message : "Could not load archive documents");
		} finally {
			setDocumentsLoading(false);
			setRefreshing(false);
		}
	};

	useEffect(() => {
		const load = async () => {
			await loadDocuments();
		};
		load();
	}, []);

	const refreshDocuments = () => {
		setRefreshing(true);
		setDocumentsLoading(true);
		loadDocuments();
	};

	const handleVerify = async (docId: string) => {
		try {
			await api.documents.verify(docId);
			refreshDocuments();
		} catch {
			// verification failed — silently ignore
		}
	};

	const handleDownload = (docId: string) => {
		api.documents.download(docId).catch(() => {
			// download failed — silently ignore
		});
	};

	const needsLedgers = activeTab === "records" && recordType !== "imports" && recordType !== "activity";
	const needsBatches = activeTab === "records" && recordType === "imports";
	const needsActivity = activeTab === "records" && recordType === "activity";

	useEffect(() => {
		api.terms.getAll()
			.then((data) => {
				setTerms(data);
				// A remembered semester that no longer exists falls back to the active term.
				if (termScope && termScope !== "ALL" && !data.some((t) => t.id === termScope)) {
					setTermScope("");
					storeTermScope("");
				}
			})
			.catch(() => { /* non-critical */ });
		// eslint-disable-next-line react-hooks/exhaustive-deps -- validate the remembered scope once, when terms arrive
	}, []);

	useEffect(() => {
		const load = async () => {
			setSummaryLoading(true);
			setSummaryError(null);
			try {
				const data = await api.reports.getSummary(termScopeParams);
				setSummary(data);
			} catch (e) {
				setSummaryError(e instanceof Error ? e.message : "Could not load report summary");
			} finally {
				setSummaryLoading(false);
			}
		};
		load();
	}, [termScopeParams]);

	useEffect(() => {
		if (needsLedgers) {
			// Only refetch when the semester scope changes, not on every record-type switch.
			const scopeKey = JSON.stringify(termScopeParams);
			if (ledgersScopeRef.current === scopeKey) return;
			ledgersScopeRef.current = scopeKey;
			const load = async () => {
				setLedgersLoading(true);
				setLedgersError(null);
				try {
					const data = await api.reports.getLedgers(termScopeParams);
					setLedgers(data);
				} catch (e) {
					setLedgersError(e instanceof Error ? e.message : "Could not load report records");
				} finally {
					setLedgersLoading(false);
				}
			};
			load();
		}
		if (needsBatches) {
			if (batches.length > 0) return;
			const load = async () => {
				setBatchesLoading(true);
				setBatchesError(null);
				try {
					const data = await api.reports.getImportBatches();
					setBatches(data);
				} catch (e) {
					setBatchesError(e instanceof Error ? e.message : "Could not load import batches");
				} finally {
					setBatchesLoading(false);
				}
			};
			load();
		}
		if (needsActivity) {
			const load = async () => {
				setActivityLoading(true);
				setActivityError(null);
				try {
					const data = await api.reports.getRecentActivity(150);
					setActivityLogs(data);
				} catch (e) {
					setActivityError(e instanceof Error ? e.message : "Could not load user activity logs");
				} finally {
					setActivityLoading(false);
				}
			};
			load();
		}
	}, [needsLedgers, needsBatches, needsActivity, recordType, termScopeParams, batches.length]);

	const openBatch = async (batch: ReportLedgerImport) => {
		setBatchDetailLoading(true);
		setBatchDetailError(null);
		try {
			const detail = await api.reports.getImportBatch(batch.id);
			setSelectedBatch({ meta: batch, rows: detail.rows });
		} catch (e) {
			setBatchDetailError(e instanceof Error ? e.message : "Could not load batch contents");
		} finally {
			setBatchDetailLoading(false);
		}
	};

	const backToList = () => {
		setSelectedBatch(null);
		setBatchDetailError(null);
	};

	const handlePublish = async (e: React.MouseEvent, batch: ReportLedgerImport) => {
		e.stopPropagation();
		setPublishingId(batch.id);
		setPublishError(null);
		try {
			const doc = await api.documents.publishImport(batch.id);
			setBatches((prev) => prev.map((b) => (b.id === batch.id ? { ...b, documentId: doc.id } : b)));
		} catch (err) {
			setPublishError(err instanceof Error ? err.message : "Could not publish import to archive");
		} finally {
			setPublishingId(null);
		}
	};

	const handleExport = async () => {
		setExportError(null);
		setExporting(true);
		try {
			await api.reports.exportXlsx(termScopeParams);
		} catch (err) {
			setExportError(err instanceof Error ? err.message : "Export failed");
		} finally {
			setExporting(false);
		}
	};

	const openMasterlistDelete = (target: MasterlistDeleteTarget) => {
		setMasterlistDeleteTarget(target);
		setMasterlistDeleteConfirm("");
		setMasterlistDeleteError(null);
	};

	const closeMasterlistDelete = () => {
		if (masterlistDeleting) return;
		setMasterlistDeleteTarget(null);
		setMasterlistDeleteConfirm("");
		setMasterlistDeleteError(null);
	};

	const refreshReportData = async () => {
		const [ledgerData, summaryData] = await Promise.all([
			api.reports.getLedgers(termScopeParams),
			api.reports.getSummary(termScopeParams),
		]);
		setLedgers(ledgerData);
		setSummary(summaryData);
	};

	const handleMasterlistDelete = async () => {
		const target = masterlistDeleteTarget;
		if (!target || masterlistDeleteConfirm.trim().toUpperCase() !== "DELETE") return;
		setMasterlistDeleting(true);
		setMasterlistDeleteError(null);
		try {
			switch (target.kind) {
				case "student":
					await api.students.delete(target.id);
					break;
				case "membership":
					await api.reports.deleteMembership(target.id);
					break;
				case "violation":
					await api.violations.remove(target.id);
					break;
				case "submission":
					await api.reports.deleteSubmission(target.id);
					break;
				case "clearance":
					await api.reports.deleteClearance(target.id);
					break;
			}
			setMasterlistDeleteTarget(null);
			setMasterlistDeleteConfirm("");
			await refreshReportData();
		} catch (err) {
			setMasterlistDeleteError(err instanceof Error ? err.message : "Could not delete record");
		} finally {
			setMasterlistDeleting(false);
		}
	};

	const activityColumns: GrandTableColumn<RecentActivityItem>[] = [
		{ key: "actorName", label: "Actor", render: (r) => <span className="font-bold text-gray-900 dark:text-gray-100">{r.actorName}</span> },
		{ key: "actorRole", label: "Role", render: (r) => statusPill(r.actorRole ?? "SYSTEM") },
		{ key: "action", label: "Action", render: (r) => <span className="font-mono text-xs font-bold text-primary-900 dark:text-primary-400">{r.action}</span> },
		{ key: "targetEntity", label: "Target" },
		{ key: "targetId", label: "Target ID", render: (r) => <span className="font-mono text-xs">{r.targetId ?? "—"}</span> },
		{ key: "createdAt", label: "Timestamp", getCsvValue: (r) => new Date(r.createdAt).toLocaleString("en-PH"), render: (r) => new Date(r.createdAt).toLocaleString("en-PH") },
	];

	const renderDeleteAction = (target: MasterlistDeleteTarget) => (
		<button
			type="button"
			onClick={() => openMasterlistDelete(target)}
			title="Delete record"
			aria-label={`Delete ${target.label}`}
			className="inline-flex items-center justify-center h-10 w-10 rounded-lg bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 text-gray-400 hover:text-red-600 hover:border-red-200 dark:hover:border-red-900/50 hover:bg-red-50 dark:hover:bg-red-900/10 transition-all"
		>
			<Trash2 className="h-4 w-4" />
		</button>
	);

	const renderGrandTable = <T,>(title: string, subtitle: string, columns: GrandTableColumn<T>[], rows: T[], csvFileName: string, emptyMessage: string, renderActions?: (row: T) => React.ReactNode) => {
		return (
			<div className="space-y-8">
				<div className="flex items-baseline justify-between flex-wrap gap-4">
					<div className="text-left">
						<h2 className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase leading-none">{title}</h2>
						<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-3">
							{subtitle} <span className="text-primary-900 dark:text-primary-400 font-black ml-1">• {ledgers?.activeTerm === "All Semesters" ? "All Semesters" : formatTerm(ledgers?.activeTerm)}</span>
						</p>
					</div>
				</div>
				<GrandTable columns={columns} rows={rows} csvFileName={csvFileName} emptyMessage={emptyMessage} renderActions={renderActions} />
			</div>
		);
	};

	const renderRecordTable = () => {
		if (!ledgers) return null;
		switch (recordType) {
			case "students":
				return renderGrandTable("Student Records", "Master student registry", studentColumns, ledgers.students, "student-records.csv", "No student records", (r) =>
					renderDeleteAction({ kind: "student", id: r.id, label: r.name || r.schoolId, detail: `Student record • ${r.schoolId}` })
				);
			case "roster":
				return renderGrandTable("Student Clearance List", "Per-student clearance progress", rosterColumns, ledgers.roster, "student-clearance-list.csv", "No clearance list data for the selected semester", (r) =>
					renderDeleteAction({ kind: "student", id: r.id, label: r.name || r.schoolId, detail: `Student clearance record • ${r.schoolId}` })
				);
			case "memberships":
				return renderGrandTable("Organization Members", "Student organization memberships", membershipColumns, ledgers.memberships, "organization-members.csv", "No organization memberships yet", (r) =>
					renderDeleteAction({ kind: "membership", id: r.id, label: r.studentName || r.schoolId, detail: `${r.org} membership • ${r.position}` })
				);
			case "violations":
				return renderGrandTable("Violation Records", "Student violation records", violationColumns, ledgers.violations, "violation-records.csv", "No violation records yet", (r) =>
					renderDeleteAction({ kind: "violation", id: r.id, label: r.caseNumber, detail: `${r.studentName} • ${r.offenseTitle}` })
				);
			case "documents":
				return renderGrandTable("Submitted Documents", "Submitted requirement documents", docColumns, ledgers.docSubmissions, "submitted-documents.csv", "No submitted documents yet", (r) =>
					renderDeleteAction({ kind: "submission", id: r.id, label: r.filename || r.type, detail: `${r.studentName} • ${r.type}` })
				);
			case "clearances":
				return renderGrandTable("Clearance Status", "Per-requirement clearance state", clearanceColumns, ledgers.clearances, "clearance-status.csv", "No clearance records for the selected semester", (r) =>
					renderDeleteAction({ kind: "clearance", id: r.id, label: r.requirement, detail: `${r.studentName} • ${r.requirement}` })
				);
			default:
				return null;
		}
	};

	const formatTerm = (t: string | undefined): string => {
		if (!t) return "";
		return t.replace(/_/g, " ");
	};

	const activeTermOptionLabel = (list: AcademicTermRecord[]): string => {
		const active = list.find((t) => t.isActive);
		return active ? `Current term — ${active.academicYear} ${formatTerm(active.term)}` : "Current term";
	};

	return (
		<div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
			{/* Tab Bar */}
			<div className="flex flex-wrap items-center gap-3">
				{TABS.map((tab) => {
					const Icon = tab.icon;
					const active = activeTab === tab.id;
					return (
						<button
							key={tab.id}
							onClick={() => setActiveTab(tab.id)}
							className={`inline-flex items-center gap-2 px-5 py-3 rounded-lg text-[10px] font-black uppercase tracking-widest border transition-all ${
								active
									? "bg-primary-900 text-white border-primary-900 shadow-lg shadow-primary-900/20"
									: "bg-white dark:bg-gray-900 text-gray-500 dark:text-gray-400 border-gray-100 dark:border-gray-800 hover:border-primary-900 dark:hover:border-primary-400 hover:text-primary-900 dark:hover:text-primary-400"
							}`}
						>
							<Icon className="h-4 w-4" />
							{tab.label}
						</button>
					);
				})}
				<div className="ml-auto flex items-center gap-3">
					{exportError ? (
						<span className="text-[10px] font-black uppercase tracking-widest text-red-600 dark:text-red-400">{exportError}</span>
					) : null}
					<button
						onClick={handleExport}
						disabled={exporting}
						className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-[10px] font-black uppercase tracking-widest border border-primary-900 bg-primary-900 text-white shadow-lg shadow-primary-900/20 transition-all hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed"
					>
						<Download className="h-4 w-4" />
						{exporting ? "Exporting..." : "Export All (XLSX)"}
					</button>
				</div>
			</div>

			{/* Masterlist (tab 2) — unified table, filter picks the record type */}
			{activeTab === "records" ? (
				<div className="space-y-8">
					<div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
						<div className="text-left">
							<h2 className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase leading-none">Masterlist</h2>
							<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-3">
								Student affairs records across all domains — filter by record type
							</p>
						</div>
						<div className="flex flex-col sm:flex-row justify-end gap-6 text-left">
						<div className="flex flex-col justify-end gap-3 text-left min-w-[240px]">
							<div className="flex items-center gap-2 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em] ml-1">
								<Filter size={12} />
								Semester Scope
							</div>
							<Select
								id="report-term-scope"
								value={termScope}
								onChange={(e) => {
									setTermScope(e.target.value);
									storeTermScope(e.target.value);
								}}
								className="[&>div>select]:rounded-lg [&>div>select]:border-gray-100 [&>div>select]:bg-gray-50 dark:[&>div>select]:bg-gray-800 dark:[&>div>select]:border-gray-700 [&>div>select]:p-4 [&>div>select]:text-xs [&>div>select]:font-black [&>div>select]:uppercase [&>div>select]:tracking-widest"
							>
								<option value="" className="dark:bg-gray-900">
									{activeTermOptionLabel(terms)}
								</option>
								{terms.filter((t) => !t.isActive).map((t) => (
									<option key={t.id} value={t.id} className="dark:bg-gray-900">
										{t.academicYear} {formatTerm(t.term)}
									</option>
								))}
								<option value="ALL" className="dark:bg-gray-900">All semesters (lifetime)</option>
							</Select>
						</div>
						<div className="flex flex-col justify-end gap-3 text-left min-w-[240px]">
							<div className="flex items-center gap-2 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em] ml-1">
								<Filter size={12} />
								Filter Record Type
							</div>
							<Select
								value={recordType}
								onChange={(e) => {
									const next = e.target.value as RecordType;
									if (next !== "imports") setSelectedBatch(null);
									setRecordType(next);
								}}
								className="[&>div>select]:rounded-lg [&>div>select]:border-gray-100 [&>div>select]:bg-gray-50 dark:[&>div>select]:bg-gray-800 dark:[&>div>select]:border-gray-700 [&>div>select]:p-4 [&>div>select]:text-xs [&>div>select]:font-black [&>div>select]:uppercase [&>div>select]:tracking-widest"
							>
								{RECORD_FILTERS.map((r) => (
									<option key={r.id} value={r.id} className="dark:bg-gray-900">
										{r.label}
									</option>
								))}
							</Select>
						</div>
						</div>
					</div>

					{recordType === "activity" ? (
						activityLoading ? (
							<div className="py-24 flex flex-col items-center justify-center gap-4">
								<Loader2 className="h-8 w-8 animate-spin text-primary-900 dark:text-primary-400" />
								<p className="text-xs font-black text-gray-400 uppercase tracking-widest">Loading user activity logs...</p>
							</div>
						) : activityError ? (
							<Card className="border-none shadow-sm p-10 bg-white dark:bg-gray-900">
								<p className="text-sm font-bold text-red-600 dark:text-red-400">{activityError}</p>
							</Card>
						) : (
							<div className="space-y-6">
								<div className="text-left">
									<h2 className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase leading-none">User Activity Logs</h2>
									<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-3">
										Audit trail of system actions across admin, organization, and student accounts
									</p>
								</div>
								<GrandTable
									columns={activityColumns}
									rows={activityLogs}
									csvFileName="user-activity-logs.csv"
									emptyMessage="No user activity logs recorded yet"
									searchKeys={(r) => `${r.actorName} ${r.actorRole ?? ""} ${r.action} ${r.targetEntity} ${r.targetId ?? ""}`}
								/>
							</div>
						)
					) : recordType === "imports" ? (
						selectedBatch ? (
							<div className="space-y-8">
								<button
									onClick={backToList}
									className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 text-[10px] font-black uppercase tracking-widest text-gray-500 dark:text-gray-400 hover:border-primary-900 dark:hover:border-primary-400 hover:text-primary-900 dark:hover:text-primary-400 transition-all"
								>
									<ChevronLeft className="h-4 w-4" />
									Back to batches
								</button>
								<div className="flex items-baseline justify-between flex-wrap gap-4">
									<div className="text-left">
										<h2 className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase leading-none">{selectedBatch.meta.fileName}</h2>
										<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-3">
											{formatTerm(selectedBatch.meta.term)} • Imported {formatDate(selectedBatch.meta.importedAt)}
										</p>
									</div>
									<div className="flex items-center gap-3">
										<Badge color="success" className="rounded-full px-4 py-1.5 uppercase text-[10px] font-black tracking-widest">{selectedBatch.meta.createdCount} created</Badge>
										<Badge color="blue" className="rounded-full px-4 py-1.5 uppercase text-[10px] font-black tracking-widest">{selectedBatch.meta.updatedCount} updated</Badge>
									</div>
								</div>
								{batchDetailLoading ? (
									<Card className="border-none shadow-sm p-10 bg-white dark:bg-gray-900 flex items-center justify-center gap-3">
										<Loader2 className="h-6 w-6 animate-spin text-primary-900 dark:text-primary-400" />
										<p className="text-xs font-black text-gray-400 uppercase tracking-widest">Loading batch contents...</p>
									</Card>
								) : batchDetailError ? (
									<Card className="border-none shadow-sm p-10 bg-white dark:bg-gray-900">
										<p className="text-sm font-bold text-red-600 dark:text-red-400">{batchDetailError}</p>
									</Card>
								) : (
									<GrandTable
										columns={importRowColumns}
										rows={selectedBatch.rows}
										csvFileName={`${selectedBatch.meta.fileName.replace(/\.[^.]+$/, "")}-contents.csv`}
										emptyMessage="This file contained no usable rows"
										searchKeys={(r) => `${r.schoolId} ${r.firstName} ${r.lastName} ${r.course}`}
									/>
								)}
							</div>
						) : (
							<div className="space-y-8">
								{batchesLoading ? (
									<Card className="border-none shadow-sm p-10 bg-white dark:bg-gray-900 flex items-center justify-center gap-3">
										<Loader2 className="h-6 w-6 animate-spin text-primary-900 dark:text-primary-400" />
										<p className="text-xs font-black text-gray-400 uppercase tracking-widest">Loading import batches...</p>
									</Card>
								) : batchesError ? (
									<Card className="border-none shadow-sm p-10 bg-white dark:bg-gray-900">
										<p className="text-sm font-bold text-red-600 dark:text-red-400">{batchesError}</p>
									</Card>
								) : publishError ? (
									<Card className="border-none shadow-sm p-10 bg-white dark:bg-gray-900 my-8">
										<p className="text-sm font-bold text-red-600 dark:text-red-400">{publishError}</p>
									</Card>
								) : (
									<div className="overflow-x-auto">
										<table className="min-w-full divide-y divide-gray-50 dark:divide-gray-800 text-left">
											<thead>
												<tr className="bg-gray-50/50 dark:bg-gray-800/50">
													<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">File</th>
													<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Term</th>
													<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Created</th>
													<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Updated</th>
													<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Imported</th>
													<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500 text-right">Action</th>
												</tr>
											</thead>
											<tbody className="divide-y divide-gray-50 dark:divide-gray-800 bg-white dark:bg-gray-900">
												{batches.length === 0 ? (
													<tr>
														<td colSpan={6}>
															<div className="py-16 flex flex-col items-center justify-center gap-4 text-center">
																<div className="h-12 w-12 rounded-lg bg-gray-50 dark:bg-gray-800 flex items-center justify-center text-gray-400 dark:text-gray-500">
																	<FileInput size={22} />
																</div>
																<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">No imports yet</p>
															</div>
														</td>
													</tr>
												) : (
													paginatedBatches.map((batch) => (
														<tr
															key={batch.id}
															onClick={() => openBatch(batch)}
															className="group hover:bg-primary-50/30 dark:hover:bg-primary-900/5 transition-colors cursor-pointer"
														>
															<td className="whitespace-nowrap px-4 py-3">
																<div className="flex items-center gap-3">
																	<div className="h-9 w-9 shrink-0 rounded-lg bg-primary-900/5 dark:bg-primary-400/10 flex items-center justify-center text-primary-900 dark:text-primary-400 group-hover:bg-primary-900 dark:group-hover:bg-primary-400 group-hover:text-white dark:group-hover:text-black transition-all">
																		<FileInput size={19} />
																	</div>
																	<p className="text-base font-black text-gray-900 dark:text-gray-100 font-mono tracking-tight group-hover:text-primary-900 dark:group-hover:text-primary-400 transition-colors">
																		{batch.fileName}
																	</p>
																</div>
															</td>
															<td className="whitespace-nowrap px-4 py-3">{formatTerm(batch.term)}</td>
															<td className="whitespace-nowrap px-4 py-3">
																<Badge color="success" className="rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-widest">{batch.createdCount}</Badge>
															</td>
															<td className="whitespace-nowrap px-4 py-3">
																<Badge color="blue" className="rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-widest">{batch.updatedCount}</Badge>
															</td>
															<td className="whitespace-nowrap px-4 py-3 text-sm font-bold text-gray-500 dark:text-gray-400">
																{formatDate(batch.importedAt)}
															</td>
															<td className="whitespace-nowrap px-4 py-3 text-right">
																<div className="inline-flex items-center gap-2 justify-end">
																	{batch.documentId ? (
																		<Badge color="blue" className="rounded-full px-4 py-2.5 text-[10px] font-black uppercase tracking-widest">
																			<Archive className="h-3.5 w-3.5 mr-1.5 inline" />
																			In Archive
																		</Badge>
																	) : (
																		<button
																			onClick={(e) => handlePublish(e, batch)}
																			disabled={publishingId === batch.id}
																			className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary-900 text-white text-[10px] font-black uppercase tracking-widest shadow-lg shadow-primary-900/20 transition-all hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed"
																		>
																			{publishingId === batch.id ? (
																				<Loader2 className="h-4 w-4 animate-spin" />
																			) : (
																				<Archive className="h-4 w-4" />
																			)}
																			{publishingId === batch.id ? "Publishing..." : "Publish to Archive"}
																		</button>
																	)}
																	<div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 text-[10px] font-black uppercase tracking-widest text-gray-600 dark:text-gray-400 group-hover:border-primary-900 dark:group-hover:border-primary-400 group-hover:text-primary-900 dark:group-hover:text-primary-400 transition-all">
																		<ExternalLink className="h-4 w-4" />
																		View
																	</div>
																</div>
															</td>
														</tr>
													))
												)}
											</tbody>
										</table>
									<TablePagination page={batchPage} totalPages={batchTotalPages} totalItems={batchTotalItems} pageSize={batchPageSize} onPageChange={setBatchPage} />
									</div>
								)}
							</div>
						)
					) : ledgersLoading ? (
						<div className="py-24 flex flex-col items-center justify-center gap-4">
							<Loader2 className="h-8 w-8 animate-spin text-primary-900 dark:text-primary-400" />
							<p className="text-xs font-black text-gray-400 uppercase tracking-widest">Loading report records...</p>
						</div>
					) : ledgersError ? (
						<Card className="border-none shadow-sm p-10 bg-white dark:bg-gray-900">
							<p className="text-sm font-bold text-red-600 dark:text-red-400">{ledgersError}</p>
						</Card>
					) : ledgers ? (
						renderRecordTable()
					) : null}
				</div>
			) : null}

			{/* Organization Archive (tab 1) — preserved */}
			{activeTab === "archive" ? (
				<>
					<OrganizationArchiveSection
						searchTerm={searchTerm}
						setSearchTerm={setSearchTerm}
						selectedCategory={selectedCategory}
						setSelectedCategory={setSelectedCategory}
						summary={summary}
						summaryLoading={summaryLoading}
						summaryError={summaryError}
						documents={documents}
						documentsLoading={documentsLoading}
						documentsError={documentsError}
						refreshing={refreshing}
						onRefresh={refreshDocuments}
						onInspect={(r) => setSelectedStudent(r)}
					/>
				</>
			) : null}

			{/* Masterlist record deletion — requires typing DELETE */}
			<CustomModal
				show={!!masterlistDeleteTarget}
				onClose={closeMasterlistDelete}
				title="Confirm Record Deletion"
				subtitle={masterlistDeleteTarget?.detail}
				icon={Trash2}
				iconColor="text-red-600"
				maxWidth="max-w-md"
			>
				<div className="space-y-6 text-left">
					<div className="p-4 rounded-lg bg-gray-50 dark:bg-gray-800/50 space-y-2 border border-gray-100 dark:border-gray-700">
						<p className="text-xs font-bold text-gray-700 dark:text-gray-300">
							Are you sure you want to permanently delete <span className="font-black text-gray-900 dark:text-white">{masterlistDeleteTarget?.label}</span>? This action cannot be undone.
						</p>
						<p className="text-[11px] font-medium text-gray-500 dark:text-gray-400">
							To proceed, please type <span className="font-mono font-black text-gray-900 dark:text-white uppercase tracking-wider">DELETE</span> below:
						</p>
					</div>

					<div className="space-y-2">
						<input
							type="text"
							autoFocus
							placeholder="Type DELETE to confirm"
							value={masterlistDeleteConfirm}
							onChange={(e) => setMasterlistDeleteConfirm(e.target.value)}
							className="w-full text-center rounded-lg border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-3.5 text-sm font-black uppercase tracking-widest text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-900/20"
						/>
					</div>

					{masterlistDeleteError ? (
						<p className="text-xs font-bold text-red-600 dark:text-red-400">{masterlistDeleteError}</p>
					) : null}

					<div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-800">
						<button
							type="button"
							onClick={closeMasterlistDelete}
							disabled={masterlistDeleting}
							className="inline-flex items-center justify-center px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-none shadow-sm disabled:opacity-40 disabled:cursor-not-allowed"
						>
							Cancel
						</button>
						<button
							type="button"
							disabled={masterlistDeleting || masterlistDeleteConfirm.trim().toUpperCase() !== "DELETE"}
							onClick={handleMasterlistDelete}
							className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg font-black uppercase tracking-widest text-xs text-white bg-red-600 hover:bg-red-700 transition-all shadow-md active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
						>
							{masterlistDeleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <AlertTriangle className="h-4 w-4" />}
							{masterlistDeleting ? "Deleting..." : "Delete Record"}
						</button>
					</div>
				</div>
			</CustomModal>

			<ReportViewerModal
				report={selectedReport}
				onClose={() => setSelectedStudent(null)}
				onDownload={selectedReport ? handleDownload.bind(null, selectedReport.sourceId) : undefined}
				onVerify={selectedReport ? handleVerify.bind(null, selectedReport.sourceId) : undefined}
			/>
		</div>
	);
};

export default Report;