import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "flowbite-react";
import { Search, Users, UserPlus, Filter, Edit, CheckCircle2, AlertTriangle, Download, ShieldAlert } from "lucide-react";
import { api, type StudentListItem } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import AddOrgMemberModal from "../../components/org/AddOrgMemberModal";
import BulkRequirementChecklistModal from "../../components/org/BulkRequirementChecklistModal";
import RequirementBreakdownModal from "../../components/shared/RequirementBreakdownModal";
import TablePagination, { usePagination } from "../../components/shared/TablePagination";
import { readStoredOrgTermScope, storeOrgTermScope } from "../../utils/termScope";

const STAGES = ["Complete", "Missing Requirements", "For Review"] as const;

const complianceClass: Record<string, string> = {
	"Complete": "bg-green-50 text-green-700 ring-green-600/20 dark:bg-green-900/20 dark:text-green-400 dark:ring-green-500/20",
	"Missing Requirements": "bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-900/20 dark:text-red-400 dark:ring-red-500/20",
	"For Review": "bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-900/20 dark:text-amber-400 dark:ring-amber-500/20",
};

interface OrgMemberRow {
	student: StudentListItem;
	// This org's own clearance row for the student (from the live checklist).
	orgStatus: "CLEARED" | "PENDING" | "N/A";
	// Whether this org has any active (non-resolved/dismissed) violations on file
	hasActiveViolations: boolean;
}

const Students: React.FC = () => {
	const navigate = useNavigate();
	const { user: currentUser } = useAuth();
	const [searchTerm, setSearchTerm] = useState("");
	const [selectedStages, setSelectedStages] = useState<string[]>([...STAGES]);
	const [showAddModal, setShowAddModal] = useState(false);
	const [showBulkModal, setShowBulkModal] = useState(false);
	const [breakdownStudent, setBreakdownStudent] = useState<StudentListItem | null>(null);
	const [members, setMembers] = useState<OrgMemberRow[]>([]);
	const [loadError, setLoadError] = useState<string | null>(null);
	const [exporting, setExporting] = useState(false);
	const [exportError, setExportError] = useState<string | null>(null);
	const [loading, setLoading] = useState(true);
	const [refreshKey, setRefreshKey] = useState(0);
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
				const [roster, checklist, violations] = await Promise.all([
					api.students.getAll(termParam),
					orgCode ? api.organizations.getClearanceChecklist(orgCode, termParam) : Promise.resolve(null),
					api.violations.getByStudent().catch(() => [] as import("../../services/api").ViolationRecord[]),
				]);
				if (cancelled) return;
				const checklistMap: Record<string, string> = {};
				if (checklist) {
					checklist.checklist.forEach((c) => {
						checklistMap[c.studentId] = c.status;
					});
				}
				// Build a set of studentIds that have at least one active violation from this org
				const ACTIVE_VIOLATION_STATUSES = new Set(["UNDER_INVESTIGATION", "ACTIVE_RECORD"]);
				const activeViolationStudents = new Set<string>(
					violations
						.filter((v) => ACTIVE_VIOLATION_STATUSES.has(v.status))
						.map((v) => v.student?.id ?? "")
						.filter(Boolean)
				);
				const rows = roster.map((student) => ({
					student,
					orgStatus: (checklistMap[student.id] as "CLEARED" | "PENDING") || "N/A",
					hasActiveViolations: activeViolationStudents.has(student.id),
				}));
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
			const matchesStage = selectedStages.includes(stageFor(row));
			return matchesSearch && matchesStage;
		});
	}, [members, searchTerm, selectedStages]);

	const { page, setPage, totalPages, totalItems, pageSize, paginatedItems: paginatedStudents } = usePagination(students);

	const toggleStage = (stage: string) => {
		// The stages are mutually exclusive. Start with all visible; clicking one
		// isolates it, and clicking the isolated stage again restores all.
		setSelectedStages((current) =>
			current.length === 1 && current[0] === stage ? [...STAGES] : [stage]
		);
	};

	const handleAddMember = () => {
		setRefreshKey((k) => k + 1);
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
						<div className="flex items-center gap-2 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em]">
							<Filter className="h-4 w-4" />
							Requirements Status
						</div>

						<div className="flex gap-2">
							{STAGES.map((stage) => (
								<button
									key={stage}
									onClick={() => toggleStage(stage)}
									aria-pressed={selectedStages.includes(stage)}
									className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all duration-200 border ${
										selectedStages.includes(stage)
											? "bg-primary-900 dark:bg-primary-400 text-white dark:text-black border-primary-900 dark:border-primary-400 shadow-md shadow-primary-900/10"
											: "bg-white dark:bg-gray-800 text-gray-400 dark:text-gray-500 border-gray-100 dark:border-gray-700 hover:border-gray-200 dark:hover:border-gray-600"
									}`}
								>
									{stage}
								</button>
							))}
						</div>
					</div>
				</div>
			</Card>

			{/* Table Card */}
			<Card className="border-none shadow-sm overflow-hidden p-0 bg-white dark:bg-gray-900">
				<div className="overflow-x-auto">
					<table className="min-w-full divide-y divide-gray-50 dark:divide-gray-800 text-left">
						<thead>
							<tr className="bg-gray-50/50 dark:bg-gray-800/50">
								<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Student Identity</th>
								<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Course</th>
								<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Student ID</th>
								<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Requirements Status</th>
								<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Progress</th>
								<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500 text-right">Action</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-gray-50 dark:divide-gray-800 bg-white dark:bg-gray-900">
							{loading ? (
								<tr>
									<td colSpan={6} className="px-10 py-24 text-center">
										<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Loading Members...</p>
									</td>
								</tr>
							) : loadError ? (
								<tr>
									<td colSpan={6} className="px-10 py-12">
										<div className="flex items-center gap-3 justify-center text-red-600 dark:text-red-400">
											<AlertTriangle size={20} />
											<p className="text-sm font-bold">{loadError}</p>
										</div>
									</td>
								</tr>
							) : students.length === 0 ? (
								<tr>
									<td colSpan={6} className="px-10 py-24 text-center">
										<div className="flex flex-col items-center gap-4">
											<div className="p-6 rounded-full bg-gray-50 dark:bg-gray-800 text-gray-300 dark:text-gray-600">
												<Search size={40} />
											</div>
											<p className="text-base font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">No results found</p>
											<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Adjust your filters and try again</p>
										</div>
									</td>
								</tr>
							) : paginatedStudents.map(({ student, orgStatus, hasActiveViolations }) => {
								const stage = stageFor({ student, orgStatus, hasActiveViolations });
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
												<p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">Organization Member</p>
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
										<div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-800 text-[10px] font-black uppercase tracking-widest text-gray-600 dark:text-gray-400 hover:border-primary-900 dark:hover:border-primary-400 hover:text-primary-900 dark:hover:text-primary-400 transition-all">
											<Edit className="h-4 w-4" />
											Review Docs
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

			{/* Specialized Add Member Modal for Orgs */}
			<AddOrgMemberModal
				show={showAddModal}
				onClose={() => setShowAddModal(false)}
				orgCode={orgCode}
				onMemberAdded={handleAddMember}
			/>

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
