import React, { useState, useEffect } from "react";
import { Card, Button } from "flowbite-react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, Building2, CheckCircle2, ChevronRight, Clock3, FileText, Users, Download, CalendarDays, UploadCloud, Trash2, Plus, Loader2, GraduationCap, IdCard } from "lucide-react";
import { api, type AcademicTermRecord, type ReportsSummaryResponse, type RecentActivityItem, type StudentGuidelineItem } from "../../services/api";
import CustomModal from "../../components/shared/CustomModal";
import PieChart from "../../components/shared/PieChart";

import { storeTermScope } from "../../utils/termScope";

const formatTermLabel = (t: { academicYear: string; term: string }) =>
	`${t.academicYear} ${t.term.replace('_SEMESTER', '').replace('FIRST', '1st Sem').replace('SECOND', '2nd Sem').replace('SUMMER', 'Summer')}`;

const ACTIVITY_TITLE: Record<string, string> = {
	DATA_IMPORT_BATCH: 'Data import completed',
	DATA_IMPORT_HISTORY_DELETE: 'Import history removed',
	DOCUMENT_UPLOAD: 'Document uploaded',
	DOCUMENT_VERIFY: 'Document verified',
	DOCUMENT_SUBMIT: 'Document submitted',
	DOCUMENT_DELETE: 'Document removed',
	DOCUMENT_PUBLISH_IMPORT: 'Import published to archive',
	REQUIREMENT_STATUS_UPDATE: 'Requirement status updated',
	REQUIREMENTS_BULK_VERIFY: 'Requirements bulk-verified',
	REQUIREMENT_DELETE: 'Requirement removed',
	REQUIREMENT_REORDER: 'Requirements reordered',
	VIOLATION_LOGGED: 'Violation filed',
	VIOLATION_UPDATED: 'Violation updated',
	VIOLATION_EXPUNGED: 'Violation expunged',
	MEMBER_ADD: 'Member added',
	MEMBER_REMOVE: 'Member removed',
	MEMBER_UPDATE: 'Member updated',
	MEMBERSHIP_DELETE: 'Membership removed',
	ORG_PROFILE_UPDATE: 'Organization updated',
	ORG_DELETE: 'Organization removed',
	STUDENT_PROFILE_UPDATE: 'Student profile updated',
	STUDENT_DELETE: 'Student removed',
	STUDENT_SELF_REGISTRATION: 'Student self-registered',
	STUDENT_ACCOUNT_CLAIMED: 'Student account claimed',
	STUDENT_MANUAL_ENROLLMENT: 'Student manually enrolled',
	STUDENTS_BULK_STATUS_UPDATE: 'Student statuses updated',
	STAFF_ACCOUNT_CREATE: 'Staff account created',
	STAFF_ACCOUNT_UPDATE: 'Staff account updated',
	STAFF_PASSWORD_RESET: 'Staff password reset',
	PASSWORD_CHANGE: 'Password changed',
	PASSWORD_RESET_REQUESTED: 'Password reset requested',
	PASSWORD_RESET_COMPLETED: 'Password reset completed',
	EVENT_CREATE: 'Calendar event created',
	EVENT_UPDATE: 'Calendar event updated',
	EVENT_DELETE: 'Calendar event removed',
	ATTENDANCE_IMPORT: 'Attendance imported',
	GUIDELINE_UPLOAD: 'Guideline uploaded',
	GUIDELINE_DELETE: 'Guideline removed',
	TERMS: 'Term updated',
	SEMESTER_CARRY_OVER: 'Semester carry-over applied',
	SEMESTER_ID_VALIDATED: 'Semester ID validated',
	SEMESTER_ID_BULK_VALIDATED: 'Semester IDs bulk-validated',
	PHYSICAL_ID_VERIFIED: 'Physical ID verified',
	CLEARANCE_DELETE: 'Clearance removed',
	BULK_CLEARANCE_SIGN_OFF: 'Bulk clearance sign-off',
	FLAG_FOR_SAS_REVIEW: 'Flagged for SAS review',
	REQUIREMENT_AUTO_CLEARED_ATTENDANCE: 'Requirement auto-cleared (attendance)',
};

const ACTIVITY_TARGET: Record<string, string> = {
	DATA_IMPORT_BATCH: '/admin/data-integration',
	DATA_IMPORT_HISTORY_DELETE: '/admin/data-integration',
	DOCUMENT_UPLOAD: '/admin/report',
	DOCUMENT_VERIFY: '/admin/report',
	DOCUMENT_SUBMIT: '/admin/report',
	ORG_PROFILE_UPDATE: '/admin/organizations',
	ORG_DELETE: '/admin/organizations',
	STUDENT_PROFILE_UPDATE: '/admin/students',
	STUDENT_DELETE: '/admin/students',
	STUDENTS_BULK_STATUS_UPDATE: '/admin/students',
	STAFF_ACCOUNT_CREATE: '/admin/settings',
	STAFF_ACCOUNT_UPDATE: '/admin/settings',
	EVENT_CREATE: '/admin/calendar',
	EVENT_UPDATE: '/admin/calendar',
	EVENT_DELETE: '/admin/calendar',
	ATTENDANCE_IMPORT: '/admin/attendance',
	GUIDELINE_UPLOAD: '/admin/settings',
};

function humanizeAction(action: string): string {
	return action
		.toLowerCase()
		.split('_')
		.map((w) => w.charAt(0).toUpperCase() + w.slice(1))
		.join(' ');
}

