import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "flowbite-react";
import { Search, Users, UserPlus, Filter, Edit, CheckCircle2, AlertTriangle, Download, ShieldAlert, Trash2 } from "lucide-react";
import { Button } from "flowbite-react";
import { api, type OrgMemberListItem, type OrgMemberRole, type OrgMemberStatus, type StudentListItem, type ViolationRecord } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import AddOrgMemberModal from "../../components/org/AddOrgMemberModal";
import BulkRequirementChecklistModal from "../../components/org/BulkRequirementChecklistModal";
import RequirementBreakdownModal from "../../components/shared/RequirementBreakdownModal";
import CustomModal from "../../components/shared/CustomModal";
import TablePagination, { usePagination } from "../../components/shared/TablePagination";
import { readStoredOrgTermScope, storeOrgTermScope } from "../../utils/termScope";

const ROLE_OPTIONS: OrgMemberRole[] = ["MEMBER", "OFFICER", "PRESIDENT"];

const ROLE_BADGE: Record<string, string> = {
	PRESIDENT: "bg-primary-900/10 text-primary-900 dark:text-primary-400 ring-primary-900/20",
	OFFICER: "bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-400 ring-amber-600/20",
	MEMBER: "bg-gray-50 text-gray-600 dark:bg-gray-800 dark:text-gray-400 ring-gray-300 dark:ring-gray-700",
};

// The member endpoint caps pageSize at 100, so walk pages until the roster is complete.
async function loadAllMembers(orgId: string): Promise<OrgMemberListItem[]> {
	const all: OrgMemberListItem[] = [];
	for (let page = 1; page <= 50; page += 1) {
		const res = await api.organizations.getMembers(orgId, { page, pageSize: 100 });
		all.push(...res.items);
		if (res.items.length === 0 || all.length >= res.total) break;
	}
	return all;
}

const STAGES = ["Complete", "Missing Requirements", "For Review"] as const;

const complianceClass: Record<string, string> = {
	"Complete": "bg-green-50 text-green-700 ring-green-600/20 dark:bg-green-900/20 dark:text-green-400 dark:ring-green-500/20",
	"Missing Requirements": "bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-900/20 dark:text-red-400 dark:ring-red-500/20",
	"For Review": "bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-900/20 dark:text-amber-400 dark:ring-amber-500/20",
};

interface OrgMemberRow {
	student: StudentListItem;
	membership: OrgMemberListItem;
	// This org's own clearance row for the student (from the live checklist).
	orgStatus: "CLEARED" | "PENDING" | "N/A";
	// Whether this org has any active (non-resolved/dismissed) violations on file
	hasActiveViolations: boolean;
}

