import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { 
    ChevronLeft, 
    User, 
    BookOpen, 
    Calendar as CalendarIcon, 
    IdCard,
    Save,
    X,
    Edit3,
    CheckCircle2,
    Clock,
    Activity,
    ShieldAlert,
    ShieldCheck,
    ScrollText,
    Users,
    CalendarCheck,
    Building2,
    Download,
    Mail,
    AlertCircle
} from "lucide-react";
import { api, type ViolationRecord, type StudentAttendanceRecord, type StudentDetailResponse, type StudentOfficeHoldRecord } from "../../services/api";
import { Card, Badge, TextInput, Select } from "flowbite-react";
import { COURSE_NAMES } from "../../constants/courses";
import { useAcademicConfig } from "../../hooks/useAcademicConfig";
import { useToast } from "../../context/ToastContext";
import CustomModal from "../../components/shared/CustomModal";
import VerifyStudentIdModal from "../../components/shared/VerifyStudentIdModal";

interface Requirement {
    id: string;
    name: string;
    status: 'Checked' | 'Pending';
}

interface OrgMembership {
    id: string;
    orgCode: string;
    orgName: string;
    role: string;
}

const GOOD_MORAL_STATUS: Record<string, { label: string; text: string; bg: string; border: string }> = {
    ELIGIBLE: { label: "Eligible", text: "text-green-600 dark:text-green-400", bg: "bg-green-50 dark:bg-green-900/20", border: "border-green-100 dark:border-green-900/30" },
    REQUIRES_INTERVIEW: { label: "Requires Interview", text: "text-amber-600 dark:text-amber-400", bg: "bg-amber-50 dark:bg-amber-900/20", border: "border-amber-100 dark:border-amber-900/30" },
    IN_SETTLEMENT: { label: "In Settlement", text: "text-violet-600 dark:text-violet-400", bg: "bg-violet-50 dark:bg-violet-900/20", border: "border-violet-100 dark:border-violet-900/30" },
    DISQUALIFIED: { label: "Disqualified", text: "text-red-600 dark:text-red-400", bg: "bg-red-50 dark:bg-red-900/20", border: "border-red-100 dark:border-red-900/30" },
};

const SEVERITY_BADGE: Record<string, string> = {
    MINOR: "bg-gray-50 dark:bg-gray-800 text-gray-500 dark:text-gray-400 border border-gray-100 dark:border-gray-700",
    MODERATE: "bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 border border-amber-100 dark:border-amber-900/30",
    MAJOR: "bg-orange-50 dark:bg-orange-900/20 text-orange-600 dark:text-orange-400 border border-orange-100 dark:border-orange-900/30",
    GRAVE: "bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 border border-red-100 dark:border-red-900/30",
};

const VIOLATION_STATUS_BADGE: Record<string, string> = {
    UNDER_INVESTIGATION: "bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 border border-amber-100 dark:border-amber-900/30",
    ACTIVE_RECORD: "bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 border border-red-100 dark:border-red-900/30",
    RESOLVED: "bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 border border-green-100 dark:border-green-900/30",
    DISMISSED: "bg-gray-50 dark:bg-gray-800 text-gray-500 dark:text-gray-400 border border-gray-100 dark:border-gray-700",
    EXPUNGED: "bg-violet-50 dark:bg-violet-900/20 text-violet-600 dark:text-violet-400 border border-violet-100 dark:border-violet-900/30",
};

const ATTENDANCE_BADGE: Record<string, string> = {
    PRESENT: "bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 border border-green-100 dark:border-green-900/30",
    LATE: "bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 border border-amber-100 dark:border-amber-900/30",
    EXCUSED: "bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/30",
    ABSENT: "bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 border border-red-100 dark:border-red-900/30",
};

const ROLE_BADGE: Record<string, string> = {
    PRESIDENT: "bg-violet-50 dark:bg-violet-900/20 text-violet-600 dark:text-violet-400 border border-violet-100 dark:border-violet-900/30",
    OFFICER: "bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/30",
    MEMBER: "bg-gray-50 dark:bg-gray-800 text-gray-500 dark:text-gray-400 border border-gray-100 dark:border-gray-700",
};

function formatTerm(term: string): string {
    const map: Record<string, string> = {
        FIRST_SEMESTER: "1st Sem",
        SECOND_SEMESTER: "2nd Sem",
        SUMMER: "Summer",
    };
    return map[term] || term;
}

function statusLabel(status: string): string {
    const map: Record<string, string> = {
        ACTIVE: "Active",
        DROPPED: "Dropped",
        GRADUATED: "Graduated",
        ON_LEAVE: "On Leave",
    };
    return map[status] || status;
}