function describeActivity(item: RecentActivityItem): { title: string; detail: string; time: string; target: string } {
	const title = ACTIVITY_TITLE[item.action] ?? humanizeAction(item.action);
	const delta = (item.payloadDelta ?? {}) as Record<string, unknown>;
	const pick = (...keys: string[]) => {
		for (const k of keys) {
			const v = delta[k];
			if (v !== undefined && v !== null && String(v).trim() !== '') return String(v);
		}
		return '';
	};
	const fileName = pick('fileName', 'file');
	const studentName = pick('studentName', 'student', 'name');
	const orgName = pick('orgName', 'organization');
	const count = pick('importedCount', 'updatedCount', 'count', 'total');
	const term = pick('term', 'termLabel');
	const parts: string[] = [];
	if (fileName) parts.push(fileName);
	if (studentName && studentName !== fileName) parts.push(studentName);
	if (orgName && orgName !== studentName) parts.push(orgName);
	if (term) parts.push(term);
	if (count) parts.push(`${count} records`);
	let detail = parts.join(' • ');
	if (!detail) {
		detail = item.targetEntity
			? `${item.targetEntity}${item.targetId ? ' ' + item.targetId.slice(0, 8) : ''}`
			: 'System event recorded.';
	}
	if (item.actorName && item.actorName !== 'System') {
		detail = `${item.actorName} — ${detail}`;
	}
	const time = new Date(item.createdAt).toLocaleString('en-PH', {
		month: 'short',
		day: 'numeric',
		hour: 'numeric',
		minute: '2-digit',
	});
	const target = ACTIVITY_TARGET[item.action] ?? '/admin/report';
	return { title, detail, time, target };
}