const Students: React.FC = () => {
	const navigate = useNavigate();
	const toast = useToast();
	const { user: currentUser } = useAuth();
	const [searchTerm, setSearchTerm] = useState("");
	const [selectedStage, setSelectedStage] = useState<string>("All");
	const [selectedValidationFilter, setSelectedValidationFilter] = useState<string>("All");
	const [activeTab, setActiveTab] = useState<"members" | "violations">("members");
	const [orgViolations, setOrgViolations] = useState<ViolationRecord[]>([]);
	const [vioSearch, setVioSearch] = useState("");
	const [vioSeverity, setVioSeverity] = useState("All");
	const [vioStatus, setVioStatus] = useState("All");
	const [editingViolation, setEditingViolation] = useState<ViolationRecord | null>(null);
	const [vioEditStatus, setVioEditStatus] = useState<ViolationRecord["status"]>("ACTIVE_RECORD");
	const [vioEditSanction, setVioEditSanction] = useState("");
	const [vioEditNotes, setVioEditNotes] = useState("");
	const [savingViolation, setSavingViolation] = useState(false);
	const [showAddModal, setShowAddModal] = useState(false);
	const [showBulkModal, setShowBulkModal] = useState(false);
	const [breakdownStudent, setBreakdownStudent] = useState<StudentListItem | null>(null);
	const [members, setMembers] = useState<OrgMemberRow[]>([]);
	const [loadError, setLoadError] = useState<string | null>(null);
	const [exporting, setExporting] = useState(false);
	const [exportError, setExportError] = useState<string | null>(null);
	const [loading, setLoading] = useState(true);
	const [refreshKey, setRefreshKey] = useState(0);
	const [removeTarget, setRemoveTarget] = useState<OrgMemberListItem | null>(null);
	const [removing, setRemoving] = useState(false);
	const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);
	const [termsList, setTermsList] = useState<Array<{ id: string; academicYear: string; term: string; isActive: boolean }>>([]);
	const [selectedTermId, setSelectedTermId] = useState<string>("");

	const orgCode = currentUser?.profile.orgCode || "";

	useEffect(() => {
		api.terms.getAll()
			.then((terms) => {
				setTermsList(terms);
				// Follow the semester the org last picked elsewhere (dashboard/reports).
				const remembered = readStoredOrgTermScope();
				const rememberedTerm = remembered ? terms.find((t) => t.id === remembered) : undefined;
				const active = terms.find((t) => t.isActive);
				const target = rememberedTerm ?? active;
				if (target) setSelectedTermId(target.id);
			})
			.catch(() => { /* non-critical */ });
	}, []);

	useEffect(() => {
		let cancelled = false;
		const load = async () => {
			setLoading(true);
			setLoadError(null);
			try {
				const termParam = selectedTermId ? { termId: selectedTermId } : undefined;
				const [roster, checklist, violations, memberships] = await Promise.all([
					api.students.getAll(termParam),
					orgCode ? api.organizations.getClearanceChecklist(orgCode, termParam) : Promise.resolve(null),
					api.violations.getByStudent().catch(() => [] as import("../../services/api").ViolationRecord[]),
					orgCode ? loadAllMembers(orgCode) : Promise.resolve([] as OrgMemberListItem[]),
				]);
				if (cancelled) return;
				const checklistMap: Record<string, string> = {};
				if (checklist) {
					checklist.checklist.forEach((c) => {
						checklistMap[c.studentId] = c.status;
					});
				}
				setOrgViolations(violations);
				// Build a set of studentIds that have at least one active violation from this org
				const ACTIVE_VIOLATION_STATUSES = new Set(["UNDER_INVESTIGATION", "ACTIVE_RECORD"]);
				const activeViolationStudents = new Set<string>(
					violations
						.filter((v) => ACTIVE_VIOLATION_STATUSES.has(v.status))
						.map((v) => v.student?.id ?? "")
						.filter(Boolean)
				);
				// The roster is the membership list, not the course roster: an org owns
				// exactly the students it added. Enrich with the course-scoped student
				// row when available; fall back to the membership's own identity.
				const rosterById = new Map(roster.map((s) => [s.id, s]));
				const rows: OrgMemberRow[] = memberships.map((membership) => {
					const rosterStudent = rosterById.get(membership.userId);
					const student: StudentListItem = rosterStudent
						? {
							...rosterStudent,
							name: membership.name || rosterStudent.name,
							studentId: membership.studentId || rosterStudent.studentId,
							course: membership.course ?? rosterStudent.course,
							year: membership.year ?? rosterStudent.year,
							section: membership.section ?? rosterStudent.section,
						}
						: {
							id: membership.userId,
							loginId: "",
							studentId: membership.studentId,
							name: membership.name,
							course: membership.course ?? "N/A",
							department: "",
							year: membership.year ?? "",
							section: membership.section ?? "",
							campus: "",
							status: "ACTIVE",
							progress: 0,
							overallStatus: "IN_PROGRESS",
							totalRequirements: 0,
							clearedRequirements: 0,
							updatedAt: "",
						};
					return {
						student,
						membership,
						orgStatus: (checklistMap[membership.userId] as "CLEARED" | "PENDING") || "N/A",
						hasActiveViolations: activeViolationStudents.has(membership.userId),
					};
				});
				setMembers(rows);
			} catch (err) {
				console.warn("Failed to load organization members:", err);
				if (!cancelled) setLoadError("Could not load members. Check your connection and try again.");
			} finally {
				if (!cancelled) setLoading(false);
			}
		};
		load();
		return () => {
			cancelled = true;
		};
	}, [orgCode, refreshKey, selectedTermId]);

	const stageFor = (row: OrgMemberRow): string => {
		if (row.orgStatus === "CLEARED") return "Complete";
		if (row.orgStatus === "PENDING") return "For Review";
		return "Missing Requirements";
	};

	const students = useMemo(() => {
		const normalizedSearch = searchTerm.toLowerCase();
		return members.filter((row) => {
			const s = row.student;
			const fullName = s.name.toLowerCase();
			const matchesSearch =
				fullName.includes(normalizedSearch) ||
				s.studentId.toLowerCase().includes(normalizedSearch);
			const matchesStage = selectedStage === "All" || stageFor(row) === selectedStage;
			const hasValidationIssue =
				row.hasActiveViolations ||
				s.enrollmentStatus === "PENDING_ID_VALIDATION" ||
				s.enrollmentStatus === "NOT_ENROLLED" ||
				(s.requirements ?? []).some((r) => r.status === "FLAGGED" || r.status === "DEFICIENT" || r.status === "SUBMITTED");
			const matchesValidation =
				selectedValidationFilter === "All" ||
				(selectedValidationFilter === "Active Violations" && row.hasActiveViolations) ||
				(selectedValidationFilter === "Validation Issues" && hasValidationIssue);
			return matchesSearch && matchesStage && matchesValidation;
		});
	}, [members, searchTerm, selectedStage, selectedValidationFilter]);

	const filteredViolations = useMemo(() => {
		const q = vioSearch.trim().toLowerCase();
		return orgViolations.filter((v) => {
			const matchesQuery =
				!q ||
				v.offenseTitle.toLowerCase().includes(q) ||
				v.caseNumber.toLowerCase().includes(q) ||
				(v.student?.name ?? "").toLowerCase().includes(q) ||
				(v.student?.schoolId ?? "").toLowerCase().includes(q);
			const matchesSeverity = vioSeverity === "All" || v.severity === vioSeverity;
			const matchesStatus = vioStatus === "All" || v.status === vioStatus;
			return matchesQuery && matchesSeverity && matchesStatus;
		});
	}, [orgViolations, vioSearch, vioSeverity, vioStatus]);

	const openViolationEdit = (v: ViolationRecord) => {
		setEditingViolation(v);
		setVioEditStatus(v.status);
		setVioEditSanction(v.sanctionDetails ?? "");
		setVioEditNotes(v.resolutionNotes ?? "");
	};

	const handleUpdateViolation = async (e: React.FormEvent) => {
		e.preventDefault();
		if (!editingViolation || savingViolation) return;
		setSavingViolation(true);
		try {
			await api.violations.update(editingViolation.id, {
				status: vioEditStatus,
				sanctionDetails: vioEditSanction.trim() || undefined,
				resolutionNotes: vioEditNotes.trim() || undefined,
			});
			toast.success("Violation Updated", `${editingViolation.caseNumber} has been updated.`);
			setEditingViolation(null);
			setRefreshKey((k) => k + 1);
		} catch (err) {
			toast.error("Update Failed", err instanceof Error ? err.message : "Could not update violation.");
		} finally {
			setSavingViolation(false);
		}
	};

	const { page, setPage, totalPages, totalItems, pageSize, paginatedItems: paginatedStudents } = usePagination(students);

	const handleAddMember = () => {
		setRefreshKey((k) => k + 1);
	};

	const handleRoleChange = async (membership: OrgMemberListItem, role: OrgMemberRole) => {
		if (role === membership.role || updatingUserId) return;
		setUpdatingUserId(membership.userId);
		try {
			await api.organizations.updateMember(orgCode, membership.userId, { role });
			setMembers((prev) =>
				prev.map((row) =>
					row.membership.userId === membership.userId
						? { ...row, membership: { ...row.membership, role } }
						: row
				)
			);
			toast.success("Role Updated", `${membership.name} is now ${role}.`);
		} catch (err) {
			console.warn("Role update failed:", err);
			toast.error("Update Failed", err instanceof Error ? err.message : "Could not update the member role.");
		} finally {
			setUpdatingUserId(null);
		}
	};

	const handleStatusToggle = async (membership: OrgMemberListItem) => {
		if (updatingUserId) return;
		const status: OrgMemberStatus = membership.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
		setUpdatingUserId(membership.userId);
		try {
			await api.organizations.updateMember(orgCode, membership.userId, { status });
			toast.success(
				status === "ACTIVE" ? "Member Reactivated" : "Member Deactivated",
				`${membership.name} is now ${status.toLowerCase()}.`
			);
			setRefreshKey((k) => k + 1);
		} catch (err) {
			console.warn("Status update failed:", err);
			toast.error("Update Failed", err instanceof Error ? err.message : "Could not update the member status.");
		} finally {
			setUpdatingUserId(null);
		}
	};

	const handleRemoveMember = async () => {
		if (!removeTarget || removing) return;
		setRemoving(true);
		try {
			await api.organizations.deleteMember(orgCode, removeTarget.userId);
			toast.success("Member Removed", `${removeTarget.name} was removed from the organization.`);
			setRemoveTarget(null);
			setRefreshKey((k) => k + 1);
		} catch (err) {
			console.warn("Member removal failed:", err);
			toast.error("Remove Failed", err instanceof Error ? err.message : "Could not remove the member.");
		} finally {
			setRemoving(false);
		}
	};

	const handleExportExcel = async () => {
		if (!orgCode || exporting) return;
		setExporting(true);
		setExportError(null);
		try {
			await api.organizations.exportClearanceChecklist(orgCode, selectedTermId ? { termId: selectedTermId } : undefined);
		} catch (err) {
			console.warn("Checklist export failed:", err);
			setExportError("Could not download the checklist. Try again.");
		} finally {
			setExporting(false);
		}
	};

	return (
		<div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
			{/* Action Header */}
			<Card className="border-none shadow-sm overflow-hidden relative p-8 bg-white dark:bg-gray-900">
				<div className="absolute top-0 right-0 p-12 opacity-[0.03] dark:opacity-[0.05] pointer-events-none text-gray-900 dark:text-white">
					<Users size={160} />
				</div>
				
				<div className="relative z-10 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
					<div className="space-y-2 text-left">
						<h2 className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Organization Members</h2>
						<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">List of all associated student accounts</p>
					</div>
					
					<div className="flex flex-col sm:flex-row gap-4 items-center flex-wrap">
						{termsList.length > 0 && (
							<select
								value={selectedTermId}
								onChange={(e) => {
									setSelectedTermId(e.target.value);
									storeOrgTermScope(e.target.value);
								}}
								className="h-12 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs font-black uppercase tracking-widest text-gray-700 dark:text-gray-200 px-5 focus:ring-2 focus:ring-primary-900/10 cursor-pointer"
							>
								{termsList.map((t) => (
									<option key={t.id} value={t.id}>
										{t.academicYear} {t.term.replace('_SEMESTER', '').replace('FIRST', '1st Sem').replace('SECOND', '2nd Sem').replace('SUMMER', 'Summer')}{t.isActive ? ' (Active)' : ''}
									</option>
								))}
							</select>
						)}
						<button
							type="button"
							onClick={() => setShowBulkModal(true)}
							className="relative w-full sm:w-auto inline-flex items-center justify-center gap-3 rounded-lg bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-800 px-8 py-4 text-xs font-black uppercase tracking-widest text-gray-600 dark:text-gray-400 transition hover:border-primary-900/20 hover:text-primary-900 dark:hover:text-primary-400 shadow-sm"
						>
							<CheckCircle2 className="h-5 w-5" />
							Master Checklist
						</button>
						<button
							type="button"
							onClick={handleExportExcel}
							disabled={exporting}
							className="relative w-full sm:w-auto inline-flex items-center justify-center gap-3 rounded-lg bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-800 px-8 py-4 text-xs font-black uppercase tracking-widest text-gray-600 dark:text-gray-400 transition hover:border-primary-900/20 hover:text-primary-900 dark:hover:text-primary-400 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
						>
							<Download className="h-5 w-5" />
							{exporting ? "Exporting..." : "Export Checklist"}
						</button>
						<div className="relative group">
							<div className="absolute -inset-0.5 bg-linear-to-r from-primary-600 to-primary-900 rounded-lg blur opacity-20 group-hover:opacity-40 transition duration-300"></div>
							<button
								type="button"
								onClick={() => setShowAddModal(true)}
								className="relative w-full sm:w-auto inline-flex items-center justify-center gap-3 rounded-lg bg-primary-900 dark:bg-primary-800 px-8 py-4 text-xs font-black uppercase tracking-widest text-white transition hover:bg-black dark:hover:bg-primary-700 shadow-xl shadow-primary-900/20"
							>
								<UserPlus className="h-5 w-5" />
								Add Member
							</button>
						</div>
					</div>
				</div>
				{exportError ? (
					<p className="text-xs font-bold text-red-600 dark:text-red-400">Could not download the checklist. Try again.</p>
				) : null}

				<div className="mt-12 pt-12 border-t border-gray-100 dark:border-gray-800 flex flex-col gap-8 xl:flex-row xl:items-center xl:justify-between">
					<div className="w-full xl:max-w-2xl text-left">
						<div className="relative">
							<div className="absolute inset-y-0 left-0 pl-6 flex items-center pointer-events-none">
								<Search className="h-5 w-5 text-gray-400 dark:text-gray-500" />
							</div>
							<input
								type="text"
								className="block w-full pl-14 pr-6 py-4 bg-gray-50 dark:bg-gray-800 border-none rounded-lg text-base font-medium text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:ring-2 focus:ring-primary-900/10 transition-all"
								placeholder="Search members by name or student ID..."
								value={searchTerm}
								onChange={(e) => setSearchTerm(e.target.value)}
							/>
						</div>
					</div>
					
					<div className="flex flex-wrap items-center gap-6">
						<div className="flex items-center gap-1.5 p-1 bg-gray-100 dark:bg-gray-800 rounded-lg">
							<button
								type="button"
								onClick={() => setActiveTab("members")}
								className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
									activeTab === "members"
										? "bg-white dark:bg-gray-900 text-primary-900 dark:text-primary-400 shadow-sm"
										: "text-gray-500 dark:text-gray-400"
								}`}
							>
								Members ({members.length})
							</button>
							<button
								type="button"
								onClick={() => setActiveTab("violations")}
								className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5 ${
									activeTab === "violations"
										? "bg-white dark:bg-gray-900 text-red-600 dark:text-red-400 shadow-sm"
										: "text-gray-500 dark:text-gray-400"
								}`}
							>
								<ShieldAlert size={13} />
								Violation Log ({orgViolations.length})
							</button>
						</div>

						{activeTab === "members" ? (
							<>
								<div className="flex items-center gap-2 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em]">
									<Filter className="h-4 w-4" />
									Filter
								</div>

								<select
									value={selectedStage}
									onChange={(e) => setSelectedStage(e.target.value)}
									className="h-12 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs font-black uppercase tracking-widest text-gray-700 dark:text-gray-200 px-5 focus:ring-2 focus:ring-primary-900/10 cursor-pointer"
								>
									<option value="All">All Statuses</option>
									{STAGES.map((stage) => (
										<option key={stage} value={stage}>{stage}</option>
									))}
								</select>

								<select
									aria-label="Validation and violation filter"
									value={selectedValidationFilter}
									onChange={(e) => setSelectedValidationFilter(e.target.value)}
									className="h-12 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs font-black uppercase tracking-widest text-gray-700 dark:text-gray-200 px-5 focus:ring-2 focus:ring-primary-900/10 cursor-pointer"
								>
									<option value="All">All Records</option>
									<option value="Validation Issues">Validation Issues</option>
									<option value="Active Violations">Active Violations</option>
								</select>
							</>
						) : null}
					</div>
				</div>
			</Card>

			{/* Table Card */}
			{activeTab === "violations" ? (
				<Card className="border-none shadow-sm overflow-hidden p-8 bg-white dark:bg-gray-900 space-y-6">
					<div className="flex flex-col md:flex-row gap-4 md:items-center justify-between">
						<div className="relative flex-1 max-w-xl">
							<div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
								<Search className="h-4 w-4 text-gray-400" />
							</div>
							<input
								type="text"
								value={vioSearch}
								onChange={(e) => setVioSearch(e.target.value)}
								placeholder="Search violations by student, ID, case #, or offense..."
								className="block w-full pl-11 pr-4 py-3 bg-gray-50 dark:bg-gray-800 border-none rounded-lg text-sm font-medium text-gray-900 dark:text-gray-100 placeholder-gray-400"
							/>
						</div>
						<div className="flex flex-wrap gap-3">
							<select
								value={vioSeverity}
								onChange={(e) => setVioSeverity(e.target.value)}
								className="h-11 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs font-black uppercase tracking-widest text-gray-700 dark:text-gray-200 px-4"
							>
								<option value="All">All Severities</option>
								<option value="MINOR">Minor</option>
								<option value="MODERATE">Moderate</option>
								<option value="MAJOR">Major</option>
								<option value="GRAVE">Grave</option>
							</select>
							<select
								value={vioStatus}
								onChange={(e) => setVioStatus(e.target.value)}
								className="h-11 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs font-black uppercase tracking-widest text-gray-700 dark:text-gray-200 px-4"
							>
								<option value="All">All Statuses</option>
								<option value="UNDER_INVESTIGATION">Under Investigation</option>
								<option value="ACTIVE_RECORD">Active Record</option>
								<option value="RESOLVED">Resolved</option>
								<option value="DISMISSED">Dismissed</option>
							</select>
						</div>
					</div>

					<div className="overflow-x-auto">
						<table className="min-w-full divide-y divide-gray-50 dark:divide-gray-800 text-left">
							<thead>
								<tr className="bg-gray-50/50 dark:bg-gray-800/50">
									<th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Case / Offense</th>
									<th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Student</th>
									<th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Severity</th>
									<th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Status</th>
									<th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 text-right">Action</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-gray-50 dark:divide-gray-800">
								{filteredViolations.length === 0 ? (
									<tr>
										<td colSpan={5} className="px-6 py-16 text-center text-xs font-bold uppercase tracking-widest text-gray-400">
											No violation records match your filter.
										</td>
									</tr>
								) : filteredViolations.map((v) => (
									<tr key={v.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/30">
										<td className="px-4 py-4">
											<p className="text-sm font-black text-gray-900 dark:text-white uppercase tracking-tight">{v.offenseTitle}</p>
											<p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">
												{v.caseNumber} • {new Date(v.incidentDate).toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" })}
											</p>
										</td>
										<td className="px-4 py-4">
											<p className="text-xs font-black text-gray-900 dark:text-gray-100 uppercase">{v.student?.name || "Student"}</p>
											<p className="text-[10px] font-mono text-gray-400">{v.student?.schoolId || ""}</p>
										</td>
										<td className="px-4 py-4">
											<span className="inline-flex px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400">
												{v.severity}
											</span>
										</td>
										<td className="px-4 py-4">
											<span className="inline-flex px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300">
												{v.status.replace(/_/g, " ")}
											</span>
										</td>
										<td className="px-4 py-4 text-right space-x-2 whitespace-nowrap">
											<button
												type="button"
												onClick={() => openViolationEdit(v)}
												className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary-900 hover:bg-black text-white text-[10px] font-black uppercase tracking-widest"
											>
												<Edit size={12} />
												Update
											</button>
											{v.student?.id ? (
												<button
													type="button"
													onClick={() => navigate(`/org/students/${v.student!.id}`)}
													className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 text-[10px] font-black uppercase tracking-widest"
												>
													Profile
												</button>
											) : null}
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				</Card>
			) : (
			<Card className="border-none shadow-sm overflow-hidden p-0 bg-white dark:bg-gray-900">
				<div className="overflow-x-auto">
					<table className="min-w-full divide-y divide-gray-50 dark:divide-gray-800 text-left">
						<thead>
							<tr className="bg-gray-50/50 dark:bg-gray-800/50">
								<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Student Identity</th>
								<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Course</th>
								<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Student ID</th>
								<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Membership</th>
								<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Requirements Status</th>
								<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Progress</th>
								<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500 text-right">Action</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-gray-50 dark:divide-gray-800 bg-white dark:bg-gray-900">
							{loading ? (
								<tr>
									<td colSpan={7} className="px-10 py-24 text-center">
										<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Loading Members...</p>
									</td>
								</tr>
							) : loadError ? (
								<tr>
									<td colSpan={7} className="px-10 py-12">
										<div className="flex items-center gap-3 justify-center text-red-600 dark:text-red-400">
											<AlertTriangle size={20} />
											<p className="text-sm font-bold">{loadError}</p>
										</div>
									</td>
								</tr>
							) : students.length === 0 ? (
								<tr>
									<td colSpan={7} className="px-10 py-24 text-center">
										<div className="flex flex-col items-center gap-4">
											<div className="p-6 rounded-full bg-gray-50 dark:bg-gray-800 text-gray-300 dark:text-gray-600">
												<Search size={40} />
											</div>
											<p className="text-base font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">No results found</p>
											<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Adjust your filters and try again</p>
										</div>
									</td>
								</tr>
							) : paginatedStudents.map((row) => {
								const { student, membership, orgStatus, hasActiveViolations } = row;
								const stage = stageFor(row);
								return (
								<tr 
									key={student.id} 
									onClick={() => navigate(`/org/students/${student.id}`)}
									className="group hover:bg-primary-50/30 dark:hover:bg-primary-900/5 transition-colors cursor-pointer"
								>
									<td className="whitespace-nowrap px-4 py-3">
										<div className="flex items-center gap-3">
											<div className="relative">
												<div className="h-12 w-12 rounded-lg bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-500 dark:text-gray-400 font-black text-sm group-hover:bg-primary-900 dark:group-hover:bg-primary-400 group-hover:text-white dark:group-hover:text-black transition-all duration-300 shadow-sm">
													{student.name.split(" ").map((n) => n[0]).slice(0, 2).join("")}
												</div>
												{orgStatus !== "N/A" && hasActiveViolations && (
													<span
														className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-white shadow-md shadow-red-600/30"
														title="Active violation on file"
													>
														<ShieldAlert size={9} />
													</span>
												)}
											</div>
											<div>
												<p className="text-base font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
													{student.name}
												</p>
												<p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">
													Organization Member · {membership.role}
												</p>
											</div>
										</div>
									</td>
									<td className="whitespace-nowrap px-4 py-3">
										<span className="inline-flex items-center px-3 py-1.5 rounded-lg bg-gray-50 dark:bg-gray-800 text-[10px] font-bold text-gray-600 dark:text-gray-400 border border-gray-100 dark:border-gray-700">
											{student.course || "N/A"}
										</span>
									</td>
									<td className="whitespace-nowrap px-4 py-3">
										<span className="inline-flex items-center px-3 py-1.5 rounded-lg bg-gray-50 dark:bg-gray-800 text-[10px] font-bold text-gray-600 dark:text-gray-400 border border-gray-100 dark:border-gray-700 font-mono">
											{student.studentId}
										</span>
									</td>
									<td className="whitespace-nowrap px-4 py-3" onClick={(e) => e.stopPropagation()}>
										<div className="flex flex-col items-start gap-1.5">
											<select
												value={membership.role}
												disabled={updatingUserId === membership.userId}
												onChange={(e) => handleRoleChange(membership, e.target.value as OrgMemberRole)}
												className={`rounded-lg px-2.5 py-1.5 text-[9px] font-black uppercase tracking-widest ring-1 ring-inset border-none cursor-pointer disabled:opacity-50 ${ROLE_BADGE[membership.role] ?? ROLE_BADGE.MEMBER}`}
												aria-label={`Role for ${student.name}`}
											>
												{ROLE_OPTIONS.map((role) => (
													<option key={role} value={role} className="bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100">{role}</option>
												))}
											</select>
											<button
												type="button"
												onClick={() => handleStatusToggle(membership)}
												disabled={updatingUserId === membership.userId}
												className={`inline-flex rounded-lg px-2.5 py-1 text-[8px] font-black uppercase tracking-widest ring-1 ring-inset transition-colors disabled:opacity-50 ${
													membership.status === "ACTIVE"
														? "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 ring-green-600/20"
														: "bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 ring-gray-300 dark:ring-gray-700"
												}`}
												title="Toggle whether this member is active for org requirements"
											>
												{membership.status}
											</button>
										</div>
									</td>
									<td className="whitespace-nowrap px-4 py-3">
										<span className={`inline-flex rounded-lg px-4 py-1.5 text-[10px] font-black uppercase tracking-widest ring-1 ring-inset ${
											complianceClass[stage] || "bg-gray-50 text-gray-700 dark:text-gray-300 ring-gray-600/20"
										}`}>
											{stage}
										</span>
									</td>
									<td className="whitespace-nowrap px-4 py-3">
										<button
											type="button"
											onClick={(e) => {
												e.stopPropagation();
												setBreakdownStudent(student);
											}}
											className="group/prog flex items-center gap-3 p-1.5 -m-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition cursor-pointer text-left"
											title="Click to view detailed itemized breakdown"
										>
											<div className="w-20 bg-gray-100 dark:bg-gray-800 h-2 rounded-full overflow-hidden shrink-0">
												<div
													className={`h-full rounded-full transition-all duration-700 ${student.progress === 100 ? 'bg-green-500' :
															student.progress >= 50 ? 'bg-amber-500' : 'bg-red-500'
														}`}
													style={{ width: `${student.progress}%` }}
												/>
											</div>
											<div className="flex flex-col">
												<span className={`text-[11px] font-black uppercase tracking-wider ${student.progress === 100 ? 'text-green-600 dark:text-green-400' :
														student.progress >= 50 ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400'
													}`}>
													{student.progress}%
												</span>
												<span className="text-[8px] font-bold uppercase tracking-wider text-gray-400 group-hover/prog:text-primary-900 dark:group-hover/prog:text-primary-400">
													{student.progress === 100 ? 'For Signing' : `${student.clearedRequirements || 0}/${student.totalRequirements || 0} Cleared`}
												</span>
											</div>
										</button>
									</td>
									<td className="whitespace-nowrap px-4 py-3 text-right">
										<div className="inline-flex items-center gap-2">
											<div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-800 text-[10px] font-black uppercase tracking-widest text-gray-600 dark:text-gray-400 hover:border-primary-900 dark:hover:border-primary-400 hover:text-primary-900 dark:hover:text-primary-400 transition-all">
												<Edit className="h-4 w-4" />
												Review Docs
											</div>
											<button
												type="button"
												onClick={(e) => {
													e.stopPropagation();
												setRemoveTarget(membership);
											}}
												className="p-2.5 rounded-lg border border-gray-100 dark:border-gray-800 text-gray-400 hover:text-red-600 hover:border-red-200 hover:bg-red-50 dark:hover:bg-red-900/20 transition-all"
												title={`Remove ${student.name}`}
												aria-label={`Remove ${student.name}`}
											>
												<Trash2 size={15} />
											</button>
										</div>
									</td>
								</tr>
								);
							})}
						</tbody>
					</table>
				</div>
				<TablePagination
					page={page}
					totalPages={totalPages}
					totalItems={totalItems}
					pageSize={pageSize}
					onPageChange={setPage}
				/>
			</Card>
			)}

			{/* Update Violation Modal */}
			<CustomModal
				show={Boolean(editingViolation)}
				onClose={() => { if (!savingViolation) setEditingViolation(null); }}
				title="Update Violation Record"
				subtitle={editingViolation ? `${editingViolation.caseNumber} • ${editingViolation.student?.name || ""}` : undefined}
				icon={ShieldAlert}
			>
				{editingViolation ? (
					<form onSubmit={handleUpdateViolation} className="space-y-5 text-left">
						<div className="space-y-2">
							<label className="text-[10px] font-black uppercase tracking-widest text-gray-400">Status</label>
							<select
								value={vioEditStatus}
								onChange={(e) => setVioEditStatus(e.target.value as ViolationRecord["status"])}
								className="w-full h-11 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs font-bold text-gray-900 dark:text-gray-100 px-4"
							>
								<option value="UNDER_INVESTIGATION">Under Investigation</option>
								<option value="ACTIVE_RECORD">Active Record</option>
								<option value="RESOLVED">Resolved</option>
								<option value="DISMISSED">Dismissed</option>
							</select>
						</div>
						<div className="space-y-2">
							<label className="text-[10px] font-black uppercase tracking-widest text-gray-400">Sanction Details</label>
							<input
								type="text"
								value={vioEditSanction}
								onChange={(e) => setVioEditSanction(e.target.value)}
								placeholder="e.g. Community service / apology letter"
								className="w-full h-11 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs font-bold text-gray-900 dark:text-gray-100 px-4"
							/>
						</div>
						<div className="space-y-2">
							<label className="text-[10px] font-black uppercase tracking-widest text-gray-400">Resolution Notes</label>
							<textarea
								rows={3}
								value={vioEditNotes}
								onChange={(e) => setVioEditNotes(e.target.value)}
								placeholder="Enter update or resolution remarks..."
								className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs font-bold text-gray-900 dark:text-gray-100 p-3"
							/>
						</div>
						<div className="flex justify-end gap-3 pt-2">
							<Button color="gray" onClick={() => setEditingViolation(null)} disabled={savingViolation} className="rounded-lg uppercase text-[10px] font-black tracking-widest">
								Cancel
							</Button>
							<Button type="submit" disabled={savingViolation} className="bg-primary-900 hover:bg-black rounded-lg uppercase text-[10px] font-black tracking-widest">
								{savingViolation ? "Saving..." : "Save Update"}
							</Button>
						</div>
					</form>
				) : null}
			</CustomModal>

			{/* Specialized Add Member Modal for Orgs */}
			<AddOrgMemberModal
				show={showAddModal}
				onClose={() => setShowAddModal(false)}
				orgCode={orgCode}
				onMemberAdded={handleAddMember}
			/>

			{/* Remove Member Confirmation */}
			<CustomModal
				show={Boolean(removeTarget)}
				onClose={() => {
					if (!removing) setRemoveTarget(null);
				}}
				title="Remove Member"
				subtitle={removeTarget ? `${removeTarget.name} (${removeTarget.studentId})` : undefined}
				icon={AlertTriangle}
				iconColor="text-red-600"
			>
				<div className="space-y-6 text-left">
					<p className="text-sm font-medium text-gray-600 dark:text-gray-300">
						Remove <span className="font-bold text-gray-900 dark:text-gray-100">{removeTarget?.name}</span> from this organization? Their outstanding requirements for this org will be withdrawn. Cleared records remain on file for audits.
					</p>
					<div className="flex justify-end gap-3">
						<Button color="gray" onClick={() => setRemoveTarget(null)} disabled={removing} className="rounded-lg uppercase text-[10px] font-black tracking-widest">
							Cancel
						</Button>
						<Button color="failure" onClick={handleRemoveMember} disabled={removing} className="rounded-lg uppercase text-[10px] font-black tracking-widest bg-red-600 hover:bg-red-700">
							<Trash2 size={14} className="mr-2" />
							{removing ? "Removing..." : "Remove Member"}
						</Button>
					</div>
				</div>
			</CustomModal>

			{/* Bulk Checklist Modal */}
			<BulkRequirementChecklistModal 
				show={showBulkModal}
				onClose={() => setShowBulkModal(false)}
				orgName={currentUser?.profile.orgName || "Organization"}
				orgCode={currentUser?.profile.orgCode || ""}
				members={members}
			/>

			{/* Itemized Requirements Breakdown Modal */}
			{breakdownStudent && (
				<RequirementBreakdownModal
					show={Boolean(breakdownStudent)}
					onClose={() => setBreakdownStudent(null)}
					studentName={breakdownStudent.name || breakdownStudent.studentId}
					schoolId={breakdownStudent.studentId}
					course={breakdownStudent.course}
					requirements={breakdownStudent.requirements || []}
					progress={breakdownStudent.progress}
					onViewProfile={() => {
						navigate(`/org/students/${breakdownStudent.id}`);
						setBreakdownStudent(null);
					}}
				/>
			)}
		</div>
	);
};

export default Students;