const StudentDetail: React.FC = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const toast = useToast();
    const { activePrograms, activeSections, activeYearLevels } = useAcademicConfig();

    const [isEditing, setIsEditing] = useState(false);
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [downloading, setDownloading] = useState(false);
    const [slipError, setSlipError] = useState<string | null>(null);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const [student, setStudent] = useState<any>(null);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const [formData, setFormData] = useState<any>({});
    const [requirements, setRequirements] = useState<Requirement[]>([]);
    const [violations, setViolations] = useState<ViolationRecord[]>([]);
    const [officeHolds, setOfficeHolds] = useState<StudentOfficeHoldRecord[]>([]);
    const [goodMoral, setGoodMoral] = useState<StudentDetailResponse["goodMoralEvaluation"] | null>(null);
    const [attendance, setAttendance] = useState<StudentAttendanceRecord[]>([]);
    const [showEvalSummary, setShowEvalSummary] = useState(false);
    const [showVerifyModal, setShowVerifyModal] = useState(false);
    const [isVerifying, setIsVerifying] = useState(false);
    const [organizations, setOrganizations] = useState<OrgMembership[]>([]);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [activeSemester, setActiveSemester] = useState<string>("");
    const [termsList, setTermsList] = useState<Array<{ id: string; academicYear: string; term: string; isActive: boolean }>>([]);
    const [selectedTermId, setSelectedTermId] = useState<string>("");
    const [enrollmentState, setEnrollmentState] = useState<StudentDetailResponse['enrollment']>(null);
    const [refreshKey, setRefreshKey] = useState(0);
    const [showEnrollmentModal, setShowEnrollmentModal] = useState(false);
    const [enrollmentAction, setEnrollmentAction] = useState(true);
    const [enrollmentReason, setEnrollmentReason] = useState("");
    const [savingEnrollment, setSavingEnrollment] = useState(false);
    const [validatingSemesterId, setValidatingSemesterId] = useState(false);
    // Canonical clearance values from the API; used for every displayed metric.
    const [clearance, setClearance] = useState<{
        progress: number;
        isFullyCleared: boolean;
        blockingViolationCount: number;
        blockingOfficeHoldCount: number;
        total: number;
        cleared: number;
    } | null>(null);

    useEffect(() => {
        api.terms.getAll()
            .then((terms) => {
                setTermsList(terms);
                const active = terms.find((t) => t.isActive);
                if (active) {
                    setActiveSemester(formatTerm(active.term));
                    setSelectedTermId(active.id);
                }
            })
            .catch(() => { /* non-critical */ });
    }, []);

    useEffect(() => {
        document.title = 'Student Profile | OSAS';
        return () => { document.title = 'OSAS — OMSU Student Affairs and Services'; };
    }, []);

    useEffect(() => {
        const loadStudentData = async () => {
            if (!id) return;
            setLoadError(null);
            try {
                const liveData = await api.students.getById(id, selectedTermId || undefined);
                if (!liveData) {
                    setLoadError("Student record not found.");
                    return;
                }
                const studentObj = {
                    id: liveData.id,
                    loginId: liveData.loginId,
                    studentId: liveData.studentId || liveData.loginId,
                    role: "Student",
                    profile: {
                        firstName: liveData.firstName || "",
                        lastName: liveData.lastName || "",
                        email: liveData.email ?? null,
                        schoolId: liveData.studentId || liveData.loginId,
                        createdAt: liveData.createdAt,
                        course: liveData.course || "BSIT",
                        department: liveData.department || "General Academic",
                        year: liveData.year || "1st Year",
                        section: liveData.section || "A",
                        campus: liveData.campus || "Mamburao",
                        status: liveData.status || "Active",
                        bio: liveData.bio,
                    },
                };
                setStudent(studentObj);
                setFormData({
                    firstName: liveData.firstName || "",
                    lastName: liveData.lastName || "",
                    email: liveData.email || "",
                    schoolId: liveData.studentId || liveData.loginId,
                    course: liveData.course || "BSIT",
                    status: liveData.status || "ACTIVE",
                    campus: liveData.campus || "",
                    department: liveData.department || "",
                    yearLevel: liveData.year || "",
                    section: liveData.section || "",
                    bio: liveData.bio || "",
                });

                setRequirements(
                    (liveData.requirements ?? []).map((r) => ({
                        id: r.id,
                        name: r.name,
                        status: r.status === 'CLEARED' ? ('Checked' as const) : ('Pending' as const),
                    }))
                );

                setOrganizations(
                    (liveData.organizations ?? []).map((o, idx) => ({
                        id: `org_${idx}`,
                        orgCode: o.orgCode,
                        orgName: o.orgName,
                        role: o.role || 'MEMBER',
                    }))
                );

                setViolations(liveData.violations ?? []);
                setOfficeHolds(liveData.officeHolds ?? []);
                setEnrollmentState(liveData.enrollment ?? null);
                setGoodMoral(liveData.goodMoralEvaluation ?? null);
                setClearance({
                    progress: liveData.progress ?? 0,
                    isFullyCleared: !!liveData.isFullyCleared,
                    blockingViolationCount: liveData.blockingViolationCount ?? 0,
                    blockingOfficeHoldCount: liveData.blockingOfficeHoldCount ?? 0,
                    total: liveData.totalRequirements ?? (liveData.requirements?.length ?? 0),
                    cleared: liveData.clearedRequirements ?? 0,
                });

                api.students.getAttendance(id)
                    .then(setAttendance)
                    .catch(() => { /* Attendance log is display-only; ignore failures. */ });
            } catch (err) {
                setLoadError(err instanceof Error ? err.message : "Could not load this student's record.");
            }
        };

        loadStudentData();
    }, [id, selectedTermId, refreshKey]);

    const openEnrollmentModal = (nextEnrolled: boolean) => {
        setEnrollmentAction(nextEnrolled);
        setEnrollmentReason("");
        setShowEnrollmentModal(true);
    };

    const handleValidateSemesterId = async () => {
        if (!selectedTermId || !student?.id) return;
        setValidatingSemesterId(true);
        try {
            await api.terms.validateSemesterId(selectedTermId, student.id);
            toast.success(
                "Semester ID Validated",
                "The student is now approved for this semester. Clearance requirements are ready."
            );
            setRefreshKey((key) => key + 1);
        } catch (err) {
            toast.error(
                "Validation Failed",
                err instanceof Error ? err.message : "Could not validate the student ID for this semester."
            );
        } finally {
            setValidatingSemesterId(false);
        }
    };

    const handleSaveEnrollment = async () => {
        if (!selectedTermId || !student?.id) return;
        const reason = enrollmentReason.trim();
        if (!reason) {
            toast.error("Reason Required", "Explain why this enrollment decision is being made.");
            return;
        }
        setSavingEnrollment(true);
        try {
            await api.terms.updateEnrollment(selectedTermId, student.id, {
                isEnrolled: enrollmentAction,
                reason,
            });
            toast.success(
                enrollmentAction ? "Student Enrolled & ID Validated" : "Enrollment Removed",
                enrollmentAction ? "The student is approved for this semester and can now see its clearance requirements." : "The student is excluded from this semester's clearance lists."
            );
            setShowEnrollmentModal(false);
            setRefreshKey((key) => key + 1);
        } catch (err) {
            toast.error("Enrollment Update Failed", err instanceof Error ? err.message : "Could not update enrollment");
        } finally {
            setSavingEnrollment(false);
        }
    };


    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        setFormData((prev: any) => ({ ...prev, [name]: value }));
    };

    const toggleRequirement = async (reqId: string) => {
        if (!isEditing) return;
        const currentReq = requirements.find(r => r.id === reqId);
        const nextStatus = currentReq?.status === 'Checked' ? 'PENDING' : 'CLEARED';

        setRequirements(prev => prev.map(req => 
            req.id === reqId ? { ...req, status: req.status === 'Checked' ? 'Pending' : 'Checked' } : req
        ));

        if (student?.id) {
            try {
                await api.students.toggleRequirement(student.id, reqId, nextStatus);
                const refreshed = await api.students.getById(student.id, selectedTermId || undefined);
                setClearance({
                    progress: refreshed.progress ?? 0,
                    isFullyCleared: !!refreshed.isFullyCleared,
                    blockingViolationCount: refreshed.blockingViolationCount ?? 0,
                    blockingOfficeHoldCount: refreshed.blockingOfficeHoldCount ?? 0,
                    total: refreshed.totalRequirements ?? (refreshed.requirements?.length ?? 0),
                    cleared: refreshed.clearedRequirements ?? 0,
                });
            } catch (err) {
                console.warn("Requirement toggle API call failed:", err);
                return;
            }
        }
        toast.success("Requirement Updated", currentReq?.name ?? "Status changed");
    };

    const overallClearance = clearance?.isFullyCleared ? 'CLEARED' : 'PENDING';
    const semesterApprovalStatus = enrollmentState?.approvalStatus ?? null;
    const isSemesterApproved = semesterApprovalStatus === 'APPROVED';
    const isSemesterIdPending = semesterApprovalStatus === 'PENDING_ID_VALIDATION';
    const hasSemesterRecord = semesterApprovalStatus !== null;
    const isFullyCleared = clearance?.isFullyCleared ?? false;
    const blockingViolationCount = clearance?.blockingViolationCount ?? 0;
    const blockingOfficeHoldCount = clearance?.blockingOfficeHoldCount ?? 0;
    const blockerSummary = [
        blockingViolationCount > 0 ? `${blockingViolationCount} active violation${blockingViolationCount === 1 ? "" : "s"}` : "",
        blockingOfficeHoldCount > 0 ? `${blockingOfficeHoldCount} active office hold${blockingOfficeHoldCount === 1 ? "" : "s"}` : "",
    ].filter(Boolean).join(" and ");
    const clearedCount = clearance?.cleared ?? 0;
    const totalCount = clearance?.total ?? 0;
    const clearanceProgress = clearance?.progress ?? 0;

    const handleSave = async () => {
        let passwordToSend: string | undefined;
        if (newPassword || confirmPassword) {
            if (newPassword.length < 6) {
                toast.error("Invalid Password", "New password must be at least 6 characters.");
                return;
            }
            if (newPassword !== confirmPassword) {
                toast.error("Passwords Do Not Match", "Please confirm the new password exactly.");
                return;
            }
            passwordToSend = newPassword;
        }
        if (student?.id) {
            try {
                await api.students.update(student.id, {
                    firstName: formData.firstName,
                    lastName: formData.lastName,
                    email: formData.email,
                    course: formData.course,
                    status: formData.status,
                    campus: formData.campus || undefined,
                    department: formData.department || undefined,
                    yearLevel: formData.yearLevel || undefined,
                    section: formData.section || undefined,
                    bio: formData.bio || undefined,
                    ...(passwordToSend ? { password: passwordToSend } : {}),
                });
                if (passwordToSend) {
                    toast.success("Password Reset", `Login for ${formData.schoolId} is now ${formData.schoolId} / ${passwordToSend}`);
                }
                toast.success("Student Updated", `${formData.firstName} ${formData.lastName}`);
            } catch (err) {
                console.warn("Student update API call failed:", err);
                return;
            }
        }

        setStudent({
            ...student,
            profile: {
                ...student.profile,
                firstName: formData.firstName,
                lastName: formData.lastName,
                email: formData.email,
                course: formData.course,
                status: formData.status,
                schoolId: formData.schoolId,
                campus: formData.campus,
                department: formData.department,
                year: formData.yearLevel,
                section: formData.section,
                bio: formData.bio,
            }
        });
        setNewPassword("");
        setConfirmPassword("");
        setIsEditing(false);
    };

    const handleConfirmVerify = async () => {
        if (!student?.id) return;
        setIsVerifying(true);
        try {
            await api.students.verifyAccount(student.id);
            const fullName = `${formData.firstName} ${formData.lastName}`.trim() || formData.schoolId;
            toast.success("Account Approved", `${fullName} is now verified and active.`);
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            setFormData((prev: any) => ({ ...prev, status: 'ACTIVE' }));
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            setStudent((prev: any) => prev ? {
                ...prev,
                profile: { ...prev.profile, status: 'ACTIVE' }
            } : null);
            setShowVerifyModal(false);
        } catch (err) {
            toast.error("Verification Failed", err instanceof Error ? err.message : "Could not verify account");
        } finally {
            setIsVerifying(false);
        }
    };

    const handleDownloadSlip = async () => {
        const studentId = student?.loginId || student?.studentId;
        if (!studentId) return;
        setSlipError(null);
        setDownloading(true);
        try {
            await api.students.downloadClearanceSlip(studentId);
        } catch (err) {
            setSlipError(err instanceof Error ? err.message : "Download failed");
        } finally {
            setDownloading(false);
        }
    };

    const handleCancel = async () => {
        setNewPassword("");
        setConfirmPassword("");
        setFormData({
            firstName: student.profile.firstName || "",
            lastName: student.profile.lastName || "",
            schoolId: student.profile.schoolId || student.loginId || "",
            course: student.profile.course || "",
            status: student.profile.status || "ACTIVE",
            campus: student.profile.campus || "",
            department: student.profile.department || "",
            yearLevel: student.profile.year || "",
            section: student.profile.section || "",
            bio: student.profile.bio || "",
        });
        
        setRequirements([]);
        setOrganizations([]);
        if (student?.id) {
            try {
                const liveData = await api.students.getById(student.id, selectedTermId || undefined);
                if (liveData) {
                    setRequirements(
                        (liveData.requirements ?? []).map((r) => ({
                            id: r.id,
                            name: r.name,
                            status: r.status === 'CLEARED' ? ('Checked' as const) : ('Pending' as const),
                        }))
                    );
                    setOrganizations(
                        (liveData.organizations ?? []).map((o, idx) => ({
                            id: `org_${idx}`,
                            orgCode: o.orgCode,
                            orgName: o.orgName,
                            role: o.role || 'MEMBER',
                        }))
                    );
                    setViolations(liveData.violations ?? []);
                    setOfficeHolds(liveData.officeHolds ?? []);
                    setGoodMoral(liveData.goodMoralEvaluation ?? null);
                }
            } catch {
                // Keep the current lists if the refresh fails.
            }
        }
        
        setIsEditing(false);
    };

    if (loadError) {
        return (
            <div className="flex flex-col items-center justify-center gap-6 min-h-[400px]">
                <div className="p-6 rounded-full bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400">
                    <ShieldAlert size={40} />
                </div>
                <p className="text-sm font-bold text-red-600 dark:text-red-400 uppercase tracking-widest max-w-md text-center">
                    {loadError}
                </p>
                <button
                    onClick={() => navigate("/admin/students")}
                    className="px-8 py-3 rounded-lg bg-primary-900 hover:bg-black text-white text-[10px] font-black uppercase tracking-widest transition-colors"
                >
                    Back to Student Directory
                </button>
            </div>
        );
    }

    if (!student) {
        return (
            <div className="flex items-center justify-center min-h-[400px]">
                <p className="text-gray-500 font-bold uppercase tracking-widest text-sm">Loading Student Record...</p>
            </div>
        );
    }

    // Custom circular checkbox for edit mode
    const CustomCheck = ({ checked, onChange }: { checked: boolean; onChange: () => void }) => (
        <button
            type="button"
            onClick={onChange}
            disabled={!isEditing}
            aria-pressed={checked}
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-all duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary-900 focus:ring-offset-2 cursor-pointer ${
                checked ? 'border-primary-900 bg-primary-900 text-white' : 'border-gray-300 dark:border-gray-600 bg-transparent text-transparent'
            } ${!isEditing ? 'opacity-50 cursor-not-allowed' : ''}`}
        >
            <CheckCircle2 size={14} />
        </button>
    );

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-32 max-w-5xl mx-auto">
            {/* Header Navigation */}
            <div className="flex items-center gap-4">
                <button
                    onClick={() => navigate("/admin/students")}
                    className="p-3 rounded-lg bg-white dark:bg-gray-900 text-gray-500 hover:text-primary-900 dark:hover:text-primary-400 transition-colors shadow-sm border border-gray-100 dark:border-gray-800"
                >
                    <ChevronLeft size={20} />
                </button>
                <h1 className="text-2xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Student Profile</h1>
                <div className="flex items-center gap-3 ml-auto">
                    {termsList.length > 0 && (
                        <Select
                            value={selectedTermId}
                            onChange={(e) => setSelectedTermId(e.target.value)}
                            className="w-56 [&>div>select]:rounded-lg [&>div>select]:border-gray-100 [&>div>select]:bg-white dark:[&>div>select]:bg-gray-900 [&>div>select]:text-xs [&>div>select]:font-bold [&>div>select]:uppercase [&>div>select]:tracking-widest"
                        >
                            {termsList.map((t) => (
                                <option key={t.id} value={t.id}>
                                    {t.academicYear} {formatTerm(t.term)}{t.isActive ? ' (Active)' : ''}
                                </option>
                            ))}
                        </Select>
                    )}
                </div>
                </div>

            {/* Profile Hero Section */}
            <div className="relative group overflow-hidden bg-white dark:bg-gray-900 rounded-xl shadow-sm border border-gray-100 dark:border-gray-800 p-8 md:p-12">
                <div className="absolute top-0 right-0 p-12 opacity-[0.03] dark:opacity-[0.05] pointer-events-none text-gray-900 dark:text-white">
                    <User size={180} />
                </div>
                
                <div className="relative flex flex-col md:flex-row items-center md:items-start gap-8 md:gap-12">
                    <div className="h-32 w-32 md:h-40 md:w-40 rounded-xl bg-linear-to-br from-primary-600 to-primary-900 text-white flex items-center justify-center font-black text-4xl shadow-2xl shadow-primary-900/20 ring-8 ring-primary-50 dark:ring-primary-900/10">
                        {formData.firstName?.[0]}{formData.lastName?.[0]}
                    </div>
                    
                    <div className="flex-1 text-center md:text-left space-y-4">
                        <div className="space-y-1">
                            {isEditing ? (
                                <div className="flex flex-col md:flex-row gap-4 mb-4">
                                    <div className="flex-1 text-left">
                                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 block">First Name</label>
                                        <TextInput 
                                            name="firstName" 
                                            value={formData.firstName} 
                                            onChange={handleInputChange}
                                            className="font-black"
                                        />
                                    </div>
                                    <div className="flex-1 text-left">
                                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 block">Last Name</label>
                                        <TextInput 
                                            name="lastName" 
                                            value={formData.lastName} 
                                            onChange={handleInputChange}
                                            className="font-black"
                                        />
                                    </div>
                                </div>
                            ) : (
                                <h2 className="text-4xl md:text-5xl font-black text-gray-900 dark:text-white uppercase tracking-tighter leading-none">
                                    {formData.firstName} {formData.lastName}
                                </h2>
                            )}
                            
                            <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 pt-2">
                                <Badge color={formData.status === 'ACTIVE' ? 'success' : formData.status === 'Pending' ? 'warning' : 'failure'} className="rounded-full px-4 py-1.5 text-[10px] font-black uppercase tracking-widest">
                                    {formData.status === 'Pending' ? 'Pending Physical Verification' : statusLabel(formData.status)}
                                </Badge>
                                {student?.accountNeedsClaim && (
                                    <span
                                        title="This record has no online account yet. The student must claim it through Apply / Register as Student."
                                        className="inline-flex items-center rounded-full px-4 py-1.5 text-[10px] font-black uppercase tracking-widest bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700"
                                    >
                                        No Online Account
                                    </span>
                                )}
                                {student?.accountClaimed && (
                                    <span
                                        title="The student confirmed this existing record through self-registration and is awaiting SAS verification."
                                        className="inline-flex items-center rounded-full px-4 py-1.5 text-[10px] font-black uppercase tracking-widest bg-violet-50 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-800"
                                    >
                                        Self-Claimed Record
                                    </span>
                                )}
                                <Badge color={overallClearance === 'CLEARED' ? 'success' : 'warning'} className="rounded-full px-4 py-1.5 text-[10px] font-black uppercase tracking-widest border border-current">
                                    Overall: {overallClearance}
                                </Badge>
                                <span className="h-1 w-1 rounded-full bg-gray-300 dark:bg-gray-600" />
                                <span className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
                                    ID: {formData.schoolId}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="space-y-8">
                {/* Physical ID Verification Banner for Pending Self-Registered Students */}
                {formData.status === 'Pending' && (
                    <div className="p-6 md:p-8 rounded-xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-sm">
                        <div className="flex items-start gap-4">
                            <div className="p-3.5 rounded-lg bg-amber-100 dark:bg-amber-900/50 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5">
                                <ShieldAlert size={28} />
                            </div>
                            <div className="space-y-1">
                                <div className="flex items-center gap-2">
                                    <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full bg-amber-200/80 dark:bg-amber-900/80 text-amber-900 dark:text-amber-200">
                                        SAS Action Required
                                    </span>
                                </div>
                                <h4 className="text-xl font-black uppercase tracking-tight text-amber-950 dark:text-amber-100">
                                    Physical Student ID Verification Required
                                </h4>
                                <p className="text-xs font-medium text-amber-800 dark:text-amber-300 leading-relaxed max-w-2xl">
                                    This student applied online and is awaiting in-person verification. Inspect their physical Student ID card, verify that their name spelling, student number, and birthdate match institutional records, then click <strong>Approve & Activate</strong>.
                                </p>
                                {student.profile.bio && student.profile.bio.includes("Birthdate:") && (
                                    <div className="inline-block mt-2 px-3 py-1 rounded-lg bg-white dark:bg-gray-800 border border-amber-200 dark:border-amber-800 text-xs font-bold text-gray-800 dark:text-gray-200">
                                        {student.profile.bio}
                                    </div>
                                )}
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => setShowVerifyModal(true)}
                            className="shrink-0 w-full md:w-auto px-8 py-4 rounded-lg bg-green-600 hover:bg-green-700 text-white text-xs font-black uppercase tracking-widest shadow-xl shadow-green-600/25 transition-all flex items-center justify-center gap-2.5 cursor-pointer"
                        >
                            <ShieldCheck size={18} />
                            Approve & Activate Account
                        </button>
                    </div>
                )}

                {/* Semester Enrollment Banner */}
                {selectedTermId && enrollmentState ? (
                    <div className={`p-6 md:p-8 rounded-xl border flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-sm ${
                        isSemesterApproved
                            ? 'bg-green-50/80 dark:bg-green-950/20 border-green-200 dark:border-green-900/40'
                            : 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800/60'
                    }`}>
                        <div className="flex items-start gap-4">
                            <div className={`p-3.5 rounded-lg shrink-0 mt-0.5 ${
                                isSemesterApproved
                                    ? 'bg-green-100 dark:bg-green-900/50 text-green-600 dark:text-green-400'
                                    : 'bg-amber-100 dark:bg-amber-900/50 text-amber-600 dark:text-amber-400'
                            }`}>
                                {isSemesterApproved ? <CheckCircle2 size={26} /> : isSemesterIdPending ? <IdCard size={26} /> : <AlertCircle size={26} />}
                            </div>
                            <div className="space-y-1 text-left">
                                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-500 dark:text-gray-400">
                                    Semester Enrollment
                                </p>
                                <h4 className="text-xl font-black uppercase tracking-tight text-gray-900 dark:text-gray-100">
                                    {isSemesterApproved
                                        ? 'Approved for this semester'
                                        : isSemesterIdPending
                                            ? 'Pending ID validation'
                                            : hasSemesterRecord
                                                ? 'Not enrolled for this semester'
                                                : 'No semester enrollment record'}
                                </h4>
                                <p className="text-xs font-medium text-gray-600 dark:text-gray-400 leading-relaxed max-w-2xl">
                                    {isSemesterApproved
                                        ? 'This student\'s physical ID was validated for the selected term. They receive clearance requirements and appear in official counts.'
                                        : isSemesterIdPending
                                            ? 'This student is on the semester list but is not officially approved yet. Validate their physical student ID at the SAS office to create clearance requirements and include them in official counts.'
                                            : hasSemesterRecord
                                                ? 'This student is excluded from the selected term\'s clearance list and official counts. Re-importing the file will not re-enroll them automatically.'
                                                : 'Import the official enrollment list or enroll this student for the selected term first.'}
                                </p>
                                {isSemesterApproved && enrollmentState.idValidatedAt ? (
                                    <p className="text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest">
                                        ID validated {new Date(enrollmentState.idValidatedAt).toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })}
                                    </p>
                                ) : null}
                                {!isSemesterApproved && enrollmentState.statusReason ? (
                                    <p className="text-xs font-bold text-gray-700 dark:text-gray-300">
                                        Reason: {enrollmentState.statusReason}
                                    </p>
                                ) : null}
                                {!isSemesterIdPending && enrollmentState.decidedAt ? (
                                    <p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
                                        Decision recorded {new Date(enrollmentState.decidedAt).toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })}
                                    </p>
                                ) : null}
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                if (isSemesterApproved) {
                                    openEnrollmentModal(false);
                                } else if (isSemesterIdPending) {
                                    void handleValidateSemesterId();
                                } else {
                                    openEnrollmentModal(true);
                                }
                            }}
                            disabled={validatingSemesterId}
                            className={`shrink-0 w-full md:w-auto px-7 py-4 rounded-lg text-white text-xs font-black uppercase tracking-widest shadow-xl transition-all cursor-pointer disabled:opacity-50 ${
                                isSemesterApproved
                                    ? 'bg-amber-600 hover:bg-amber-700 shadow-amber-600/20'
                                    : 'bg-green-600 hover:bg-green-700 shadow-green-600/20'
                            }`}
                        >
                            {validatingSemesterId
                                ? 'Validating ID...'
                                : isSemesterApproved
                                    ? 'Mark Not Enrolled'
                                    : isSemesterIdPending
                                        ? 'Validate ID for This Semester'
                                        : 'Enroll for This Semester'}
                        </button>
                    </div>
                ) : null}

                {/* Good Moral Eligibility Banner */}
                {goodMoral ? (() => {
                    const gm = GOOD_MORAL_STATUS[goodMoral.status] ?? GOOD_MORAL_STATUS.REQUIRES_INTERVIEW;
                    return (
                        <div className={`rounded-xl border ${gm.border} ${gm.bg} p-6 md:p-8 relative overflow-hidden`}>
                            <div className="flex flex-col md:flex-row md:items-center gap-6">
                                <div className="p-4 rounded-lg bg-white/60 dark:bg-gray-900/40">
                                    <ShieldCheck className={gm.text} size={32} />
                                </div>
                                <div className="flex-1 text-left">
                                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">
                                        Good Moral Eligibility
                                    </p>
                                    <div className="flex flex-wrap items-center gap-3 mt-2">
                                        <h3 className={`text-2xl font-black uppercase tracking-tight ${gm.text}`}>
                                            {gm.label}
                                        </h3>
                                        <span className={`px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest border ${gm.border} ${gm.text}`}>
                                            {goodMoral.isEligible ? "Auto-approve path" : goodMoral.activeViolationsCount > 0 ? `${goodMoral.activeViolationsCount} active violation${goodMoral.activeViolationsCount > 1 ? "s" : ""}` : "Flagged"}
                                        </span>
                                    </div>
                                    <p className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest mt-2">
                                        {goodMoral.recommendedAction}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setShowEvalSummary(true)}
                                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg bg-gray-900 dark:bg-white text-white dark:text-gray-900 text-[10px] font-black uppercase tracking-widest hover:bg-black dark:hover:bg-gray-100 transition-colors shrink-0"
                                >
                                    <ScrollText size={16} />
                                    Generate Evaluation Summary
                                </button>
                            </div>
                        </div>
                    );
                })() : null}

                {/* Information Section */}
                <Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-6 rounded-xl">
                    <div className="flex items-center gap-3 mb-8">
                        <div className="p-2 rounded-lg bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
                            <IdCard size={20} />
                        </div>
                        <h3 className="text-lg font-black text-gray-900 dark:text-white uppercase tracking-tight">Official Information</h3>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
                        {[
                            { label: "Academic Program", value: formData.course, icon: BookOpen, name: "course", type: "select", options: activePrograms.map((program) => program.code) },
                            { label: "Campus", value: formData.campus ? `${formData.campus}` : "—", icon: Activity, name: "campus", type: "select", options: ["Mamburao"] },
                            { label: "Semester", value: activeSemester || "—", icon: CalendarIcon, name: "semester", readOnly: true },
                            { label: "College", value: formData.department || "—", icon: BookOpen, name: "department" },
                            { label: "Year Level", value: formData.yearLevel || "—", icon: User, name: "yearLevel", type: "select", options: activeYearLevels },
                            { label: "Section", value: formData.section || "—", icon: User, name: "section", type: "select", options: activeSections },
                            { label: "Student Number", value: formData.schoolId || "—", icon: IdCard, name: "schoolId", readOnly: true },
                            { label: "Account Email", value: formData.email || "—", icon: Mail, name: "email", type: "email" },
                            { label: "Account Created", value: student?.profile?.createdAt ? new Date(student.profile.createdAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : "—", icon: CalendarIcon, name: "registrationDate", readOnly: true },
                            { label: "Status", value: statusLabel(formData.status), icon: Activity, name: "status", type: "select", options: ["ACTIVE", "DROPPED", "GRADUATED", "ON_LEAVE"] },
                        ].map((field, idx) => (
                            <div key={idx} className="space-y-3 text-left">
                                <div className="flex items-center gap-2 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">
                                    <field.icon size={12} />
                                    {field.label}
                                </div>
                                {isEditing && !field.readOnly ? (
                                    field.type === "select" ? (
                                        <Select name={field.name} value={field.value} onChange={handleInputChange}>
                                            {field.options?.map(opt => (
                                                <option key={opt} value={opt}>
                                                    {field.name === "course"
                                                        ? `${activePrograms.find((program) => program.code === opt)?.name ?? COURSE_NAMES[opt] ?? opt} (${opt})`
                                                        : field.name === "status" ? statusLabel(opt) : opt}
                                                </option>
                                            ))}
                                        </Select>
                                    ) : (
                                        <TextInput 
                                            name={field.name} 
                                            type={field.type === "email" ? "email" : "text"}
                                            value={field.value} 
                                            onChange={handleInputChange}
                                            placeholder={field.name === "email" ? "student@omsu.edu.ph" : undefined}
                                            className="font-bold"
                                        />
                                    )
                                ) : (
                                    <p className="text-base font-bold text-gray-900 dark:text-gray-100 tracking-tight">
                                        {field.value}
                                    </p>
                                )}
                            </div>
                        ))}
                    </div>
                </Card>

                {/* Login Credentials / Reset Password (edit mode only) */}
                {isEditing ? (
                    <Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-6 rounded-xl">
                        <div className="flex items-center gap-3 mb-8">
                            <div className="p-2 rounded-lg bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
                                <ShieldAlert size={20} />
                            </div>
                            <div>
                                <h3 className="text-lg font-black text-gray-900 dark:text-white uppercase tracking-tight">Login Credentials</h3>
                                <p className="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">
                                    Login ID: {formData.schoolId}
                                </p>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-3 text-left">
                                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 block">New Password</label>
                                <TextInput
                                    type="password"
                                    name="newPassword"
                                    value={newPassword}
                                    onChange={(e) => setNewPassword(e.target.value)}
                                    placeholder="Minimum 6 characters"
                                    autoComplete="new-password"
                                    className="font-bold"
                                />
                            </div>
                            <div className="space-y-3 text-left">
                                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 block">Confirm New Password</label>
                                <TextInput
                                    type="password"
                                    name="confirmPassword"
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    placeholder="Repeat the new password"
                                    autoComplete="new-password"
                                    className="font-bold"
                                />
                            </div>
                        </div>
                        <p className="text-[11px] font-semibold text-gray-400 dark:text-gray-500 mt-5 text-left">
                            Leave empty to keep the current password. Accounts set up before the password field existed use the default <span className="font-mono font-black text-gray-600 dark:text-gray-300">password123</span>.
                        </p>
                    </Card>
                ) : null}

                {/* Academic Profile Section */}
                {/* <Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-6 rounded-xl">
                    <div className="flex items-center gap-3 mb-6">
                        <div className="p-2 rounded-lg bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
                            <AlertCircle size={20} />
                        </div>
                        <h3 className="text-lg font-black text-gray-900 dark:text-white uppercase tracking-tight">Academic Profile</h3>
                    </div>
                    <p className="text-gray-600 dark:text-gray-400 leading-relaxed font-medium text-left">
                        {student.profile.bio || "No profile information has been provided for this student. This record focuses on academic requirements and clearance tracking."}
                    </p>
                </Card> */}

                {/* Requirements Checklist Section */}
                <Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-6 rounded-xl">
                    <div className="flex items-center justify-between mb-8">
                        <div className="flex items-center gap-3">
                            <div className="p-2 rounded-lg bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
                                <CheckCircle2 size={20} />
                            </div>
                            <h3 className="text-lg font-black text-gray-900 dark:text-white uppercase tracking-tight">Requirements Checklist</h3>
                        </div>
                        <div className="h-10 w-10 rounded-full border-4 border-primary-50 dark:border-primary-900/20 border-t-primary-900 dark:border-t-primary-400 flex items-center justify-center">
                            <span className="text-[10px] font-black text-primary-900 dark:text-primary-400">
                                {requirements.length > 0 ? Math.round((requirements.filter(r => r.status === 'Checked').length / requirements.length) * 100) : 0}%
                            </span>
                        </div>
                    </div>

                    {/* Automated Rule-Based Status Note */}
                    <div className={`mb-6 p-4 rounded-lg border flex items-start gap-3 ${
                        isFullyCleared
                            ? 'bg-green-50/60 dark:bg-green-950/20 border-green-200 dark:border-green-900/30'
                            : 'bg-amber-50/60 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/30'
                    }`}>
                        <div className={`shrink-0 mt-0.5 ${isFullyCleared ? 'text-green-600 dark:text-green-400' : 'text-amber-600 dark:text-amber-400'}`}>
                            {isFullyCleared ? <CheckCircle2 size={18} /> : <Clock size={18} />}
                        </div>
                        <div>
                            <p className={`text-xs font-black uppercase tracking-widest mb-0.5 ${isFullyCleared ? 'text-green-800 dark:text-green-300' : 'text-amber-800 dark:text-amber-300'}`}>
                                {isFullyCleared ? 'For Review / For Signing of Clearance' : 'Pending Obligations'}
                            </p>
                            <p className={`text-[11px] font-medium ${isFullyCleared ? 'text-green-700 dark:text-green-400' : 'text-amber-700 dark:text-amber-400'}`}>
                                {isFullyCleared
                                    ? `All ${totalCount} requirements completed — student clearance is ready for final signatory review.`
                                    : blockerSummary
                                        ? `${clearedCount} of ${totalCount} cleared. ${blockerSummary} must be resolved before clearance can be signed.`
                                        : `${clearedCount} of ${totalCount} cleared (${totalCount - clearedCount} remaining). Formula: (${clearedCount}/${totalCount}) × 100 = ${clearanceProgress}%`
                                }
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {requirements.map((req) => (
                            <div key={req.id} className="flex items-center justify-between group p-4 rounded-lg bg-gray-50/50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800">
                                <div className="flex items-center gap-3 text-left">
                                    <div className={`p-1.5 rounded-lg ${req.status === 'Checked' ? 'text-green-500 bg-green-50 dark:bg-green-500/10' : 'text-gray-400 bg-white dark:bg-gray-900'}`}>
                                        {req.status === 'Checked' ? <CheckCircle2 size={16} /> : <Clock size={16} />}
                                    </div>
                                    <span className={`text-[11px] font-bold uppercase tracking-widest ${req.status === 'Checked' ? 'text-gray-900 dark:text-white' : 'text-gray-400 dark:text-gray-500'}`}>
                                        {req.name}
                                    </span>
                                </div>
                                {isEditing ? (
                                    <CustomCheck 
                                        checked={req.status === 'Checked'} 
                                        onChange={() => toggleRequirement(req.id)} 
                                    />
                                ) : (
                                    <Badge color={req.status === 'Checked' ? 'success' : 'warning'} className="rounded-full px-3 py-1 text-[8px] font-black uppercase tracking-widest">
                                        {req.status}
                                    </Badge>
                                )}
                            </div>
                        ))}
                    </div>
                </Card>

                {/* Office Holds */}
                <Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-6 rounded-xl">
                    <div className="flex items-center gap-3 mb-8">
                        <div className="p-2 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400">
                            <Building2 size={20} />
                        </div>
                        <div>
                            <h3 className="text-lg font-black text-gray-900 dark:text-white uppercase tracking-tight">Office Holds</h3>
                            <p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">
                                {blockingOfficeHoldCount} active hold{blockingOfficeHoldCount === 1 ? "" : "s"} blocking clearance
                            </p>
                        </div>
                    </div>

                    {officeHolds.length === 0 ? (
                        <div className="py-12 text-center">
                            <ShieldCheck size={36} className="mx-auto mb-3 text-gray-300 dark:text-gray-600" />
                            <p className="text-sm font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">No office holds on file</p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {officeHolds.map((hold) => (
                                <div key={hold.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-gray-50/50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800 text-left">
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-2">
                                            <span className="text-xs font-black uppercase tracking-widest text-gray-900 dark:text-white">{hold.officeName}</span>
                                            <span className="text-[9px] font-bold uppercase tracking-widest text-gray-400">{hold.officeCode}</span>
                                        </div>
                                        <p className="text-xs font-medium text-gray-600 dark:text-gray-400">{hold.reason}</p>
                                        {hold.notes && <p className="text-[10px] text-gray-400">{hold.notes}</p>}
                                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                                            {hold.termLabel || "All terms"} · {hold.resolvedBy ? `Closed by ${hold.resolvedBy}` : `Placed ${new Date(hold.createdAt).toLocaleDateString()}`}
                                        </p>
                                    </div>
                                    <Badge color={hold.status === "ACTIVE" ? "failure" : "success"} className="rounded-full px-3 py-1 text-[8px] font-black uppercase tracking-widest self-start sm:self-center">
                                        {hold.status}
                                    </Badge>
                                </div>
                            ))}
                        </div>
                    )}
                </Card>

                {/* Disciplinary & Case History */}
                <Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-6 rounded-xl">
                    <div className="flex items-center gap-3 mb-8">
                        <div className="p-2 rounded-lg bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
                            <ShieldAlert size={20} />
                        </div>
                        <div>
                            <h3 className="text-lg font-black text-gray-900 dark:text-white uppercase tracking-tight">Disciplinary & Case History</h3>
                            <p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">
                                {violations.length} case{violations.length === 1 ? "" : "s"} on record
                            </p>
                        </div>
                    </div>

                    {violations.length === 0 ? (
                        <div className="py-16 text-center">
                            <ShieldCheck size={40} className="mx-auto mb-4 text-gray-300 dark:text-gray-600" />
                            <p className="text-sm font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">No disciplinary cases on file</p>
                            <p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">Clean discipline record</p>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {violations.map((v) => {
                                const sev = SEVERITY_BADGE[v.severity] ?? SEVERITY_BADGE.MINOR;
                                const vStat = VIOLATION_STATUS_BADGE[v.status] ?? VIOLATION_STATUS_BADGE.UNDER_INVESTIGATION;
                                return (
                                    <div key={v.id} className="p-5 rounded-xl bg-gray-50/50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800 text-left">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest ${sev}`}>{v.severity}</span>
                                            <span className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest ${vStat}`}>{v.status}</span>
                                            {v.orgName ? (
                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-purple-50 dark:bg-purple-900/20 text-[9px] font-black uppercase text-purple-600 dark:text-purple-400 tracking-widest border border-purple-100 dark:border-purple-900/30">
                                                    <Building2 size={11} />
                                                    {v.orgName}
                                                </span>
                                            ) : null}
                                            <span className="ml-auto font-mono text-[10px] font-black text-gray-400 uppercase tracking-widest">{v.caseNumber}</span>
                                        </div>
                                        <h4 className="mt-3 text-sm font-black text-gray-900 dark:text-white uppercase tracking-tight">{v.offenseTitle}</h4>
                                        {v.description ? (
                                            <p className="mt-1.5 text-xs font-bold text-gray-500 dark:text-gray-400 tracking-wide leading-relaxed">{v.description}</p>
                                        ) : null}
                                        <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-1 text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
                                            <span className="inline-flex items-center gap-1.5">
                                                <CalendarIcon size={11} />
                                                {new Date(v.incidentDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                            </span>
                                            {v.sanctionDetails ? (
                                                <span className="inline-flex items-center gap-1.5">
                                                    <Activity size={11} />
                                                    Sanction: {v.sanctionDetails}
                                                </span>
                                            ) : null}
                                            {v.resolvedAt ? (
                                                <span className="inline-flex items-center gap-1.5">
                                                    <CheckCircle2 size={11} />
                                                    Resolved {new Date(v.resolvedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                                </span>
                                            ) : null}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </Card>

                {/* Organization Membership Chips */}
                <Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-6 rounded-xl">
                    <div className="flex items-center gap-3 mb-8">
                        <div className="p-2 rounded-lg bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
                            <Users size={20} />
                        </div>
                        <div>
                            <h3 className="text-lg font-black text-gray-900 dark:text-white uppercase tracking-tight">Organization Memberships</h3>
                            <p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">Registered organizations and leadership roles</p>
                        </div>
                    </div>

                    {organizations.length === 0 ? (
                        <div className="py-12 text-center">
                            <Users size={36} className="mx-auto mb-4 text-gray-300 dark:text-gray-600" />
                            <p className="text-sm font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">Not affiliated with any organization</p>
                        </div>
                    ) : (
                        <div className="flex flex-wrap gap-3">
                            {organizations.map((org) => (
                                <div key={org.id} className="inline-flex items-center gap-3 pl-3 pr-4 py-2.5 rounded-lg bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800">
                                    <BookOpen size={16} className="text-primary-900 dark:text-primary-400" />
                                    <div className="text-left">
                                        <p className="text-xs font-black text-gray-900 dark:text-white uppercase tracking-tight">{org.orgName}</p>
                                        <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest">{org.orgCode}</p>
                                    </div>
                                    <span className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest ${ROLE_BADGE[org.role] ?? ROLE_BADGE.MEMBER}`}>{org.role}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </Card>

                {/* Event Attendance Log */}
                <Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-6 rounded-xl">
                    <div className="flex items-center gap-3 mb-8">
                        <div className="p-2 rounded-lg bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
                            <CalendarCheck size={20} />
                        </div>
                        <div>
                            <h3 className="text-lg font-black text-gray-900 dark:text-white uppercase tracking-tight">Event Attendance Log</h3>
                            <p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">Mandatory school events and SAS assemblies</p>
                        </div>
                    </div>

                    {attendance.length === 0 ? (
                        <div className="py-16 text-center">
                            <CalendarCheck size={40} className="mx-auto mb-4 text-gray-300 dark:text-gray-600" />
                            <p className="text-sm font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">No attendance records on file</p>
                            <p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">Check-ins will appear once scanned or recorded</p>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {attendance.map((a) => {
                                const aStat = ATTENDANCE_BADGE[a.status] ?? ATTENDANCE_BADGE.PRESENT;
                                return (
                                    <div key={a.id} className="flex flex-col sm:flex-row sm:items-center gap-4 p-5 rounded-xl bg-gray-50/50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800 text-left">
                                        <div className={`p-3 rounded-lg bg-white dark:bg-gray-900 shadow-sm shrink-0 ${aStat.split(" ").find(c => c.startsWith("text-")) ?? ""}`}>
                                            <CalendarCheck size={20} />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-sm font-black text-gray-900 dark:text-white uppercase tracking-tight">{a.event.title}</p>
                                            <p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">
                                                {new Date(a.event.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                                {a.event.time ? ` at ${a.event.time}` : ""} · {a.event.location}
                                            </p>
                                            {a.checkInTime ? (
                                                <p className="text-[9px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-0.5">
                                                    Checked in {new Date(a.checkInTime).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })} · {a.event.organization}
                                                </p>
                                            ) : null}
                                        </div>
                                        <span className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest shrink-0 ${aStat}`}>{a.status}</span>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </Card>
            </div>

            {/* Good Moral Evaluation Summary Modal */}
            <CustomModal
                show={showEvalSummary}
                onClose={() => setShowEvalSummary(false)}
                title="Evaluation Summary"
                subtitle="Good Moral eligibility pre-check"
                icon={ScrollText}
                iconColor="text-green-600"
            >
                {goodMoral ? (() => {
                    const gmStatus = GOOD_MORAL_STATUS[goodMoral.status] ?? GOOD_MORAL_STATUS.REQUIRES_INTERVIEW;
                    return (
                    <div className="space-y-6">
                        <div className="grid grid-cols-3 gap-4">
                            <div className="p-5 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800 text-center">
                                <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Status</p>
                                <p className={`mt-2 text-xs font-black uppercase tracking-tight ${gmStatus.text}`}>{gmStatus.label}</p>
                            </div>
                            <div className="p-5 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800 text-center">
                                <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Active Violations</p>
                                <p className="mt-2 text-2xl font-black text-gray-900 dark:text-white tracking-tighter">{goodMoral.activeViolationsCount}</p>
                            </div>
                            <div className="p-5 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800 text-center">
                                <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Resolved</p>
                                <p className="mt-2 text-2xl font-black text-gray-900 dark:text-white tracking-tighter">{goodMoral.resolvedViolationsCount}</p>
                            </div>
                        </div>

                        <div className="p-5 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800">
                            <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-2">Recommended Action</p>
                            <p className="text-sm font-bold text-gray-900 dark:text-white leading-relaxed">{goodMoral.recommendedAction}</p>
                        </div>

                        <div className="p-5 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800">
                            <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-3">Eligibility Flags</p>
                            {goodMoral.flags.length === 0 ? (
                                <p className="text-sm font-bold text-green-600 dark:text-green-400">No flags raised. Student meets Good Moral criteria.</p>
                            ) : (
                                <ul className="space-y-2.5">
                                    {goodMoral.flags.map((flag, idx) => (
                                        <li key={idx} className="flex items-start gap-2.5 text-left">
                                            <ShieldAlert size={15} className="mt-0.5 shrink-0 text-amber-500" />
                                            <span className="text-xs font-bold text-gray-600 dark:text-gray-300 leading-relaxed">{flag}</span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>

                        <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest text-right">
                            Evaluated {goodMoral.evaluatedAt ? new Date(goodMoral.evaluatedAt).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : ""}
                        </p>
                    </div>
                    );
                })() : null}
            </CustomModal>

            {/* Enrollment Decision Modal */}
            <CustomModal
                show={showEnrollmentModal}
                onClose={() => setShowEnrollmentModal(false)}
                title={enrollmentAction ? 'Enroll Student' : 'Mark Student Not Enrolled'}
                subtitle={enrollmentAction ? 'Add this student to the selected semester' : 'Exclude this student from the selected semester'}
                icon={enrollmentAction ? User : ShieldAlert}
                maxWidth="max-w-lg"
            >
                <div className="space-y-6 text-left">
                    <div className={`p-5 rounded-lg border text-xs font-medium leading-relaxed ${
                        enrollmentAction
                            ? 'bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-900/40 text-green-800 dark:text-green-300'
                            : 'bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/40 text-amber-800 dark:text-amber-300'
                    }`}>
                        {enrollmentAction
                            ? 'This records the semester ID validation, approves the student for this semester, and creates their clearance requirements and default organization memberships. The student will be notified.'
                            : 'Existing records are kept, but the student will be removed from this semester\'s clearance list and official counts. The student will be notified.'}
                    </div>
                    <div className="space-y-2">
                        <label htmlFor="enrollment-reason" className="text-[10px] font-black uppercase tracking-widest text-gray-500 dark:text-gray-400">
                            Reason <span className="text-red-500">*</span>
                        </label>
                        <TextInput
                            id="enrollment-reason"
                            value={enrollmentReason}
                            onChange={(e) => setEnrollmentReason(e.target.value)}
                            placeholder={enrollmentAction ? 'e.g. Late enrollment approved by SAS' : 'e.g. Did not enroll on time'}
                            maxLength={500}
                        />
                    </div>
                    <div className="flex justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-800">
                        <button
                            type="button"
                            onClick={() => setShowEnrollmentModal(false)}
                            disabled={savingEnrollment}
                            className="px-5 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 transition disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={handleSaveEnrollment}
                            disabled={savingEnrollment || !enrollmentReason.trim()}
                            className={`px-6 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider text-white transition disabled:opacity-50 ${
                                enrollmentAction ? 'bg-green-600 hover:bg-green-700' : 'bg-amber-600 hover:bg-amber-700'
                            }`}
                        >
                            {savingEnrollment ? 'Saving...' : enrollmentAction ? 'Enroll Student' : 'Mark Not Enrolled'}
                        </button>
                    </div>
                </div>
            </CustomModal>

            {/* Physically Verify Student ID Modal */}
            <VerifyStudentIdModal
                show={showVerifyModal}
                onClose={() => setShowVerifyModal(false)}
                studentName={`${formData.firstName} ${formData.lastName}`.trim() || formData.schoolId}
                schoolId={formData.schoolId}
                birthdate={student?.profile?.bio?.includes("Birthdate:") ? student.profile.bio.replace("Birthdate:", "").trim() : undefined}
                course={formData.course}
                yearLevel={formData.yearLevel}
                section={formData.section}
                campus={formData.campus}
                isLoading={isVerifying}
                onConfirm={handleConfirmVerify}
            />

            {/* Sticky Footer Actions */}
            <div className="sticky bottom-0 z-30 bg-white/80 dark:bg-gray-950/80 backdrop-blur-xl border-t border-gray-100 dark:border-gray-800 p-6 flex justify-center -mx-6 md:-mx-10 lg:-mx-16 -mb-6 md:-mb-10 lg:-mb-16">
                <div className="w-full max-w-5xl flex justify-between items-center px-4">
                    <div className="hidden md:block text-left">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Student Management Mode</p>
                        <h4 className="text-sm font-black text-gray-900 dark:text-white uppercase tracking-tight">
                            {isEditing ? 'Editing Student Data' : 'Reviewing Records'}
                        </h4>
                    </div>
                    
                    <div className="flex gap-4 w-full md:w-auto">
                        {isEditing ? (
                            <>
                                <button
                                    onClick={handleCancel}
                                    className="flex-1 md:flex-none inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-xs font-black uppercase tracking-widest text-gray-500 hover:text-gray-900 dark:hover:text-white transition-all"
                                >
                                    <X size={18} />
                                    Discard
                                </button>
                                <button
                                    onClick={handleSave}
                                    className="flex-1 md:flex-none inline-flex items-center justify-center gap-2 px-10 py-3.5 rounded-lg bg-primary-900 text-white text-xs font-black uppercase tracking-widest shadow-xl shadow-primary-900/20 hover:bg-black transition-all"
                                >
                                    <Save size={18} />
                                    Commit Changes
                                </button>
                            </>
                        ) : (
                            <>
                                {formData.status === 'Pending' && (
                                    <button
                                        onClick={() => setShowVerifyModal(true)}
                                        className="flex-1 md:flex-none inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-lg bg-green-600 hover:bg-green-700 text-white text-xs font-black uppercase tracking-widest shadow-xl shadow-green-600/20 transition-all cursor-pointer"
                                    >
                                        <ShieldCheck size={18} />
                                        Approve Account
                                    </button>
                                )}
                                <button
                                    onClick={handleDownloadSlip}
                                    disabled={downloading}
                                    className="flex-1 md:flex-none inline-flex items-center justify-center gap-3 px-8 py-4 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-xs font-black uppercase tracking-widest text-gray-500 hover:text-gray-900 dark:hover:text-white transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    <Download size={18} />
                                    {downloading ? "Preparing…" : "Download Slip"}
                                </button>
                                <button
                                    onClick={() => setIsEditing(true)}
                                    className="w-full md:w-auto inline-flex items-center justify-center gap-3 px-12 py-4 rounded-lg bg-gray-900 dark:bg-white text-white dark:text-black text-xs font-black uppercase tracking-widest shadow-2xl transition-transform active:scale-95"
                                >
                                    <Edit3 size={18} />
                                    Update Records
                                </button>
                            </>
                        )}
                    </div>
                    {slipError ? (
                        <p className="md:text-right text-[11px] font-bold text-red-600 dark:text-red-400 uppercase tracking-wider mt-3 md:mt-0">
                            {slipError}
                        </p>
                    ) : null}
                </div>
            </div>
        </div>
    );
};

export default StudentDetail;
