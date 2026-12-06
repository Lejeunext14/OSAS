import React, { useMemo, useState, useEffect } from "react";
import TablePagination, { usePagination } from "../../components/shared/TablePagination";
import { Search, Filter, Users, AlertTriangle, Trash2, ShieldCheck, GraduationCap, IdCard, ArrowRightLeft, MoreHorizontal } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { api, type StudentListItem } from "../../services/api";
import ManualEnrollmentWizard from "../../components/admin/ManualEnrollmentWizard";
import CarryOverSemesterModal from "../../components/admin/CarryOverSemesterModal";
import RequirementBreakdownModal from "../../components/shared/RequirementBreakdownModal";
import VerifyStudentIdModal from "../../components/shared/VerifyStudentIdModal";
import { Edit } from "lucide-react";
import { Card, Button } from 'flowbite-react';
import { useToast } from "../../context/ToastContext";
import { readStoredTermScope, storeTermScope } from "../../utils/termScope";
import CustomModal from "../../components/shared/CustomModal";
import { useAcademicConfig } from "../../hooks/useAcademicConfig";

const statusClass: Record<string, string> = {
	Active: "bg-green-50 text-green-700 ring-green-600/20",
	Pending: "bg-amber-50 text-amber-700 ring-amber-600/20",
	Dropped: "bg-gray-100 text-gray-700 ring-gray-600/20",
	Graduated: "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
	"On Leave": "bg-sky-50 text-sky-700 ring-sky-600/20",
};