const AdminOverview: React.FC = () => {
	const navigate = useNavigate();
	const [showExportModal, setShowExportModal] = useState(false);
	const [showRulebookModal, setShowRulebookModal] = useState(false);
	const [activityFeed, setActivityFeed] = useState<RecentActivityItem[]>([]);
	const [activityLoading, setActivityLoading] = useState(true);
	const [selectedActivity, setSelectedActivity] = useState<RecentActivityItem | null>(null);
	const [liveReport, setLiveReport] = useState<ReportsSummaryResponse | null>(null);
	const [orgCount, setOrgCount] = useState<number | null>(null);
	const [termsList, setTermsList] = useState<AcademicTermRecord[]>([]);
	// '' = current active term, 'ALL' = every semester, otherwise a term id.
	// Default to the currently active term so a stale semester picked in a
	// previous session never renders the wrong scope on load. A remembered
	// term that no longer exists is cleared when the terms list arrives.
	const [selectedTermId, setSelectedTermId] = useState<string>('');

	const [reportLoading, setReportLoading] = useState(true);
	const [reportError, setReportError] = useState<string | null>(null);
	const [pendingIdQueue, setPendingIdQueue] = useState<Awaited<ReturnType<typeof api.terms.getPendingIdValidations>> | null>(null);
	const [isExporting, setIsExporting] = useState(false);
	const [exportError, setExportError] = useState<string | null>(null);

	// Student Guidelines & Handbooks state
	const [guidelines, setGuidelines] = useState<StudentGuidelineItem[]>([]);
	const [guidelinesLoading, setGuidelinesLoading] = useState(false);
	const [showUploadForm, setShowUploadForm] = useState(false);
	const [uploadTitle, setUploadTitle] = useState("");
	const [uploadCategory, setUploadCategory] = useState("Handbook");
	const [uploadDescription, setUploadDescription] = useState("");
	const [selectedFile, setSelectedFile] = useState<File | null>(null);
	const [isUploading, setIsUploading] = useState(false);
	const [uploadError, setUploadError] = useState<string | null>(null);
	const [deletingId, setDeletingId] = useState<string | null>(null);
	const [downloadingId, setDownloadingId] = useState<string | null>(null);

	const loadGuidelines = async () => {
		setGuidelinesLoading(true);
		try {
			const data = await api.guidelines.list();
			setGuidelines(data);
		} catch (err) {
			console.error("Failed to load guidelines:", err);
		} finally {
			setGuidelinesLoading(false);
		}
	};

	const handleUploadGuideline = async (e: React.FormEvent) => {
		e.preventDefault();
		if (!selectedFile) {
			setUploadError("Please select a handbook file to upload.");
			return;
		}
		setUploadError(null);
		setIsUploading(true);
		try {
			await api.guidelines.upload(selectedFile, {
				title: uploadTitle.trim() || undefined,
				category: uploadCategory,
				description: uploadDescription.trim() || undefined,
			});
			setUploadTitle("");
			setUploadDescription("");
			setSelectedFile(null);
			setShowUploadForm(false);
			await loadGuidelines();
		} catch (err) {
			setUploadError(err instanceof Error ? err.message : "Failed to upload handbook");
		} finally {
			setIsUploading(false);
		}
	};

	const handleDeleteGuideline = async (id: string) => {
		if (!window.confirm("Are you sure you want to remove this handbook document? Students will no longer be able to download it.")) return;
		setDeletingId(id);
		try {
			await api.guidelines.remove(id);
			setGuidelines((prev) => prev.filter((g) => g.id !== id));
		} catch (err) {
			alert(err instanceof Error ? err.message : "Failed to delete handbook");
		} finally {
			setDeletingId(null);
		}
	};

	const handleDownloadGuideline = async (id: string, fileName: string) => {
		setDownloadingId(id);
		try {
			await api.guidelines.download(id, fileName);
		} catch (err) {
			alert(err instanceof Error ? err.message : "Failed to download handbook");
		} finally {
			setDownloadingId(null);
		}
	};

	const formatBytes = (bytes?: number | null) => {
		if (!bytes) return "—";
		if (bytes < 1024) return `${bytes} B`;
		if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
		return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
	};

	const handleSasExport = async () => {
		setExportError(null);
		setIsExporting(true);
		try {
			await api.reports.exportXlsx();
			setShowExportModal(false);
		} catch (err) {
			setExportError(err instanceof Error ? err.message : "Export failed");
		} finally {
			setIsExporting(false);
		}
	};

	useEffect(() => {
		api.terms.getAll()
			.then((terms) => {
				setTermsList(terms);
				// A remembered semester that no longer exists falls back to the
				// current active term, and the stored scope is cleared for next load.
				if (selectedTermId && selectedTermId !== 'ALL' && !terms.some((t) => t.id === selectedTermId)) {
					setSelectedTermId('');
					storeTermScope('');
				}
			})
			.catch((err) => console.error('Failed to load academic terms:', err));
		// eslint-disable-next-line react-hooks/exhaustive-deps -- validate the remembered scope once, when terms arrive
	}, []);

	useEffect(() => {
		let cancelled = false;
		api.reports.getRecentActivity(12)
			.then((items) => { if (!cancelled) setActivityFeed(items); })
			.catch(() => { if (!cancelled) setActivityFeed([]); })
			.finally(() => { if (!cancelled) setActivityLoading(false); });
		return () => { cancelled = true; };
	}, []);

	useEffect(() => {
		const queueTermId = selectedTermId && selectedTermId !== 'ALL'
			? selectedTermId
			: termsList.find((t) => t.isActive)?.id;
		let cancelled = false;
		if (!queueTermId) {
			Promise.resolve().then(() => { if (!cancelled) setPendingIdQueue(null); });
			return () => { cancelled = true; };
		}
		api.terms.getPendingIdValidations(queueTermId)
			.then((queue) => { if (!cancelled) setPendingIdQueue(queue); })
			.catch(() => { if (!cancelled) setPendingIdQueue(null); });
		return () => { cancelled = true; };
	}, [selectedTermId, termsList]);

	useEffect(() => {
		let cancelled = false;
		const loadReport = async () => {
			setReportLoading(true);
			setReportError(null);
			try {
				const summaryParams = selectedTermId === 'ALL'
					? { allTerms: true }
					: selectedTermId
						? { termId: selectedTermId }
						: undefined;
				const [summary, orgs] = await Promise.all([
					api.reports.getSummary(summaryParams),
					api.organizations.getAll(),
				]);
				if (cancelled) return;
				if (summary) {
					setLiveReport(summary);
				}
				setOrgCount(orgs?.length ?? 0);
			} catch (err) {
				if (!cancelled) setReportError(err instanceof Error ? err.message : "Could not load dashboard summary");
			} finally {
				if (!cancelled) setReportLoading(false);
			}
		};
		loadReport();
		return () => { cancelled = true; };
	}, [selectedTermId]);

	const statPlaceholder = reportLoading ? "…" : "—";
	const statTrend = reportLoading ? "Loading live data…" : "Unavailable";

	const activeTerm = termsList.find((t) => t.isActive) ?? null;
	const selectedTerm = selectedTermId && selectedTermId !== 'ALL'
		? termsList.find((t) => t.id === selectedTermId) ?? null
		: null;
	const scopeLabel = selectedTermId === 'ALL'
		? 'All semesters (lifetime)'
		: selectedTerm
			? formatTermLabel(selectedTerm)
			: activeTerm
				? `${formatTermLabel(activeTerm)} (active)`
				: 'No active term';

	const rosterLabel = liveReport?.rosterSource === 'ENROLLMENT'
		? 'enrollment records'
		: liveReport?.rosterSource === 'REQUIREMENTS'
			? 'requirement records (no enrollment data for this term)'
			: 'all student records';

	const completionPct = liveReport && liveReport.totalStudents > 0
		? Math.round((liveReport.completedCount / liveReport.totalStudents) * 100)
		: 0;
	const inProgressPct = liveReport && liveReport.totalStudents > 0
		? Math.round((liveReport.inProgressCount / liveReport.totalStudents) * 100)
		: 0;

	const distributionColors = ["#1e3a8a", "#2563eb", "#10b981", "#f59e0b", "#8b5cf6", "#ec4899", "#14b8a6", "#ef4444"];
	const studentDistribution = Object.entries(liveReport?.programStats ?? {})
		.sort(([, a], [, b]) => b.total - a.total)
		.map(([label, stats], index) => ({
			label,
			value: stats.total,
			color: distributionColors[index % distributionColors.length],
		}));

	const completionStatus = [
		{ label: "Fully Completed", value: liveReport?.completedCount ?? 0, color: "#10b981" },
		{ label: "Partially Cleared", value: liveReport?.inProgressCount ?? 0, color: "#f59e0b" },
		{ label: "Not Cleared", value: liveReport?.needsAttentionCount ?? 0, color: "#ef4444" },
	];

	const hasDistribution = liveReport !== null && studentDistribution.length > 0;
	const hasCompletion = liveReport !== null && completionStatus.some((d) => d.value > 0);

	const stats = [
		{ 
			title: "Total Students", 
			value: liveReport ? String(liveReport.totalStudents) : statPlaceholder, 
			icon: Users, 
			color: "text-blue-600",
			bg: "bg-blue-50",
			trend: liveReport
				? selectedTermId === 'ALL'
					? `All student records · ${scopeLabel}`
					: `Currently enrolled this semester (validated or not) · ${scopeLabel}`
				: statTrend,
			target: "/admin/students"
		},
		{ 
			title: "Active Organizations", 
			value: orgCount !== null ? String(orgCount) : statPlaceholder, 
			icon: Building2, 
			color: "text-primary-900",
			bg: "bg-primary-50",
			trend: orgCount !== null ? `${orgCount} registered groups` : statTrend,
			target: "/admin/organizations"
		},		{
			title: "Cleared Students", 
			value: liveReport ? String(liveReport.completedCount) : statPlaceholder, 
			icon: FileText, 
			color: "text-green-600",
			bg: "bg-green-50",
			trend: liveReport ? `${liveReport.completedCount} of ${liveReport.totalStudents} cleared · ${scopeLabel}` : statTrend,
			target: "/admin/report"
		},
		{
			title: "Graduated / Alumni",
			value: liveReport ? String(liveReport.graduatedCount ?? 0) : statPlaceholder,
			icon: GraduationCap,
			color: "text-indigo-600",
			bg: "bg-indigo-50",
			trend: liveReport ? `${liveReport.graduatedCount ?? 0} graduates · ${scopeLabel}` : statTrend,
			target: "/admin/students"
		},
	];

	return (
		<div className="relative">
			<div className="space-y-12 animate-in fade-in duration-500">
				{reportError ? (
					<div className="flex items-center gap-3 justify-center text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded-lg px-6 py-5">
						<AlertTriangle size={20} />
						<p className="text-sm font-bold">{reportError}</p>
					</div>
				) : null}
				{/* Scope header: every count below follows this selection. */}
				<div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between text-left">
					<div>
						<h1 className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Campus Overview</h1>
						<p className="mt-2 text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
							Showing <span className="text-primary-900 dark:text-primary-400">{scopeLabel}</span>
							<span className="text-gray-300 dark:text-gray-600"> · </span>
							{rosterLabel}
						</p>
					</div>
					<div className="flex flex-col gap-2 sm:items-end">
						<label htmlFor="dashboard-term" className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500">
							Semester scope
						</label>
						<select
							id="dashboard-term"
							value={selectedTermId}
							onChange={(e) => {
								setSelectedTermId(e.target.value);
								storeTermScope(e.target.value);
							}}
							className="h-12 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs font-black uppercase tracking-widest text-gray-700 dark:text-gray-200 px-5 focus:ring-2 focus:ring-primary-900/10 cursor-pointer"
						>
							<option value="">
								{activeTerm ? `Current term — ${formatTermLabel(activeTerm)}` : 'Current term (none active)'}
							</option>
							{termsList.filter((t) => !t.isActive).map((t) => (
								<option key={t.id} value={t.id}>{formatTermLabel(t)}</option>
							))}
							<option value="ALL">All semesters (lifetime)</option>
						</select>
					</div>
				</div>

				{/* Stats Grid */}
				<div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
					{stats.map((stat) => (
						<Card 
							key={stat.title} 
							className="relative overflow-hidden border-none shadow-sm hover:shadow-md transition-all duration-300 group bg-white dark:bg-gray-900 cursor-pointer"
							onClick={() => navigate(stat.target)}
						>
							<div className={`absolute top-0 right-0 -mr-4 -mt-4 w-32 h-32 rounded-full ${stat.bg} dark:bg-primary-900/10 opacity-50 group-hover:scale-110 transition-transform duration-500`} />
							<div className="relative z-10 p-4">
								<div className="flex items-center gap-4 mb-4 text-left">
									<div className={`p-3 rounded-lg ${stat.bg} dark:bg-primary-900/20`}>
										<stat.icon className={`h-6 w-6 ${stat.color} dark:text-primary-400`} />
									</div>
									<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest leading-none">
										{stat.title}
									</p>
								</div>
								<div className="flex items-baseline gap-2 text-left">
									<p className="text-4xl font-black text-gray-900 dark:text-gray-100 tracking-tight">{stat.value}</p>
								</div>
								<p className="mt-3 text-[10px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-tighter text-left">
									{stat.trend}
								</p>
							</div>
						</Card>
					))}
				</div>

				<div className="grid grid-cols-1 gap-10 xl:grid-cols-3">
					{/* Operations Card */}
					<div className="xl:col-span-2 space-y-10">
						<Card className="border-none shadow-sm overflow-hidden p-6 bg-white dark:bg-gray-900">
							<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 mb-10 text-left">
								<div>
									<h2 className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Admin Operations</h2>
									<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1.5">Real-time campus status</p>
								</div>
								<span className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">
									{scopeLabel}
								</span>
							</div>

							<div className="grid grid-cols-1 gap-8 sm:grid-cols-3 text-left">
								<div className="p-8 rounded-lg bg-gray-50/50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-700 group hover:border-green-100 dark:hover:border-green-900/30 hover:bg-green-50/30 dark:hover:bg-green-900/10 transition-all duration-300 cursor-pointer" onClick={() => navigate("/admin/students")}>
									<div className="flex items-center justify-between mb-6">
										<CheckCircle2 className="h-8 w-8 text-green-600 dark:text-green-500" />
										<span className="text-[10px] font-black text-green-600 dark:text-green-500 uppercase tracking-widest bg-green-50 dark:bg-green-900/20 px-3 py-1 rounded-full">Good</span>
									</div>
									<p className="text-4xl font-black text-gray-900 dark:text-gray-100 tracking-tight">{liveReport ? `${completionPct}%` : statPlaceholder}</p>
									<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-2">Requirements completion</p>
									<div className="mt-6 h-2 w-full bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
										<div className="h-full bg-green-500 rounded-full" style={{ width: `${completionPct}%` }} />
									</div>
								</div>

								<div className="p-8 rounded-lg bg-gray-50/50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-700 group hover:border-amber-100 dark:hover:border-amber-900/30 hover:bg-amber-50/30 dark:hover:bg-amber-900/10 transition-all duration-300 cursor-pointer" onClick={() => navigate("/admin/students")}>
									<div className="flex items-center justify-between mb-6">
										<Clock3 className="h-8 w-8 text-amber-600 dark:text-amber-500" />
										<span className="text-[10px] font-black text-amber-600 dark:text-amber-500 uppercase tracking-widest bg-amber-50 dark:bg-amber-900/20 px-3 py-1 rounded-full">In progress</span>
									</div>
									<p className="text-4xl font-black text-gray-900 dark:text-gray-100 tracking-tight">{liveReport ? String(liveReport.inProgressCount) : statPlaceholder}</p>
									<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-2">Partially cleared students</p>
									<div className="mt-6 h-2 w-full bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
										<div className="h-full bg-amber-400 rounded-full" style={{ width: `${inProgressPct}%` }} />
									</div>
								</div>

								<div className="p-8 rounded-lg bg-gray-50/50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-700 group hover:border-red-100 dark:hover:border-red-900/30 hover:bg-red-50/30 dark:hover:bg-red-900/10 transition-all duration-300">
									<div className="flex items-center justify-between mb-6">
										<AlertTriangle className="h-8 w-8 text-red-600 dark:text-red-500" />
										<span className="text-[10px] font-black text-red-600 dark:text-red-500 uppercase tracking-widest bg-red-50 dark:bg-red-900/20 px-3 py-1 rounded-full">Not cleared</span>
									</div>
									<p className="text-4xl font-black text-gray-900 dark:text-gray-100 tracking-tight">{liveReport ? String(liveReport.needsAttentionCount) : statPlaceholder}</p>
									<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-2">Needs attention</p>
									<button 
										className="mt-6 text-[10px] font-black text-red-600 dark:text-red-400 uppercase tracking-widest hover:underline text-left"
										onClick={() => navigate("/admin/students")}
									>
										View details &rarr;
									</button>
								</div>
							</div>
						</Card>

						{/* Distribution Grid */}
						<div className="grid grid-cols-1 md:grid-cols-2 gap-8">
							<Card className="border-none shadow-sm p-8 bg-white dark:bg-gray-900 text-left hover:shadow-md transition-all">
								<div className="mb-10">
									<h2 className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Enrollment Distribution</h2>
									<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1.5">Enrollment by degree program</p>
								</div>
								{hasDistribution ? (
									<PieChart data={studentDistribution} size={200} />
								) : (
									<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest text-center py-10">
										{reportLoading ? "Loading…" : `No distribution data for ${scopeLabel}.`}
									</p>
								)}
							</Card>

							<Card className="border-none shadow-sm p-8 bg-white dark:bg-gray-900 text-left hover:shadow-md transition-all">
								<div className="mb-10">
									<h2 className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Requirements Status</h2>
									<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1.5">Overall completion progress</p>
								</div>
								{hasCompletion ? (
									<PieChart data={completionStatus} size={200} />
								) : (
									<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest text-center py-10">
										{reportLoading ? "Loading…" : `No completion data for ${scopeLabel}.`}
									</p>
								)}
							</Card>
						</div>

						{/* Quick Actions */}
						<div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
							<button 
								className="flex items-center justify-between p-10 rounded-lg bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-sm hover:border-blue-200 dark:hover:border-blue-800 hover:shadow-md transition-all duration-300 group text-left w-full"
								onClick={() => navigate("/admin/calendar")}
							>
								<div className="flex items-center gap-6">
									<div className="p-5 rounded-lg bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 group-hover:scale-110 transition-transform">
										<CalendarDays size={32} />
									</div>
									<div>
										<p className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Campus Calendar</p>
										<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">Event schedules</p>
									</div>
								</div>
								<div className="p-3 rounded-lg bg-gray-50 dark:bg-gray-800 group-hover:bg-blue-600 dark:group-hover:bg-blue-400 group-hover:text-white dark:group-hover:text-black transition-colors">
									<ChevronRight size={20} />
								</div>
							</button>

							<button 
								className="flex items-center justify-between p-10 rounded-lg bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-sm hover:border-amber-200 dark:hover:border-amber-800 hover:shadow-md transition-all duration-300 group text-left w-full"
								onClick={() => {
									setShowRulebookModal(true);
									loadGuidelines();
								}}
							>
								<div className="flex items-center gap-6">
									<div className="p-5 rounded-lg bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 group-hover:scale-110 transition-transform">
										<FileText size={32} />
									</div>
									<div>
										<p className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Rulebook</p>
										<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">Student guidelines</p>
									</div>
								</div>
								<div className="p-3 rounded-lg bg-gray-50 dark:bg-gray-800 group-hover:bg-amber-600 dark:group-hover:bg-amber-400 group-hover:text-white dark:group-hover:text-black transition-colors">
									<ChevronRight size={20} />
								</div>
							</button>
						</div>
					</div>

					<div className="space-y-10 self-start">
						{/* Semester ID validation queue */}
						<Card className="border-none shadow-sm p-8 bg-white dark:bg-gray-900">
							<div className="flex items-start justify-between gap-4 mb-8 text-left">
								<div>
									<p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em]">Semester ID Validation</p>
									<h2 className="text-2xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight mt-1">Pending queue</h2>
								</div>
								<span className="inline-flex items-center gap-2 rounded-full bg-amber-50 dark:bg-amber-900/20 px-4 py-2 text-sm font-black text-amber-700 dark:text-amber-300">
									<IdCard size={16} />
									{pendingIdQueue?.count ?? 0}
								</span>
							</div>

							{pendingIdQueue && pendingIdQueue.students.length > 0 ? (
								<div className="space-y-3 text-left">
									{pendingIdQueue.students.slice(0, 5).map((student) => (
										<button
											key={student.enrollmentId}
											type="button"
											onClick={() => navigate(`/admin/students/${student.studentId}`)}
											className="flex w-full items-center justify-between gap-3 rounded-lg border border-gray-100 dark:border-gray-800 px-4 py-3 text-left hover:border-amber-200 dark:hover:border-amber-900/50 hover:bg-amber-50/40 dark:hover:bg-amber-900/10 transition-colors"
										>
											<div className="min-w-0">
												<p className="truncate text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">{student.name || student.schoolId}</p>
												<p className="mt-0.5 truncate text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
													{student.schoolId} · {student.course} · {student.yearLevel}
												</p>
											</div>
											<ChevronRight size={16} className="shrink-0 text-gray-300 dark:text-gray-600" />
										</button>
									))}
									<button
										type="button"
										onClick={() => navigate('/admin/students')}
										className="w-full pt-3 text-left text-[10px] font-black text-amber-700 dark:text-amber-400 uppercase tracking-widest hover:underline"
									>
										View all {pendingIdQueue.count} pending &rarr;
									</button>
								</div>
							) : (
								<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest text-left py-4">
									{pendingIdQueue ? 'No students are waiting for semester ID validation.' : 'Select a semester to load the queue.'}
								</p>
							)}
						</Card>

						{/* Activity Feed */}
						<Card className="border-none shadow-sm p-8 bg-white dark:bg-gray-900">
						<div className="flex items-center justify-between mb-10 text-left">
							<h2 className="text-2xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Recent</h2>
							<button 
								className="text-xs font-black text-primary-900 dark:text-primary-400 uppercase tracking-widest hover:underline"
								onClick={() => navigate("/admin/report")}
							>
								View all
							</button>
						</div>
						<div className="space-y-10 text-left">
							{activityLoading ? (
								<p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Loading activity…</p>
							) : activityFeed.length === 0 ? (
								<p className="text-xs font-bold text-gray-400 uppercase tracking-widest">No recent activity recorded.</p>
							) : activityFeed.map((raw, idx) => {
								const item = describeActivity(raw);
								return (
								<div 
									key={raw.id} 
									className="relative group cursor-pointer"
									onClick={() => setSelectedActivity(raw)}
								>
									{idx !== activityFeed.length - 1 && (
										<div className="absolute top-12 left-3 -ml-px h-full w-0.5 bg-gray-100 dark:bg-gray-800 group-hover:bg-primary-100 dark:group-hover:bg-primary-900/30 transition-colors" />
									)}
									<div className="flex gap-8">
										<div className="relative z-10 flex h-6 w-6 items-center justify-center rounded-full bg-primary-50 dark:bg-primary-900/20 ring-12 ring-white dark:ring-gray-900 group-hover:scale-110 transition-transform mt-1.5">
											<div className="h-2 w-2 rounded-full bg-primary-900 dark:bg-primary-400" />
										</div>
										<div className="flex-1">
											<p className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">{item.title}</p>
											<p className="text-sm text-gray-500 dark:text-gray-400 mt-2 leading-relaxed">{item.detail}</p>
											<p className="mt-4 text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest flex items-center gap-2">
												<Clock3 size={14} />
												{item.time}
											</p>
										</div>
									</div>
								</div>
							);
						})}
						</div>
					</Card>
						</div>
				</div>
			</div>


			{/* Export Audit Modal - Uses Shared CustomModal */}
			<CustomModal 
				show={showExportModal} 
				onClose={() => setShowExportModal(false)} 
				title="Export History"
				subtitle="System Logs"
				icon={Download}
				iconColor="text-green-600"
			>
				<div className="text-center space-y-8">
					<p className="text-sm text-gray-500 dark:text-gray-400">
						Select the format for the system report encompassing all requirements states.
					</p>
					<div className="grid grid-cols-2 gap-4">
						<button 
							className="p-6 rounded-lg border border-gray-100 dark:border-gray-800 hover:border-primary-900 dark:hover:border-primary-400 transition-all group bg-white dark:bg-gray-800"
							onClick={() => { setShowExportModal(false); alert("PDF Report generation started. Your download will begin shortly."); }}
						>
							<FileText className="h-8 w-8 mx-auto mb-3 text-gray-400 group-hover:text-primary-900 dark:group-hover:text-primary-400" />
							<p className="text-[10px] font-black uppercase tracking-widest text-gray-600 dark:text-gray-300">PDF Report</p>
						</button>
						<button 
							className="p-6 rounded-lg border border-gray-100 dark:border-gray-800 hover:border-green-600 dark:hover:border-green-400 transition-all group bg-white dark:bg-gray-800"
							onClick={handleSasExport}
							disabled={isExporting}
						>
							<Download className="h-8 w-8 mx-auto mb-3 text-gray-400 group-hover:text-green-600 dark:group-hover:text-green-400" />
							<p className="text-[10px] font-black uppercase tracking-widest text-gray-600 dark:text-gray-300">
								{isExporting ? "Exporting…" : "Excel Report"}
							</p>
						</button>
					</div>
					{exportError && (
						<p className="text-xs font-bold text-red-600 dark:text-red-400 uppercase tracking-widest mt-4">
							{exportError}
						</p>
					)}
				</div>
			</CustomModal>

			{/* Activity Detail Modal - Uses Shared CustomModal */}
			{selectedActivity && (
				<CustomModal 
					show={!!selectedActivity} 
					onClose={() => setSelectedActivity(null)} 
					title="Activity Log"
					subtitle="System Event"
					icon={Clock3}
				>
					<div className="space-y-6 text-left">
						<div className="p-6 rounded-lg bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700">
							<p className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">{describeActivity(selectedActivity).title}</p>
							<p className="text-sm text-gray-500 dark:text-gray-400 mt-2 leading-relaxed">{describeActivity(selectedActivity).detail}</p>
						</div>
						<div className="flex justify-between items-center px-2">
							<p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{describeActivity(selectedActivity).time}</p>
						</div>
						<Button 
							color="dark" 
							className="w-full bg-primary-900 hover:bg-black dark:bg-primary-900 dark:hover:bg-black rounded-lg" 
							onClick={() => { navigate(describeActivity(selectedActivity).target); setSelectedActivity(null); }}
						>
							Go to Source &rarr;
						</Button>
					</div>
				</CustomModal>
			)}

			{/* Student handbook & guidelines modal */}
			<CustomModal 
				show={showRulebookModal} 
				onClose={() => {
					setShowRulebookModal(false);
					setShowUploadForm(false);
					setUploadError(null);
				}} 
				title="Student Handbook"
				subtitle="Manuals & Guidelines"
				icon={FileText}
			>
				<div className="space-y-6 text-left">
					{/* Action bar */}
					<div className="flex items-center justify-between pb-4 border-b border-gray-100 dark:border-gray-800">
						<div>
							<p className="text-xs font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
								{guidelines.length} {guidelines.length === 1 ? "Document" : "Documents"} Available
							</p>
							<p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">
								Uploaded handbooks are downloadable by all students
							</p>
						</div>
						<Button
							size="xs"
							color="light"
							className="rounded-lg uppercase text-[10px] font-black tracking-widest border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800"
							onClick={() => {
								setShowUploadForm(!showUploadForm);
								setUploadError(null);
							}}
						>
							{showUploadForm ? "Cancel" : (
								<span className="flex items-center gap-1.5">
									<Plus size={14} /> Upload Handbook
								</span>
							)}
						</Button>
					</div>

					{/* Upload form */}
					{showUploadForm && (
						<form onSubmit={handleUploadGuideline} className="p-5 rounded-lg bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 space-y-4">
							<div className="flex items-center gap-2 text-amber-800 dark:text-amber-400 text-xs font-black uppercase tracking-wider">
								<UploadCloud size={16} />
								Upload Student Handbook / Guideline
							</div>

							{uploadError && (
								<div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-xs font-bold">
									{uploadError}
								</div>
							)}

							<div className="grid grid-cols-1 md:grid-cols-2 gap-3">
								<div>
									<label className="block text-[10px] font-black uppercase tracking-widest text-gray-500 dark:text-gray-400 mb-1">
										Handbook Title *
									</label>
									<input
										type="text"
										required
										placeholder="e.g. Student Code of Conduct 2025-2026"
										value={uploadTitle}
										onChange={(e) => setUploadTitle(e.target.value)}
										className="w-full text-xs font-medium rounded-lg border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:ring-primary-900 focus:border-primary-900"
									/>
								</div>
								<div>
									<label className="block text-[10px] font-black uppercase tracking-widest text-gray-500 dark:text-gray-400 mb-1">
										Category
									</label>
									<select
										value={uploadCategory}
										onChange={(e) => setUploadCategory(e.target.value)}
										className="w-full text-xs font-medium rounded-lg border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:ring-primary-900 focus:border-primary-900"
									>
										<option value="Handbook">Handbook</option>
										<option value="Academic Integrity">Academic Integrity</option>
										<option value="Code of Conduct">Code of Conduct</option>
										<option value="Clearance Procedures">Clearance Procedures</option>
										<option value="Student Organization">Student Organization</option>
										<option value="Org Template">Org Template</option>
										<option value="General Guidelines">General Guidelines</option>
									</select>
								</div>
							</div>

							<div>
								<label className="block text-[10px] font-black uppercase tracking-widest text-gray-500 dark:text-gray-400 mb-1">
									Description (Optional)
								</label>
								<input
									type="text"
									placeholder="Brief summary or policy notes for students"
									value={uploadDescription}
									onChange={(e) => setUploadDescription(e.target.value)}
									className="w-full text-xs font-medium rounded-lg border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:ring-primary-900 focus:border-primary-900"
								/>
							</div>

							<div>
								<label className="block text-[10px] font-black uppercase tracking-widest text-gray-500 dark:text-gray-400 mb-1">
									Select File (PDF, DOCX, XLSX) *
								</label>
								<input
									type="file"
									required
									accept=".pdf,.doc,.docx,.xls,.xlsx"
									onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
									className="w-full text-xs text-gray-600 dark:text-gray-400 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-[10px] file:font-black file:uppercase file:tracking-widest file:bg-primary-900 file:text-white hover:file:bg-black"
								/>
							</div>

							<div className="flex justify-end gap-2 pt-2">
								<Button
									type="button"
									size="xs"
									color="light"
									className="rounded-lg uppercase text-[10px] font-black tracking-widest"
									onClick={() => setShowUploadForm(false)}
								>
									Cancel
								</Button>
								<Button
									type="submit"
									size="xs"
									color="dark"
									disabled={isUploading}
									className="rounded-lg uppercase text-[10px] font-black tracking-widest bg-primary-900 hover:bg-black dark:bg-primary-900 dark:hover:bg-black"
								>
									{isUploading ? (
										<span className="flex items-center gap-1.5">
											<Loader2 size={12} className="animate-spin" /> Uploading...
										</span>
									) : (
										"Publish Handbook"
									)}
								</Button>
							</div>
						</form>
					)}

					{/* Documents list */}
					<div className="space-y-3">
						{guidelinesLoading ? (
							<div className="py-12 text-center text-xs font-bold text-gray-400 uppercase tracking-widest">
								Loading guidelines...
							</div>
						) : guidelines.length === 0 ? (
							<div className="py-10 text-center rounded-lg border-2 border-dashed border-gray-200 dark:border-gray-700 p-8 space-y-2">
								<FileText size={32} className="mx-auto text-gray-300 dark:text-gray-600" />
								<p className="text-sm font-black text-gray-700 dark:text-gray-300 uppercase tracking-tight">No Handbooks Uploaded</p>
								<p className="text-xs font-medium text-gray-400 max-w-sm mx-auto">
									Upload official student guidelines, handbooks, or clearance manuals so students can download them from their dashboard.
								</p>
							</div>
						) : (
							<div className="grid grid-cols-1 gap-3 max-h-[360px] overflow-y-auto pr-1">
								{guidelines.map((doc) => (
									<div
										key={doc.id}
										className="p-5 rounded-lg bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 hover:border-primary-900 transition-all flex items-center justify-between group gap-4"
									>
										<div className="flex items-center gap-4 min-w-0">
											<div className="p-3 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-400 group-hover:text-primary-900 dark:group-hover:text-primary-400 transition-colors shrink-0">
												<FileText size={20} />
											</div>
											<div className="min-w-0">
												<div className="flex items-center gap-2 flex-wrap">
													<p className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight truncate">
														{doc.title}
													</p>
													{doc.category && (
														<span className="inline-flex px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200/50 dark:border-amber-900/30">
															{doc.category}
														</span>
													)}
												</div>
												<p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-1">
													{doc.fileName} • {formatBytes(doc.fileSize)} • By {doc.uploadedBy}
												</p>
												{doc.description && (
													<p className="text-xs font-medium text-gray-500 dark:text-gray-400 mt-1 line-clamp-1">
														{doc.description}
													</p>
												)}
											</div>
										</div>

										<div className="flex items-center gap-2 shrink-0">
											<button
												type="button"
												title="Download handbook"
												disabled={downloadingId === doc.id}
												onClick={() => handleDownloadGuideline(doc.id, doc.fileName)}
												className="p-2.5 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-500 dark:text-gray-300 hover:bg-primary-900 hover:text-white dark:hover:bg-primary-600 transition-colors"
											>
												{downloadingId === doc.id ? (
													<Loader2 size={16} className="animate-spin" />
												) : (
													<Download size={16} />
												)}
											</button>
											<button
												type="button"
												title="Delete handbook"
												disabled={deletingId === doc.id}
												onClick={() => handleDeleteGuideline(doc.id)}
												className="p-2.5 rounded-lg bg-gray-50 dark:bg-gray-700 text-red-500 dark:text-red-400 hover:bg-red-600 hover:text-white transition-colors"
											>
												{deletingId === doc.id ? (
													<Loader2 size={16} className="animate-spin" />
												) : (
													<Trash2 size={16} />
												)}
											</button>
										</div>
									</div>
								))}
							</div>
						)}
					</div>

					<Button 
						color="dark" 
						className="w-full bg-primary-900 hover:bg-black dark:bg-primary-900 dark:hover:bg-black rounded-lg uppercase text-[10px] font-black tracking-widest h-12"
						onClick={() => {
							setShowRulebookModal(false);
							setShowUploadForm(false);
						}}
					>
						Close Rulebook
					</Button>
				</div>
			</CustomModal>
		</div>
	);
};

export default AdminOverview;