const GOOD_MORAL_BADGES: Record<string, { label: string; badge: string }> = {
	ELIGIBLE: { label: "Eligible", badge: "bg-green-50 text-green-700 border-green-200 dark:bg-green-900/30 dark:text-green-400 dark:border-green-800" },
	REQUIRES_INTERVIEW: { label: "Interview Required", badge: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800" },
	IN_SETTLEMENT: { label: "In Settlement", badge: "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-900/30 dark:text-purple-400 dark:border-purple-800" },
	DISQUALIFIED: { label: "Disqualified", badge: "bg-red-50 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800" },
};

const DISCIPLINARY_BADGES: Record<string, { label: string; badge: string }> = {
	"Clean Record": { label: "Clean", badge: "text-gray-500 dark:text-gray-400" },
	"With Past Record": { label: "Past Record", badge: "text-amber-600 dark:text-amber-400" },
	"Active Sanction": { label: "Active Sanction", badge: "text-red-600 dark:text-red-400 font-black" },
};

// Mirrors the Prisma StudentStatus enum (the API also returns "Pending" for
// unverified accounts), so no status can silently fall out of the roster.
const STATUS_LABELS: Record<string, string> = {
	ACTIVE: "Active",
	PENDING: "Pending",
	DROPPED: "Dropped",
	GRADUATED: "Graduated",
	ON_LEAVE: "On Leave",
};

const STATUS_FILTERS = ["Active", "Pending", "Dropped", "Graduated"];

const normalizeStatus = (status?: string): string =>
	STATUS_LABELS[(status || "").toUpperCase()] ?? "Active";

type MappedStudent = {
	id: string;
	studentId: string;
	role: string;
	progress: number;
	isFullyCleared: boolean;
	blockingViolationCount: number;
	clearedRequirements: number;
	totalRequirements: number;
	requirements: Array<{ id: string; code: string; name: string; category: string; status: string; remarks?: string | null; verifiedAt?: string | null }>;
	memberships: Array<{ orgCode: string; orgName: string; role?: string; status?: string }>;
	profile: {
		firstName: string;
		lastName: string;
		schoolId: string;
		course: string;
		department: string;
		year: string;
		section: string;
		campus: string;
		status: string;
		hasBoundEmail: boolean;
		accountNeedsClaim: boolean;
		accountClaimed: boolean;
		goodMoralStatus: string;
		disciplinaryStanding: string;
		orgAffiliation: string;		enrollmentType: string;
		enrollmentStatus: 'ENROLLED' | 'PENDING_ID_VALIDATION' | 'NOT_ENROLLED' | 'NO_RECORD' | null;
		enrollmentReason: string | null;
		};
};

const StudentManagement: React.FC = () => {
	const navigate = useNavigate();
	const toast = useToast();
	const { activePrograms, activeSections, activeYearLevels } = useAcademicConfig();
	const [searchTerm, setSearchTerm] = useState("");
	const [selectedStatus, setSelectedStatus] = useState<string>("All");
	const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
	const [bulkGraduating, setBulkGraduating] = useState(false);
	const [bulkValidatingIds, setBulkValidatingIds] = useState(false);
	const [carryingOver, setCarryingOver] = useState(false);
	const [showCarryOverModal, setShowCarryOverModal] = useState(false);
	const [filters, setFilters] = useState({
		year: "All Years",
		section: "All Sections",
		program: "All Programs",
		goodMoralStatus: "All",
		disciplinaryStanding: "All",
		orgAffiliation: "All",
		enrollmentType: "All",
		enrollmentStatus: "All"
	});
	const [showAddModal, setShowAddModal] = useState(false);
	const [breakdownStudent, setBreakdownStudent] = useState<MappedStudent | null>(null);
	const [verifyingStudent, setVerifyingStudent] = useState<MappedStudent | null>(null);
	const [studentToDelete, setStudentToDelete] = useState<MappedStudent | null>(null);
	const [deleteStep, setDeleteStep] = useState<1 | 2>(1);
	const [deleteConfirmText, setDeleteConfirmText] = useState("");
	const [isDeleting, setIsDeleting] = useState(false);
	const [isVerifying, setIsVerifying] = useState(false);
	const [openActionMenuId, setOpenActionMenuId] = useState<string | null>(null);

	useEffect(() => {
		if (!openActionMenuId) return;
		const closeMenu = () => setOpenActionMenuId(null);
		document.addEventListener("click", closeMenu);
		return () => document.removeEventListener("click", closeMenu);
	}, [openActionMenuId]);
	const [liveStudents, setLiveStudents] = useState<StudentListItem[] | null>(null);
	const [organizations, setOrganizations] = useState<Array<{ id: string; orgCode: string; orgName: string }>>([]);
	const [termsList, setTermsList] = useState<Array<{ id: string; academicYear: string; term: string; isActive: boolean }>>([]);
	const [selectedTermId, setSelectedTermId] = useState<string>("");
	const [loading, setLoading] = useState(true);
	const [loadError, setLoadError] = useState<string | null>(null);

	const fetchStudents = async (
		termId?: string,
		includeNotEnrolled = filters.enrollmentStatus !== "All"
	) => {
		setLoading(true);
		setLoadError(null);
		try {
			const activeTermQuery = termId ?? selectedTermId;
			const params: Record<string, string> = {};
			if (activeTermQuery) params.termId = activeTermQuery;
			if (includeNotEnrolled) params.includeNotEnrolled = 'true';
			const data = await api.students.getAll(Object.keys(params).length > 0 ? params : undefined);
			setLiveStudents(data);
		} catch (err) {
			setLoadError(err instanceof Error ? err.message : "Could not load students");
		} finally {
			setLoading(false);
		}
	};

	useEffect(() => {
		api.terms.getAll()
			.then((terms) => {
				setTermsList(terms);
				// Pick up the semester the admin last viewed, if it still exists.
				const remembered = readStoredTermScope();
				const rememberedTerm = remembered && remembered !== 'ALL'
					? terms.find((t) => t.id === remembered)
					: undefined;
				const active = terms.find((t) => t.isActive);
				const target = rememberedTerm ?? active;
				if (target) {
					setSelectedTermId(target.id);
					fetchStudents(target.id);
				} else {
					fetchStudents();
				}
			})
			.catch(() => {
				fetchStudents();
			});
		api.organizations.getAll()
			.then((orgs) => setOrganizations(orgs.map((o) => ({ id: o.id, orgCode: o.orgCode, orgName: o.orgName }))))
			.catch(() => { /* non-blocking */ });
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	const selectedTermLabel = useMemo(() => {
		const term = termsList.find((t) => t.id === selectedTermId);
		return term ? `${term.academicYear} ${term.term.replace(/_/g, ' ')}` : 'the selected semester';
	}, [termsList, selectedTermId]);

	const students = useMemo(() => {
		const normalizedSearch = searchTerm.toLowerCase();

		return (liveStudents ?? []).filter((st) => {
			const fullName = (st.name || "").toLowerCase();
			const matchesSearch =
				fullName.includes(normalizedSearch) ||
				(st.studentId?.toLowerCase().includes(normalizedSearch) ?? false) ||
				(st.loginId?.toLowerCase().includes(normalizedSearch) ?? false);

			const matchesStatus = selectedStatus === "All" || normalizeStatus(st.status) === selectedStatus;
			const matchesYear = filters.year === "All Years" || st.year === filters.year;
			const matchesSection = filters.section === "All Sections" || st.section === filters.section;
			const matchesProgram =
				filters.program === "All Programs" ||
				(st.course || "").toUpperCase() === filters.program.toUpperCase();
			
			// Good Moral Status filter
			const matchesGoodMoral = 
				filters.goodMoralStatus === "All" || 
				st.goodMoralStatus === filters.goodMoralStatus;
			
			// Disciplinary Standing filter
			const matchesDisciplinary = 
				filters.disciplinaryStanding === "All" || 
				st.disciplinaryStanding === filters.disciplinaryStanding;
			
			// Org Affiliation filter (matches primary orgAffiliation or any membership)
			const matchesOrgAffiliation = 
				filters.orgAffiliation === "All" || 
				(filters.orgAffiliation === "None"
					? (!st.orgAffiliation || st.orgAffiliation === "None" || (st.memberships && st.memberships.length === 0))
					: (st.orgAffiliation === filters.orgAffiliation || (st.memberships && st.memberships.some(m => m.orgCode === filters.orgAffiliation))));
			
			// Enrollment Type filter
			const matchesEnrollmentType = 
				filters.enrollmentType === "All" || 
				(st.enrollmentType === filters.enrollmentType);

			const hasValidationIssue =
				st.enrollmentStatus === "PENDING_ID_VALIDATION" ||
				st.enrollmentStatus === "NOT_ENROLLED" ||
				(st.requirements ?? []).some((r) => r.status === "FLAGGED" || r.status === "DEFICIENT" || r.status === "SUBMITTED");

			const matchesEnrollmentStatus =
				filters.enrollmentStatus === "All" ||
				(filters.enrollmentStatus === "Enrolled" && st.enrollmentStatus === "ENROLLED") ||
				(filters.enrollmentStatus === "Pending ID Validation" && st.enrollmentStatus === "PENDING_ID_VALIDATION") ||
				(filters.enrollmentStatus === "Not Enrolled" && st.enrollmentStatus === "NOT_ENROLLED") ||
				(filters.enrollmentStatus === "No Record" && st.enrollmentStatus === "NO_RECORD") ||
				(filters.enrollmentStatus === "Validation Issues" && hasValidationIssue);

			return matchesSearch && matchesStatus && matchesYear && matchesSection && matchesProgram && 
			       matchesGoodMoral && matchesDisciplinary && matchesOrgAffiliation && matchesEnrollmentType && matchesEnrollmentStatus;
		}).map((st) => ({
			id: st.id,
			studentId: st.studentId || st.loginId,
			role: "Student",
			progress: st.progress || 0,
			isFullyCleared: !!st.isFullyCleared,
			blockingViolationCount: st.blockingViolationCount || 0,
			clearedRequirements: st.clearedRequirements || 0,
			totalRequirements: st.totalRequirements || 0,
			requirements: st.requirements || [],
			memberships: st.memberships || [],
			profile: {
				firstName: st.name?.split(" ")[0] || "",
				lastName: st.name?.split(" ").slice(1).join(" ") || "",
				schoolId: st.studentId || st.loginId,
				course: st.course,
				department: st.department,
				year: st.year,
				section: st.section,
				campus: st.campus,
				status: normalizeStatus(st.status),
				// Add the new fields to the profile object
				hasBoundEmail: st.hasBoundEmail ?? true,
				accountNeedsClaim: st.accountNeedsClaim ?? false,
				accountClaimed: st.accountClaimed ?? false,
				goodMoralStatus: st.goodMoralStatus || "ELIGIBLE",
				disciplinaryStanding: st.disciplinaryStanding || "Clean Record",
				orgAffiliation: st.orgAffiliation || "None",
				enrollmentType: st.enrollmentType || "REGULAR",
				enrollmentStatus: st.enrollmentStatus ?? null,
				enrollmentReason: st.enrollmentReason ?? null
			},
		} satisfies MappedStudent));
	}, [searchTerm, selectedStatus, filters, liveStudents]);

	const { page, setPage, totalPages, totalItems, pageSize, paginatedItems: paginatedStudents } = usePagination(students);

	const programOptions = useMemo(() => {
		if (activePrograms.length > 0) return activePrograms.map((p) => p.code);
		return ["BSIT", "BEED", "BSBA-OM", "BSBA-FM", "BSOA"];
	}, [activePrograms]);

	const hasActiveFilters =
		searchTerm.trim() !== "" ||
		selectedStatus !== "All" ||
		filters.year !== "All Years" ||
		filters.section !== "All Sections" ||
		filters.program !== "All Programs" ||
		filters.goodMoralStatus !== "All" ||
		filters.disciplinaryStanding !== "All" ||
		filters.orgAffiliation !== "All" ||
		filters.enrollmentType !== "All" ||
		filters.enrollmentStatus !== "All";

	const resetFilters = () => {
		const hadNonDefaultEnrollment = filters.enrollmentStatus !== "All";
		setSearchTerm("");
		setSelectedStatus("All");
		setFilters({
			year: "All Years",
			section: "All Sections",
			program: "All Programs",
			goodMoralStatus: "All",
			disciplinaryStanding: "All",
			orgAffiliation: "All",
			enrollmentType: "All",
			enrollmentStatus: "All",
		});
		if (hadNonDefaultEnrollment) {
			fetchStudents(selectedTermId, false);
		}
	};

	const handleFilterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
		const { name, value } = e.target;
		setFilters(prev => ({ ...prev, [name]: value }));
		if (name === 'enrollmentStatus') {
			// Non-default enrollment filters need students without an official
			// roster record; the default view stays limited to the enrolled roster.
			fetchStudents(selectedTermId, value !== 'All');
		}
	};

	const toggleSelected = (id: string) => {
		setSelectedStudentIds((current) =>
			current.includes(id) ? current.filter((selected) => selected !== id) : [...current, id],
		);
	};

	const allVisibleSelected =
		students.length > 0 && students.every((student) => selectedStudentIds.includes(student.id));

	const toggleSelectAllVisible = () => {
		setSelectedStudentIds(allVisibleSelected ? [] : students.map((student) => student.id));
	};

	const handleBulkValidateIds = async () => {
		if (selectedStudentIds.length === 0 || !selectedTermId) return;
		const confirmed = window.confirm(
			`Validate the physical student IDs for ${selectedStudentIds.length} selected student(s)?\n\nThis approves them for the selected semester and creates their clearance requirements.`,
		);
		if (!confirmed) return;
		setBulkValidatingIds(true);
		try {
			const result = await api.terms.bulkValidateSemesterIds(selectedTermId, selectedStudentIds);
			toast.success(
				"Semester IDs Validated",
				`${result.approvedCount} approved · ${result.alreadyApprovedCount} already approved · ${result.missingCount + result.skippedCount} skipped`
			);
			setSelectedStudentIds([]);
			await fetchStudents(selectedTermId, filters.enrollmentStatus !== "All");
		} catch (err) {
			toast.error(
				"Bulk Validation Failed",
				err instanceof Error ? err.message : "Could not validate the selected semester IDs."
			);
		} finally {
			setBulkValidatingIds(false);
		}
	};

	const handleOpenCarryOverModal = async () => {
		if (!selectedTermId) return;
		try {
			const terms = await api.terms.getAll();
			setTermsList(terms);
		} catch {
			// Keep the current term labels if the refresh fails.
		}
		setShowCarryOverModal(true);
	};

	const handleCarryOverPreviousSemester = async () => {
		if (!selectedTermId) return;
		setCarryingOver(true);
		try {
			const result = await api.terms.carryOverPreviousSemester(selectedTermId);
			toast.success(
				"Students Carried Over",
				`${result.createdCount} added as pending ID validation · ${result.skippedExistingCount + result.skippedNoCourseCount} skipped`
			);
			setShowCarryOverModal(false);
			setFilters((prev) => ({ ...prev, enrollmentStatus: "Pending ID Validation" }));
			await Promise.all([
				fetchStudents(selectedTermId, true),
				api.terms.getAll().then(setTermsList).catch(() => {}),
			]);
		} catch (err) {
			toast.error(
				"Carry Over Failed",
				err instanceof Error ? err.message : "Could not carry over students from the previous semester."
			);
		} finally {
			setCarryingOver(false);
		}
	};

	const handleBulkGraduate = async () => {
		if (selectedStudentIds.length === 0) return;
		const confirmed = window.confirm(
			`Mark ${selectedStudentIds.length} student(s) as GRADUATED?\n\nTheir active-term clearance gains the yearbook requirement, which SAS must still verify.`,
		);
		if (!confirmed) return;
		setBulkGraduating(true);
		try {
			const result = await api.students.bulkSetStatus(selectedStudentIds, "GRADUATED");
			toast.success("Students Marked as Graduated", `${result.updated} record(s) updated`);
			setSelectedStudentIds([]);
			await fetchStudents();
		} catch (err) {
			toast.error("Bulk Update Failed", err instanceof Error ? err.message : "Could not update students");
		} finally {
			setBulkGraduating(false);
		}
	};

	const openDeleteModal = (e: React.MouseEvent, student: MappedStudent) => {
		e.stopPropagation();
		setStudentToDelete(student);
		setDeleteStep(1);
		setDeleteConfirmText("");
	};

	const closeDeleteModal = () => {
		if (isDeleting) return;
		setStudentToDelete(null);
		setDeleteStep(1);
		setDeleteConfirmText("");
	};

	const handleDeleteConfirm = async () => {
		if (!studentToDelete) return;
		if (deleteStep === 1) {
			setDeleteStep(2);
			return;
		}
		if (deleteConfirmText.trim() !== "DELETE") {
			toast.error('Type "DELETE" to confirm.');
			return;
		}
		setIsDeleting(true);
		const fullName = `${studentToDelete.profile.firstName} ${studentToDelete.profile.lastName}`.trim() || studentToDelete.studentId;
		try {
			await api.students.delete(studentToDelete.id);
			toast.success("Student Deleted", `${fullName} removed from the directory`);
			closeDeleteModal();
			await fetchStudents();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : "Failed to delete student");
			setIsDeleting(false);
		}
	};

	const handleOpenVerifyModal = (e: React.MouseEvent, student: MappedStudent) => {
		e.stopPropagation();
		setVerifyingStudent(student);
	};

	const handleConfirmVerify = async () => {
		if (!verifyingStudent) return;
		const fullName = `${verifyingStudent.profile.firstName} ${verifyingStudent.profile.lastName}`.trim() || verifyingStudent.studentId;
		setIsVerifying(true);
		try {
			await api.students.verifyAccount(verifyingStudent.id);
			toast.success("Account Approved", `${fullName} has been physically verified and activated.`);
			setVerifyingStudent(null);
			await fetchStudents();
		} catch (err) {
			toast.error("Verification Failed", err instanceof Error ? err.message : "Could not verify student account");
		} finally {
			setIsVerifying(false);
		}
	};

	return (
		<div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
			{/* Action Header */}
			<Card className="border-none shadow-sm overflow-hidden relative p-6 bg-white dark:bg-gray-900">
				<div className="absolute top-0 right-0 p-12 opacity-[0.03] dark:opacity-[0.05] pointer-events-none text-gray-900 dark:text-white">
					<Users size={160} />
				</div>

				<div className="relative z-10 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
					<div className="space-y-2 text-left">
						<h2 className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Student Directory</h2>
						<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Directory of all enrolled students</p>
					</div>

					<div className="flex flex-col sm:flex-row gap-4 items-center">
						{termsList.length > 0 && (
							<select
								value={selectedTermId}
								onChange={(e) => {
									const newTerm = e.target.value;
									setSelectedTermId(newTerm);
									storeTermScope(newTerm);
									fetchStudents(newTerm);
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
							onClick={handleOpenCarryOverModal}
							disabled={carryingOver || !selectedTermId}
							className="h-12 px-5 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-[10px] font-black uppercase tracking-widest text-gray-600 dark:text-gray-300 hover:border-primary-300 dark:hover:border-primary-700 transition disabled:opacity-50 inline-flex items-center gap-2"
						>
							<ArrowRightLeft className="h-4 w-4" />
							{carryingOver ? "Carrying Over..." : "Carry Over Last Semester"}
						</button>
						<button
							type="button"
							onClick={() => setShowAddModal(true)}
							className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest hover:text-gray-600 dark:hover:text-gray-300 transition-colors underline underline-offset-4"
						>
							Manual Enrollment (SAS Only)
						</button>
					</div>
				</div>

				<div className="mt-8 pt-6 border-t border-gray-100 dark:border-gray-800 space-y-5">
					{/* Row 1: Search, Status, and Reset */}
					<div className="flex flex-col gap-3 sm:flex-row sm:items-center">
						<div className="relative flex-1">
							<div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
								<Search className="h-4 w-4 text-gray-400 dark:text-gray-500" />
							</div>
							<input
								type="text"
								className="block w-full h-10 pl-10 pr-4 bg-gray-50 dark:bg-gray-800 border border-gray-200/70 dark:border-gray-700 rounded-lg text-sm font-medium text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:ring-2 focus:ring-primary-900/10 dark:focus:ring-primary-400/10 transition-all"
								placeholder="Search by name or student number..."
								value={searchTerm}
								onChange={(e) => setSearchTerm(e.target.value)}
							/>
						</div>

						<div className="flex items-center gap-2.5 shrink-0">
							<div className="flex items-center gap-1.5 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">
								<Filter className="h-3.5 w-3.5" />
								Status
							</div>
							<select
								value={selectedStatus}
								onChange={(e) => setSelectedStatus(e.target.value)}
								className="h-10 rounded-lg border border-gray-200/70 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 px-3 text-xs font-bold text-gray-700 dark:text-gray-200 focus:ring-2 focus:ring-primary-900/10 cursor-pointer"
							>
								<option value="All" className="dark:bg-gray-900">All Statuses</option>
								{STATUS_FILTERS.map((status) => (
									<option key={status} value={status} className="dark:bg-gray-900">{status}</option>
								))}
							</select>
							{hasActiveFilters && (
								<button
									type="button"
									onClick={resetFilters}
									className="h-10 px-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-[10px] font-black uppercase tracking-widest text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors cursor-pointer"
								>
									Reset
								</button>
							)}
						</div>
					</div>

					{/* Row 2: Category Filters (Clean 4-column grid) */}
					<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 pt-4 border-t border-gray-100 dark:border-gray-800/70">
						<div className="space-y-1.5 text-left">
							<label className="block text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest ml-0.5">
								Program
							</label>
							<select
								name="program"
								value={filters.program}
								onChange={handleFilterChange}
								className="w-full h-10 rounded-lg border border-gray-200/70 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs font-bold text-gray-700 dark:text-gray-200 px-3 focus:ring-2 focus:ring-primary-900/10 transition-all cursor-pointer"
							>
								<option value="All Programs">All Programs</option>
								{programOptions.map((code) => (
									<option key={code} value={code}>{code}</option>
								))}
							</select>
						</div>

						<div className="space-y-1.5 text-left">
							<label className="block text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest ml-0.5">
								Academic Year
							</label>
							<select
								name="year"
								value={filters.year}
								onChange={handleFilterChange}
								className="w-full h-10 rounded-lg border border-gray-200/70 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs font-bold text-gray-700 dark:text-gray-200 px-3 focus:ring-2 focus:ring-primary-900/10 transition-all cursor-pointer"
							>
								<option>All Years</option>
								{activeYearLevels.map((yr) => (
									<option key={yr}>{yr}</option>
								))}
							</select>
						</div>

						<div className="space-y-1.5 text-left">
							<label className="block text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest ml-0.5">
								Section
							</label>
							<select
								name="section"
								value={filters.section}
								onChange={handleFilterChange}
								className="w-full h-10 rounded-lg border border-gray-200/70 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs font-bold text-gray-700 dark:text-gray-200 px-3 focus:ring-2 focus:ring-primary-900/10 transition-all cursor-pointer"
							>
								<option>All Sections</option>
								{activeSections.map((section) => (
									<option key={section}>{section}</option>
								))}
							</select>
						</div>

						<div className="space-y-1.5 text-left">
							<label className="block text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest ml-0.5">
								Org Affiliation
							</label>
							<select
								name="orgAffiliation"
								value={filters.orgAffiliation}
								onChange={handleFilterChange}
								className="w-full h-10 rounded-lg border border-gray-200/70 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs font-bold text-gray-700 dark:text-gray-200 px-3 focus:ring-2 focus:ring-primary-900/10 transition-all cursor-pointer"
							>
								<option value="All">All Organizations</option>
								<option value="None">No Affiliation (None)</option>
								{organizations.map((org) => (
									<option key={org.id} value={org.orgCode}>
										{org.orgCode} — {org.orgName}
									</option>
								))}
							</select>
						</div>

						<div className="space-y-1.5 text-left">
							<label className="block text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest ml-0.5">
								Enrollment Type
							</label>
							<select
								name="enrollmentType"
								value={filters.enrollmentType}
								onChange={handleFilterChange}
								className="w-full h-10 rounded-lg border border-gray-200/70 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs font-bold text-gray-700 dark:text-gray-200 px-3 focus:ring-2 focus:ring-primary-900/10 transition-all cursor-pointer"
							>
								<option value="All">All Types</option>
								<option value="REGULAR">Regular</option>
								<option value="IRREGULAR">Irregular</option>
								<option value="TRANSFEREE">Transferee</option>
								<option value="SHIFTER">Shifter</option>
								<option value="RETURNEE">Returnee</option>
								<option value="Not Enrolled">Not Enrolled</option>
							</select>
						</div>

						<div className="space-y-1.5 text-left">
							<label className="block text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest ml-0.5">
								Enrollment Status
							</label>
							<select
								name="enrollmentStatus"
								value={filters.enrollmentStatus}
								onChange={handleFilterChange}
								className="w-full h-10 rounded-lg border border-gray-200/70 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs font-bold text-gray-700 dark:text-gray-200 px-3 focus:ring-2 focus:ring-primary-900/10 transition-all cursor-pointer"
							>
								<option value="All">All Statuses</option>
								<option value="Enrolled">Enrolled</option>
								<option value="Pending ID Validation">Pending ID Validation</option>
								<option value="Validation Issues">Validation Issues</option>
								<option value="Not Enrolled">Not Enrolled</option>
								<option value="No Record">No Record</option>
							</select>
						</div>

						<div className="space-y-1.5 text-left">
							<label className="block text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest ml-0.5">
								Good Moral
							</label>
							<select
								name="goodMoralStatus"
								value={filters.goodMoralStatus}
								onChange={handleFilterChange}
								className="w-full h-10 rounded-lg border border-gray-200/70 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs font-bold text-gray-700 dark:text-gray-200 px-3 focus:ring-2 focus:ring-primary-900/10 transition-all cursor-pointer"
							>
								<option value="All">All Good Moral</option>
								<option value="ELIGIBLE">Eligible</option>
								<option value="REQUIRES_INTERVIEW">Requires Interview</option>
								<option value="IN_SETTLEMENT">In Settlement</option>
								<option value="DISQUALIFIED">Disqualified</option>
							</select>
						</div>

						<div className="space-y-1.5 text-left">
							<label className="block text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest ml-0.5">
								Disciplinary Standing
							</label>
							<select
								name="disciplinaryStanding"
								value={filters.disciplinaryStanding}
								onChange={handleFilterChange}
								className="w-full h-10 rounded-lg border border-gray-200/70 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs font-bold text-gray-700 dark:text-gray-200 px-3 focus:ring-2 focus:ring-primary-900/10 transition-all cursor-pointer"
							>
								<option value="All">All Standings</option>
								<option value="Clean Record">Clean Record</option>
								<option value="With Past Record">With Past Record</option>
								<option value="Active Sanction">Active Sanction</option>
							</select>
						</div>
					</div>
				</div>
			</Card>

			{/* Table Card */}
			<Card className="border-none shadow-sm overflow-hidden p-0 bg-white dark:bg-gray-900">
				{selectedStudentIds.length > 0 && (
					<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between px-10 py-4 bg-indigo-50/60 dark:bg-indigo-900/10 border-b border-indigo-100 dark:border-indigo-900/30">
						<p className="text-[10px] font-black uppercase tracking-widest text-indigo-700 dark:text-indigo-300">
							{selectedStudentIds.length} student(s) selected
						</p>
						<div className="flex items-center gap-3">
							<button
								type="button"
								onClick={() => setSelectedStudentIds([])}
								disabled={bulkGraduating}
								className="px-5 py-2.5 rounded-lg text-[10px] font-black uppercase tracking-widest text-gray-500 dark:text-gray-400 hover:bg-white dark:hover:bg-gray-800 transition disabled:opacity-50"
							>
								Clear
							</button>
							<button
								type="button"
								onClick={handleBulkValidateIds}
								disabled={bulkValidatingIds || bulkGraduating || !selectedTermId}
								className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-black uppercase tracking-widest shadow-md transition disabled:opacity-50"
							>
								<IdCard className="h-4 w-4" />
								{bulkValidatingIds ? "Validating..." : "Validate Semester IDs"}
							</button>
							<button
								type="button"
								onClick={handleBulkGraduate}
								disabled={bulkGraduating || bulkValidatingIds}
								className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-black uppercase tracking-widest shadow-md transition disabled:opacity-50"
							>
								<GraduationCap className="h-4 w-4" />
								{bulkGraduating ? "Updating..." : "Mark as Graduated"}
							</button>
						</div>
					</div>
				)}
				<div className="overflow-x-auto">
					<table className="min-w-full divide-y divide-gray-50 dark:divide-gray-800 text-left">
						<thead>
							<tr className="bg-gray-50/50 dark:bg-gray-800/50">
								<th className="px-4 py-3.5 w-10">
									<input
										type="checkbox"
										checked={allVisibleSelected}
										onChange={toggleSelectAllVisible}
										aria-label="Select all visible students"
										className="w-4 h-4 rounded border-gray-300 dark:border-gray-600 text-primary-900 focus:ring-primary-900/30 dark:bg-gray-800 cursor-pointer"
									/>
								</th>
								<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Identity</th>
								<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Course</th>
								<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Student ID</th>
								<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Completion</th>
								<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Status</th>
								<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500 text-right w-20">Action</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-gray-50 dark:divide-gray-800 bg-white dark:bg-gray-900">
							{loadError ? (
								<tr>
									<td colSpan={7} className="px-6 py-10">
										<div className="flex items-center gap-3 justify-center text-red-600 dark:text-red-400">
											<AlertTriangle size={20} />
											<p className="text-sm font-bold">{loadError}</p>
										</div>
									</td>
								</tr>
							) : loading ? (
								<tr>
									<td colSpan={7} className="px-6 py-10 text-center">
										<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Loading Students...</p>
									</td>
								</tr>
							) : students.length === 0 ? (
								<tr>
									<td colSpan={7} className="px-6 py-16 text-center">
										<div className="flex flex-col items-center gap-4">
											<div className="p-5 rounded-full bg-gray-50 dark:bg-gray-800 text-gray-300 dark:text-gray-600">
												<Search size={36} />
											</div>
											<p className="text-base font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">No results found</p>
											<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">There are no students to display</p>
										</div>
									</td>
								</tr>
							) : paginatedStudents.map((student, idx) => (
								<tr 
									key={student.id} 
									onClick={() => navigate(`/admin/students/${student.id}`)}
									className="group hover:bg-primary-50/30 dark:hover:bg-primary-900/5 transition-colors cursor-pointer"
								>
									<td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
										<input
											type="checkbox"
											checked={selectedStudentIds.includes(student.id)}
											onChange={() => toggleSelected(student.id)}
											aria-label={`Select ${student.profile.firstName} ${student.profile.lastName}`.trim()}
											className="w-4 h-4 rounded border-gray-300 dark:border-gray-600 text-primary-900 focus:ring-primary-900/30 dark:bg-gray-800 cursor-pointer"
										/>
									</td>
									<td className="whitespace-nowrap px-4 py-3">
										<div className="flex items-center gap-3">
											<div className="h-9 w-9 shrink-0 rounded-lg bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-500 dark:text-gray-400 font-black text-xs group-hover:bg-primary-900 dark:group-hover:bg-primary-400 group-hover:text-white dark:group-hover:text-black transition-all duration-300 shadow-sm">
												{student.profile.firstName?.[0]}{student.profile.lastName?.[0]}
											</div>
											<div className="space-y-0.5">
												<p className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight leading-tight">
													{student.profile.firstName} {student.profile.lastName}
												</p>
												<div className="flex flex-wrap items-center gap-1.5">
													{student.profile.accountNeedsClaim && (
														<span
															title="This record has no online account yet. The student must claim it through Apply / Register as Student."
															className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700"
														>
															No Online Account
														</span>
													)}
													{student.profile.accountClaimed && (
														<span
															title="The student confirmed this existing record through self-registration and is awaiting SAS verification."
															className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-violet-50 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-800"
														>
															Self-Claimed
														</span>
													)}
													{student.profile.enrollmentStatus === 'PENDING_ID_VALIDATION' ? (
												<span
													title={student.profile.enrollmentReason || undefined}
													className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800"
												>
													Pending ID Validation
												</span>
											) : student.profile.enrollmentStatus === 'NOT_ENROLLED' ? (
														<span
															title={student.profile.enrollmentReason || undefined}
															className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
														>
															Not Enrolled
														</span>
													) : student.profile.enrollmentStatus === 'NO_RECORD' ? (
														<span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 border border-gray-200 dark:border-gray-700">
															No Enrollment Record
														</span>
													) : (
														<span className="text-[9px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
															{student.profile.enrollmentType}
														</span>
													)}
													{student.profile.goodMoralStatus && (
														<span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider border ${
															GOOD_MORAL_BADGES[student.profile.goodMoralStatus]?.badge || "bg-gray-50 text-gray-600 border-gray-200"
														}`}>
															{GOOD_MORAL_BADGES[student.profile.goodMoralStatus]?.label || student.profile.goodMoralStatus}
														</span>
													)}
													{student.profile.disciplinaryStanding && student.profile.disciplinaryStanding !== "Clean Record" && (
														<span className={`text-[9px] font-bold uppercase tracking-wider ${
															DISCIPLINARY_BADGES[student.profile.disciplinaryStanding]?.badge || "text-gray-500"
														}`}>
															• {student.profile.disciplinaryStanding}
														</span>
													)}
													{student.memberships.length > 0 ? (
														student.memberships.map((membership) => (
															<span
																key={`${membership.orgCode}-${membership.status || "ACTIVE"}`}
																title={`${membership.orgName}${membership.role ? ` · ${membership.role}` : ""}${membership.status && membership.status !== "ACTIVE" ? ` · ${membership.status}` : ""}`}
																className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800"
															>
																{membership.orgCode}
															</span>
														))
													) : student.profile.orgAffiliation && student.profile.orgAffiliation !== "None" ? (
														<span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
															{student.profile.orgAffiliation}
														</span>
													) : null}
												</div>
											</div>
										</div>
									</td>
									<td className="whitespace-nowrap px-4 py-3">
										<span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-gray-50 dark:bg-gray-800 text-[10px] font-bold text-gray-600 dark:text-gray-400 border border-gray-100 dark:border-gray-700">
											{student.profile.course || "N/A"}
										</span>
									</td>
									<td className="whitespace-nowrap px-4 py-3">
										<span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-gray-50 dark:bg-gray-800 text-[10px] font-bold text-gray-600 dark:text-gray-400 border border-gray-100 dark:border-gray-700 font-mono">
											{student.studentId}
										</span>
									</td>
									<td className="whitespace-nowrap px-4 py-3">
										<button
											type="button"
											onClick={(e) => {
												e.stopPropagation();
												setBreakdownStudent(student);
											}}
											className="group/prog flex items-center gap-2 p-1 -m-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition cursor-pointer text-left"
											title="Click to view detailed itemized breakdown"
										>
											<div className="w-16 bg-gray-100 dark:bg-gray-800 h-1.5 rounded-full overflow-hidden shrink-0">
												<div
													className={`h-full rounded-full transition-all duration-700 ${student.blockingViolationCount > 0 ? 'bg-red-500' :
														student.isFullyCleared ? 'bg-green-500' :
															student.progress > 50 ? 'bg-amber-500' : 'bg-red-500'
														}`}
													style={{ width: `${student.progress}%` }}
												/>
											</div>
											<div className="flex flex-col leading-tight">
												<span className={`text-[11px] font-black uppercase tracking-wider ${student.blockingViolationCount > 0 ? 'text-red-600 dark:text-red-400' :
													student.isFullyCleared ? 'text-green-600 dark:text-green-400' :
														student.progress > 50 ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400'
													}`}>
													{student.progress}%
												</span>
												<span className="text-[8px] font-bold uppercase tracking-wider text-gray-400 group-hover/prog:text-primary-900 dark:group-hover/prog:text-primary-400">
													{student.blockingViolationCount > 0
														? 'Blocked by violation'
														: student.isFullyCleared
															? 'For Signing'
															: `${student.clearedRequirements || 0}/${student.totalRequirements || 0} Cleared`}
												</span>
											</div>
										</button>
									</td>
									<td className="whitespace-nowrap px-4 py-3">
										<span
											className={`inline-flex rounded-lg px-2.5 py-1 text-[10px] font-black uppercase tracking-widest ring-1 ring-inset ${statusClass[student.profile.status || ""] || "bg-gray-50 text-gray-700 dark:text-gray-300 ring-gray-600/20 dark:ring-gray-400/20"
												}`}
										>
											{student.profile.status}
										</span>
									</td>
									<td className="whitespace-nowrap px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
										<div className="relative inline-block text-left">
											<button
												type="button"
												onClick={(e) => {
													e.stopPropagation();
													setOpenActionMenuId((prev) => (prev === student.id ? null : student.id));
												}}
												aria-label={`Actions for ${student.profile.firstName || ""} ${student.profile.lastName || ""}`.trim()}
												aria-expanded={openActionMenuId === student.id}
												aria-haspopup="menu"
												className="inline-flex items-center justify-center h-8 w-8 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:border-primary-900 dark:hover:border-primary-400 hover:text-primary-900 dark:hover:text-primary-400 transition-colors cursor-pointer"
											>
												<MoreHorizontal className="h-4 w-4" />
											</button>

											{openActionMenuId === student.id && (
												<div
													role="menu"
													className={`absolute right-0 w-44 rounded-lg bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 shadow-xl py-1.5 z-30 ${
														paginatedStudents.length > 2 && idx >= paginatedStudents.length - 2
															? "bottom-full mb-1.5"
															: "top-full mt-1.5"
													}`}
												>
													{student.profile.status === "Pending" && (
														<button
															type="button"
															role="menuitem"
															onClick={(e) => {
																setOpenActionMenuId(null);
																handleOpenVerifyModal(e, student);
															}}
															className="w-full flex items-center gap-2.5 px-3.5 py-2 text-left text-xs font-bold text-green-700 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-900/20 transition-colors cursor-pointer"
														>
															<ShieldCheck className="h-4 w-4 shrink-0" />
															<span>Verify ID</span>
														</button>
													)}
													<button
														type="button"
														role="menuitem"
														onClick={() => {
															setOpenActionMenuId(null);
															navigate(`/admin/students/${student.id}`);
														}}
														className="w-full flex items-center gap-2.5 px-3.5 py-2 text-left text-xs font-bold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors cursor-pointer"
													>
														<Edit className="h-4 w-4 shrink-0" />
														<span>Manage</span>
													</button>
													<button
														type="button"
														role="menuitem"
														onClick={(e) => {
															setOpenActionMenuId(null);
															openDeleteModal(e, student);
														}}
														className="w-full flex items-center gap-2.5 px-3.5 py-2 text-left text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors cursor-pointer"
													>
														<Trash2 className="h-4 w-4 shrink-0" />
														<span>Delete</span>
													</button>
												</div>
											)}
										</div>
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
				<TablePagination page={page} totalPages={totalPages} totalItems={totalItems} pageSize={pageSize} onPageChange={setPage} />
			</Card>

			{/* Shared Enrollment Wizard */}
			<ManualEnrollmentWizard 
				show={showAddModal} 
				onClose={() => setShowAddModal(false)} 
				onComplete={fetchStudents}
			/>

			{/* Itemized Requirements Breakdown Modal */}
			{breakdownStudent && (
				<RequirementBreakdownModal
					show={Boolean(breakdownStudent)}
					onClose={() => setBreakdownStudent(null)}
					studentName={`${breakdownStudent.profile.firstName} ${breakdownStudent.profile.lastName}`.trim() || breakdownStudent.studentId}
					schoolId={breakdownStudent.profile.schoolId}
					course={breakdownStudent.profile.course}
					requirements={breakdownStudent.requirements}
					progress={breakdownStudent.progress}
					onViewProfile={() => {
						navigate(`/admin/students/${breakdownStudent.id}`);
						setBreakdownStudent(null);
					}}
				/>
			)}

			{/* Carry Over Last Semester Confirmation Modal */}
			<CarryOverSemesterModal
				show={showCarryOverModal}
				onClose={() => setShowCarryOverModal(false)}
				onConfirm={handleCarryOverPreviousSemester}
				termLabel={selectedTermLabel}
				isLoading={carryingOver}
			/>

			{/* Physically Verify Student ID Modal */}
			{verifyingStudent && (
				<VerifyStudentIdModal
					show={Boolean(verifyingStudent)}
					onClose={() => setVerifyingStudent(null)}
					studentName={`${verifyingStudent.profile.firstName} ${verifyingStudent.profile.lastName}`.trim() || verifyingStudent.studentId}
					schoolId={verifyingStudent.profile.schoolId}
					course={verifyingStudent.profile.course}
					yearLevel={verifyingStudent.profile.year}
					section={verifyingStudent.profile.section}
					campus={verifyingStudent.profile.campus}
					isLoading={isVerifying}
					onConfirm={handleConfirmVerify}
				/>
			)}

			{/* Two-Step Student Deletion Confirmation Modal */}
			<CustomModal
				show={!!studentToDelete}
				onClose={closeDeleteModal}
				title={deleteStep === 1 ? "Delete Student Record?" : "Final Confirmation"}
				subtitle={deleteStep === 1 ? "Step 1 of 2: Confirm Intent" : "Step 2 of 2: Type to Verify"}
				icon={Trash2}
				iconColor="text-red-600 dark:text-red-400"
				maxWidth="max-w-md"
			>
				{studentToDelete && (
					<div className="space-y-6 text-left">
						{deleteStep === 1 ? (
							<>
								<div className="p-4 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-100 dark:border-red-900/50">
									<p className="text-sm font-semibold text-red-900 dark:text-red-200">
										Are you sure you want to permanently delete this student?
									</p>
									<div className="mt-3 space-y-1.5 text-xs text-red-800/90 dark:text-red-300">
										<p>
											<span className="font-bold">Student Name:</span>{" "}
											{`${studentToDelete.profile.firstName} ${studentToDelete.profile.lastName}`.trim() || "—"}
										</p>
										<p>
											<span className="font-bold">Student ID:</span> {studentToDelete.profile.schoolId || studentToDelete.studentId}
										</p>
										<p>
											<span className="font-bold">Program / Year:</span> {studentToDelete.profile.course || "—"} {studentToDelete.profile.year ? `(${studentToDelete.profile.year})` : ""}
										</p>
										<p>
											<span className="font-bold">Status:</span> {studentToDelete.profile.status}
										</p>
									</div>
								</div>
								<p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
									This permanently removes the student&apos;s record, clearance requirements, and organization memberships.
								</p>
								<div className="flex justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-800">
									<Button color="gray" onClick={closeDeleteModal}>
										Cancel
									</Button>
									<Button
										color="failure"
										onClick={handleDeleteConfirm}
										className="font-bold"
									>
										Confirm
									</Button>
								</div>
							</>
						) : (
							<>
								<div className="p-4 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50">
									<p className="text-xs font-bold text-amber-900 dark:text-amber-200 uppercase tracking-wider mb-2">
										Permanent Action Required
									</p>
									<p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
										To prevent accidental deletion of{" "}
										<span className="font-bold font-mono">
											&quot;{`${studentToDelete.profile.firstName} ${studentToDelete.profile.lastName}`.trim() || studentToDelete.studentId}&quot;
										</span>
										, please type <span className="font-black text-red-600 dark:text-red-400 uppercase font-mono">DELETE</span> below to proceed.
									</p>
								</div>
								<div>
									<label className="block text-[10px] font-black uppercase tracking-widest text-gray-500 dark:text-gray-400 mb-2">
										Verification Input
									</label>
									<input
										type="text"
										value={deleteConfirmText}
										onChange={(e) => setDeleteConfirmText(e.target.value)}
										placeholder='Type "DELETE" here'
										autoFocus
										className="w-full px-4 py-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm font-bold text-gray-900 dark:text-gray-100 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-red-500 uppercase tracking-widest"
									/>
								</div>
								<div className="flex justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-800">
									<Button color="gray" onClick={closeDeleteModal} disabled={isDeleting}>
										Cancel
									</Button>
									<Button
										color="failure"
										disabled={deleteConfirmText.trim() !== "DELETE" || isDeleting}
										onClick={handleDeleteConfirm}
										className="font-bold"
									>
										{isDeleting ? "Deleting..." : "Permanently Delete"}
									</Button>
								</div>
							</>
						)}
					</div>
				)}
			</CustomModal>
		</div>
	);
};

export default StudentManagement;
