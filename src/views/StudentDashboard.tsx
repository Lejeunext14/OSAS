import React, { useState, useEffect, useCallback } from 'react';
import TablePagination, { usePagination } from '../components/shared/TablePagination';
import { Card, Badge, Alert, Toast } from 'flowbite-react';
import { 
  Phone, 
  BookOpen, 
  Calendar as CalendarIcon, 
  IdCard, 
  CheckCircle2, 
  Clock, 
  Users, 
  ShieldAlert,
  Building2,
  History,
  Bell,
  Check,
  User,
  GraduationCap,
  Activity,
  FileText,
  Download,
  Loader2,
  Upload,
  Eye,
  AlertTriangle
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, type ViolationRecord, type AcademicTermRecord, type StudentGuidelineItem, type StudentDetailResponse, type StudentOfficeHoldRecord } from '../services/api';
import CustomModal from '../components/shared/CustomModal';

interface Requirement {
    id: string;
    code: string;
    name: string;
    description?: string | null;
    category: string;
    rawStatus: string;
    status: 'Checked' | 'Pending';
    remarks?: string | null;
    verifiedBy?: string | null;
    verifiedAt?: string | null;
    fileName?: string | null;
    proofDocumentUrl?: string | null;
}

interface OrgMembership {
    id: string;
    name: string;
    role: string;
}

const VIOLATION_SEVERITY_BADGE: Record<string, string> = {
    MINOR:    'bg-gray-50 dark:bg-gray-800 text-gray-500 dark:text-gray-400 border border-gray-200 dark:border-gray-700',
    MODERATE: 'bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-900/30',
    MAJOR:    'bg-orange-50 dark:bg-orange-900/20 text-orange-600 dark:text-orange-400 border border-orange-200 dark:border-orange-900/30',
    GRAVE:    'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900/30',
};

const VIOLATION_STATUS_BADGE: Record<string, string> = {
    UNDER_INVESTIGATION: 'bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-900/30',
    ACTIVE_RECORD:       'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900/30',
    RESOLVED:            'bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 border border-green-200 dark:border-green-900/30',
    DISMISSED:           'bg-gray-50 dark:bg-gray-800 text-gray-500 dark:text-gray-400 border border-gray-200 dark:border-gray-700',
    EXPUNGED:            'bg-violet-50 dark:bg-violet-900/20 text-violet-600 dark:text-violet-400 border border-violet-200 dark:border-violet-900/30',
};

function violationStatusLabel(status: string): string {
    const map: Record<string, string> = {
        UNDER_INVESTIGATION: 'Under Investigation',
        ACTIVE_RECORD:       'Active Record',
        RESOLVED:            'Resolved',
        DISMISSED:           'Dismissed',
        EXPUNGED:            'Expunged',
    };
    return map[status] ?? status;
}

const StudentDashboard: React.FC = () => {
    const { user } = useAuth();
    const toast = useToast();
    const profile = user?.profile;

    const [showRulebookModal, setShowRulebookModal] = useState(false);
    const [selectedRequirement, setSelectedRequirement] = useState<Requirement | null>(null);
    const [uploadFile, setUploadFile] = useState<File | null>(null);
    const [uploadingProof, setUploadingProof] = useState(false);
    const [downloadingProof, setDownloadingProof] = useState(false);
    const [proofError, setProofError] = useState<string | null>(null);

    const [requirements, setRequirements] = useState<Requirement[]>([]);
    const [violations, setViolations] = useState<ViolationRecord[]>([]);
    const [officeHolds, setOfficeHolds] = useState<StudentOfficeHoldRecord[]>([]);
    const { page: vioPage, setPage: setVioPage, totalPages: vioTotalPages, totalItems: vioTotalItems, pageSize: vioPageSize, paginatedItems: paginatedViolations } = usePagination(violations);
    const [organizations, setOrganizations] = useState<OrgMembership[]>([]);
    const [termsList, setTermsList] = useState<AcademicTermRecord[]>([]);
    const [selectedTermId, setSelectedTermId] = useState<string>('');
    const [activeTerm, setActiveTerm] = useState<AcademicTermRecord | null>(null);
    const [createdAt, setCreatedAt] = useState<string | null>(null);
    const [enrollment, setEnrollment] = useState<StudentDetailResponse['enrollment']>(null);
    // Canonical clearance values computed by the server; never recalculated here.
    const [clearance, setClearance] = useState<{
        progress: number;
        isFullyCleared: boolean;
        recommendedForSigning: boolean;
        blockingViolationCount: number;
        blockingOfficeHoldCount: number;
        total: number;
        cleared: number;
    } | null>(null);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Student guidelines & handbooks state
    const [guidelines, setGuidelines] = useState<StudentGuidelineItem[]>([]);
    const [guidelinesLoading, setGuidelinesLoading] = useState(false);
    const [downloadingId, setDownloadingId] = useState<string | null>(null);

    const loadGuidelines = () => {
        setGuidelinesLoading(true);
        api.guidelines.list()
            .then((data) => setGuidelines(data))
            .catch(() => { /* non-critical */ })
            .finally(() => setGuidelinesLoading(false));
    };

    const handleDownloadGuideline = async (id: string, fileName: string) => {
        setDownloadingId(id);
        try {
            await api.guidelines.download(id, fileName);
        } catch (err) {
            alert(err instanceof Error ? err.message : 'Failed to download guideline');
        } finally {
            setDownloadingId(null);
        }
    };

    const formatBytes = (bytes?: number | null) => {
        if (!bytes) return '—';
        if (bytes < 1024) return `${bytes} B`;
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    };

    // Load terms list once; set selectedTermId to the active term initially.
    useEffect(() => {
        api.terms.getAll()
            .then((terms) => {
                setTermsList(terms);
                const active = terms.find((t) => t.isActive) ?? null;
                setActiveTerm(active);
                if (active) setSelectedTermId(active.id);
            })
            .catch(() => { /* non-critical */ });
    }, []);

    const loadStudentRecord = useCallback(async (termId?: string) => {
        if (!user) { setLoading(false); return; }
        const targetId = user.profile?.schoolId || user.studentId || (user as { loginId?: string }).loginId || user.id;
        if (!targetId) { setLoading(false); return; }
        setLoading(true);
        try {
            const liveData = await api.students.getById(targetId, termId);

            setRequirements(
                (liveData.requirements ?? []).map((r) => ({
                    id: r.id,
                    code: r.code,
                    name: r.name,
                    description: r.description ?? null,
                    category: r.category,
                    rawStatus: r.status,
                    status: r.status === 'CLEARED' ? ('Checked' as const) : ('Pending' as const),
                    remarks: r.remarks ?? null,
                    verifiedBy: r.verifiedBy ?? null,
                    verifiedAt: r.verifiedAt ?? null,
                    fileName: r.fileName ?? null,
                    proofDocumentUrl: r.proofDocumentUrl ?? null,
                }))
            );
            setOrganizations(
                (liveData.organizations ?? []).map((o, idx) => ({
                    id: `org-${idx}`,
                    name: o.orgName || o.orgCode,
                    role: o.role || 'Member',
                }))
            );
            setViolations(liveData.violations ?? []);
            setOfficeHolds(liveData.officeHolds ?? []);
            setEnrollment(liveData.enrollment ?? null);
            setCreatedAt(liveData.createdAt ?? null);
            setClearance({
                progress: liveData.progress ?? 0,
                isFullyCleared: !!liveData.isFullyCleared,
                recommendedForSigning: !!liveData.recommendedForSigning,
                blockingViolationCount: liveData.blockingViolationCount ?? 0,
                blockingOfficeHoldCount: liveData.blockingOfficeHoldCount ?? 0,
                total: liveData.totalRequirements ?? (liveData.requirements?.length ?? 0),
                cleared: liveData.clearedRequirements ?? 0,
            });
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Could not load your clearance records');
        } finally {
            setLoading(false);
        }
    }, [user]);

    // Fetch requirements whenever the selected term changes (or on mount once terms are loaded).
    useEffect(() => {
        if (selectedTermId) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            loadStudentRecord(selectedTermId);
        }
    }, [selectedTermId, loadStudentRecord]);




    // Clearance is requirements-only and server-derived — no mock payments gate it.
    const isHistoricalMode = !!user?.isHistoricalMode;
    const overallClearance = clearance?.isFullyCleared ? 'CLEARED' : 'PENDING';
    const isIdValidationPending = !!selectedTermId && enrollment?.approvalStatus === 'PENDING_ID_VALIDATION' && !isHistoricalMode;
    const isNotEnrolled = !!selectedTermId && enrollment?.isEnrolled === false && !isIdValidationPending && !isHistoricalMode;
    const clearedReqsCount = clearance?.cleared ?? 0;
    const totalReqsCount = clearance?.total ?? 0;
    const progressPct = clearance?.progress ?? 0;
    const isFullyCleared = clearance?.isFullyCleared ?? false;
    const blockingViolationCount = clearance?.blockingViolationCount ?? 0;
    const blockingOfficeHoldCount = clearance?.blockingOfficeHoldCount ?? 0;
    const blockerSummary = [
        blockingViolationCount > 0 ? `${blockingViolationCount} active violation${blockingViolationCount === 1 ? '' : 's'}` : '',
        blockingOfficeHoldCount > 0 ? `${blockingOfficeHoldCount} active office hold${blockingOfficeHoldCount === 1 ? '' : 's'}` : '',
    ].filter(Boolean).join(' and ');

    const campusRequirements = requirements.filter((r) => r.category !== 'ORGANIZATION');
    const orgRequirements = requirements.filter((r) => r.category === 'ORGANIZATION');
    const campusClearedCount = campusRequirements.filter((r) => r.status === 'Checked').length;
    const orgClearedCount = orgRequirements.filter((r) => r.status === 'Checked').length;

    const openRequirementModal = (req: Requirement) => {
        setSelectedRequirement(req);
        setUploadFile(null);
        setProofError(null);
    };

    const handleUploadProof = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedRequirement || !uploadFile || uploadingProof) return;
        setUploadingProof(true);
        setProofError(null);
        try {
            const res = await api.students.uploadRequirementDocument(selectedRequirement.id, uploadFile);
            toast.success('Proof Submitted', `${res.fileName} uploaded for ${selectedRequirement.name}.`);
            setUploadFile(null);
            await loadStudentRecord(selectedTermId || undefined);
            setSelectedRequirement((prev) =>
                prev ? { ...prev, rawStatus: res.status, fileName: res.fileName, proofDocumentUrl: res.url } : null
            );
        } catch (err) {
            setProofError(err instanceof Error ? err.message : 'Failed to upload proof document.');
        } finally {
            setUploadingProof(false);
        }
    };

    const handleDownloadProof = async (reqId: string) => {
        if (downloadingProof) return;
        setDownloadingProof(true);
        setProofError(null);
        try {
            await api.students.downloadRequirementDocument(reqId);
        } catch (err) {
            setProofError(err instanceof Error ? err.message : 'Failed to download proof document.');
        } finally {
            setDownloadingProof(false);
        }
    };

    const formatTermLabel = (t: AcademicTermRecord) =>
        `${t.academicYear} ${t.term.replace('_SEMESTER', '').replace('FIRST', '1st Sem').replace('SECOND', '2nd Sem').replace('SUMMER', 'Summer')}`;

    const isActiveTerm = activeTerm?.id === selectedTermId && !isHistoricalMode;
    const selectedTerm = termsList.find((t) => t.id === selectedTermId) ?? null;

    const activeTermLabel = selectedTerm
        ? `${formatTermLabel(selectedTerm)}${selectedTerm.isActive && !isHistoricalMode ? ' (Active)' : ''}`
        : activeTerm && !isHistoricalMode
            ? formatTermLabel(activeTerm)
            : '—';

    const createdAtLabel = createdAt
        ? new Date(createdAt).toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })
        : '—';


    if (!user) return null;

    return (
        <div className="space-y-10 animate-in fade-in duration-500 max-w-7xl mx-auto pb-32">

            {/* Historical Mode Warning Banner */}
            {isHistoricalMode && (
                <Alert
                    color="warning"
                    rounded={false}
                    className="rounded-xl border-none shadow-2xl shadow-amber-500/20 bg-amber-50 dark:bg-amber-900/20 py-8 px-10 animate-in slide-in-from-top-4 duration-700"
                    icon={History}
                >
                    <div className="text-left">
                        <h3 className="text-2xl font-black text-amber-800 dark:text-amber-300 uppercase tracking-tighter leading-none mb-2">
                            Viewing Historical Records Only
                        </h3>
                        <p className="text-sm font-bold text-amber-700/70 dark:text-amber-400/70 uppercase tracking-widest leading-relaxed">
                            You are not validated or active for the current academic semester. You have been granted limited access to view your past semester records and clearance history.
                        </p>
                    </div>
                </Alert>
            )}

            {/* Clearance Notification Banner */}
            {overallClearance === 'CLEARED' && !isHistoricalMode && (
                <Alert
                    color="success"
                    rounded={false}
                    className="rounded-xl border-none shadow-2xl shadow-green-500/20 bg-green-50 dark:bg-green-900/20 py-8 px-10 animate-in slide-in-from-top-4 duration-700"
                    icon={Bell}
                >
                    <div className="text-left">
                        <h3 className="text-2xl font-black text-green-800 dark:text-green-300 uppercase tracking-tighter leading-none mb-2">
                            All Requirements Complete — For Signing of Clearance
                        </h3>
                        <p className="text-sm font-bold text-green-700/70 dark:text-green-400/70 uppercase tracking-widest leading-relaxed">
                            Rule engine verified 100% compliance. All requirements have been cleared and your record is now ready for final signatory review and signing.
                        </p>
                    </div>
                </Alert>
            )}

            {isIdValidationPending ? (
                <div className="rounded-xl border border-amber-300 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/30 p-8 md:p-10 text-left shadow-sm">
                    <div className="flex flex-col md:flex-row items-start md:items-center gap-5">
                        <div className="p-4 rounded-lg bg-amber-100 dark:bg-amber-900/50 text-amber-600 dark:text-amber-400 shrink-0">
                            <IdCard size={28} />
                        </div>
                        <div className="space-y-1">
                            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-600 dark:text-amber-400">
                                Semester ID Validation
                            </p>
                            <h3 className="text-2xl font-black uppercase tracking-tight text-amber-950 dark:text-amber-100">
                                ID validation required for this semester
                            </h3>
                            <p className="text-sm font-medium text-amber-800 dark:text-amber-300 leading-relaxed">
                                Visit the SAS office and present your physical student ID for validation for {activeTermLabel}. Your clearance requirements will appear after SAS approves you for this semester.
                            </p>
                        </div>
                    </div>
                </div>
            ) : null}

            {isNotEnrolled ? (
                <div className="rounded-xl border border-amber-300 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/30 p-8 md:p-10 text-left shadow-sm">
                    <div className="flex flex-col md:flex-row items-start md:items-center gap-5">
                        <div className="p-4 rounded-lg bg-amber-100 dark:bg-amber-900/50 text-amber-600 dark:text-amber-400 shrink-0">
                            <ShieldAlert size={28} />
                        </div>
                        <div className="space-y-1">
                            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-600 dark:text-amber-400">
                                Enrollment Status
                            </p>
                            <h3 className="text-2xl font-black uppercase tracking-tight text-amber-950 dark:text-amber-100">
                                Not enrolled for this semester
                            </h3>
                            <p className="text-sm font-medium text-amber-800 dark:text-amber-300 leading-relaxed">
                                You are not on the official enrollment list for {activeTermLabel}. Clearance requirements are hidden until SAS confirms your enrollment. Please contact the Student Affairs Office if you believe this is a mistake.
                            </p>
                            {enrollment?.statusReason ? (
                                <p className="text-xs font-bold text-amber-700 dark:text-amber-400">
                                    Reason: {enrollment.statusReason}
                                </p>
                            ) : null}
                        </div>
                    </div>
                </div>
            ) : null}

            {/* Profile hero section */}
            <div className="relative group overflow-hidden bg-white dark:bg-gray-900 rounded-xl shadow-sm border border-gray-100 dark:border-gray-800 p-8 md:p-16">
                <div className="absolute top-0 right-0 p-12 opacity-[0.03] dark:opacity-[0.05] pointer-events-none text-gray-900 dark:text-white">
                    <User size={240} />
                </div>

                <div className="relative flex flex-col md:flex-row items-center md:items-start gap-12 md:gap-16">
                    <div className="h-40 w-40 md:h-48 md:w-48 rounded-xl bg-linear-to-br from-primary-600 to-primary-900 text-white flex items-center justify-center font-black text-6xl shadow-2xl shadow-primary-900/30 ring-8 ring-primary-50 dark:ring-primary-900/10">
                        {profile?.firstName?.[0]}{profile?.lastName?.[0]}
                    </div>

                    <div className="flex-1 text-center md:text-left space-y-6">
                        <div className="space-y-2">
                            <h2 className="text-5xl md:text-6xl font-black text-gray-900 dark:text-white uppercase tracking-tighter leading-none">
                                {profile?.firstName} <br/> {profile?.lastName}
                            </h2>
                            <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 pt-4">
                                <Badge color={isHistoricalMode ? 'indigo' : isNotEnrolled || isIdValidationPending ? 'warning' : overallClearance === 'CLEARED' ? 'success' : 'warning'} className="rounded-full px-5 py-2 text-[11px] font-black uppercase tracking-widest border border-current">
                                    {isHistoricalMode 
                                        ? 'Historical Access'
                                        : isIdValidationPending
                                            ? 'Pending ID Validation'
                                            : isNotEnrolled
                                                ? 'Not Enrolled'
                                                : `Overall: ${overallClearance === 'CLEARED' ? 'For Signing of Clearance' : 'Pending Obligations'}`}
                                </Badge>
                                <span className="h-1 w-1 rounded-full bg-gray-300 dark:bg-gray-600" />
                                <span className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
                                    Student ID: {profile?.schoolId}
                                </span>
                            </div>
                        </div>

                        {/* Contact row — only show if a real value exists */}
                        {profile?.schoolId ? (
                            <div className="flex flex-wrap items-center justify-center md:justify-start gap-8 pt-6 border-t border-gray-100 dark:border-gray-800">
                                <div className="space-y-2">
                                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] flex items-center gap-2">
                                        <Phone size={12} className="text-primary-900" /> Student Number
                                    </p>
                                    <p className="text-sm font-bold text-gray-700 dark:text-gray-300">{profile.schoolId}</p>
                                </div>
                            </div>
                        ) : null}

                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-10">
                {error ? (
                    <div className="xl:col-span-3 flex items-center gap-3 justify-center text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded-lg px-6 py-5">
                        <ShieldAlert size={20} />
                        <p className="text-sm font-bold">{error}</p>
                    </div>
                ) : null}

                <div className="xl:col-span-2 space-y-10">
                    {/* Official Information Grid */}
                    <Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-10 rounded-xl">
                        <div className="flex items-center gap-4 mb-10 text-left">
                            <div className="p-3 rounded-lg bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400 font-black">
                                <IdCard size={24} />
                            </div>
                            <h3 className="text-xl font-black text-gray-900 dark:text-white uppercase tracking-tight">Official Information</h3>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
                            {[
                                { label: 'Academic Program', value: profile?.course,                    icon: BookOpen     },
                                { label: 'Campus',           value: profile?.campus ? `${profile.campus} Campus` : '—', icon: Building2    },
                                { label: 'Academic Term',    value: activeTermLabel,                    icon: CalendarIcon },
                                { label: 'College',          value: profile?.department,                icon: GraduationCap},
                                { label: 'Student Number',   value: profile?.schoolId,                  icon: IdCard       },
                                { label: 'Account Created',  value: createdAtLabel,                     icon: Clock        },
                            ].map((field, idx) => (
                                <div key={idx} className="space-y-3 text-left">
                                    <div className="flex items-center gap-2 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">
                                        <field.icon size={14} className="text-primary-900" />
                                        {field.label}
                                    </div>
                                    <p className="text-lg font-bold text-gray-900 dark:text-gray-100 tracking-tight leading-none">
                                        {field.value || '—'}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </Card>

                    {/* Requirements Checklist */}
                    <Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-10 rounded-xl">
                        <div className="flex items-start justify-between mb-10 text-left gap-4">
                            <div className="flex items-center gap-4">
                                <div className="p-3 rounded-lg bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
                                    <CheckCircle2 size={24} />
                                </div>
                                <div>
                                    <h3 className="text-xl font-black text-gray-900 dark:text-white uppercase tracking-tight">Requirements Checklist</h3>
                                    {!isActiveTerm && (
                                        <p className="text-[10px] font-bold text-amber-500 uppercase tracking-widest mt-1">Viewing past semester — read only</p>
                                    )}
                                </div>
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                                {termsList.length > 1 && (
                                    <select
                                        value={selectedTermId}
                                        onChange={(e) => { setSelectedTermId(e.target.value); }}
                                        className="text-xs font-bold uppercase tracking-widest bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-primary-900/20"
                                    >
                                        {termsList.map((t) => (
                                            <option key={t.id} value={t.id}>
                                                {formatTermLabel(t)}{t.isActive ? ' (Active)' : ''}
                                            </option>
                                        ))}
                                    </select>
                                )}
                                <div className="h-14 w-14 rounded-full border-4 border-primary-50 dark:border-primary-900/20 border-t-primary-900 dark:border-t-primary-400 flex items-center justify-center shadow-inner shrink-0">
                                    <span className="text-[10px] font-black text-primary-900 dark:text-primary-400">
                                        {progressPct}%
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Automated Rule-Based Status Note */}
                        {!loading && totalReqsCount > 0 && (
                            <div className={`mb-6 p-5 rounded-lg border flex items-start gap-3.5 ${
                                isFullyCleared
                                    ? 'bg-green-50/70 dark:bg-green-950/20 border-green-200 dark:border-green-900/30'
                                    : 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/30'
                            }`}>
                                <div className={`shrink-0 mt-0.5 ${isFullyCleared ? 'text-green-600 dark:text-green-400' : 'text-amber-600 dark:text-amber-400'}`}>
                                    {isFullyCleared ? <CheckCircle2 size={20} /> : <Clock size={20} />}
                                </div>
                                <div className="space-y-1">
                                    <p className={`text-xs font-black uppercase tracking-widest ${isFullyCleared ? 'text-green-800 dark:text-green-300' : 'text-amber-800 dark:text-amber-300'}`}>
                                        {isFullyCleared ? 'Status: For Review / For Signing of Clearance' : 'Status: Pending Obligations'}
                                    </p>
                                    <p className={`text-xs font-medium ${isFullyCleared ? 'text-green-700 dark:text-green-400' : 'text-amber-700 dark:text-amber-400'}`}>
                                        {isFullyCleared
                                            ? `All ${totalReqsCount} requirements completed (100%). Your clearance status is automatically updated to For Signing of Clearance.`
                                            : blockerSummary
                                                ? `${clearedReqsCount} of ${totalReqsCount} requirements cleared. ${blockerSummary} must be resolved before clearance can be signed.`
                                                : `${clearedReqsCount} of ${totalReqsCount} requirements cleared (${totalReqsCount - clearedReqsCount} remaining). Progress formula: (${clearedReqsCount}/${totalReqsCount}) × 100 = ${progressPct}%.`
                                        }
                                    </p>
                                </div>
                            </div>
                        )}

                        <div className="space-y-8">
                            {loading ? (
                                <div className="text-center py-10">
                                    <p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Loading Requirements...</p>
                                </div>
                            ) : isNotEnrolled ? (
                                <div className="text-center py-10">
                                    <p className="text-sm font-bold text-amber-600 dark:text-amber-400 uppercase tracking-widest">Enrollment is required before clearance requirements can be shown.</p>
                                </div>
                            ) : requirements.length === 0 ? (
                                <div className="text-center py-10">
                                    <p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">No clearance requirements for this semester.</p>
                                </div>
                            ) : (
                                <>
                                    {[
                                        {
                                            title: 'Campus-Wide Clearance',
                                            subtitle: 'SAS, Administrative, and Institutional Requirements',
                                            items: campusRequirements,
                                            cleared: campusClearedCount,
                                        },
                                        {
                                            title: 'Organization-Level Clearance',
                                            subtitle: 'Student Government & Program Organization Requirements',
                                            items: orgRequirements,
                                            cleared: orgClearedCount,
                                        },
                                    ].filter((group) => group.items.length > 0).map((group) => {
                                        const groupPct = Math.round((group.cleared / group.items.length) * 100);
                                        return (
                                            <div key={group.title} className="space-y-4">
                                                <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-3">
                                                    <div className="text-left">
                                                        <h4 className="text-xs font-black uppercase tracking-widest text-gray-900 dark:text-white">
                                                            {group.title}
                                                        </h4>
                                                        <p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-0.5">
                                                            {group.subtitle}
                                                        </p>
                                                    </div>
                                                    <span className="text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300">
                                                        {group.cleared}/{group.items.length} Cleared ({groupPct}%)
                                                    </span>
                                                </div>

                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    {group.items.map((req) => {
                                                        const isFlagged = req.rawStatus === 'FLAGGED' || req.rawStatus === 'DEFICIENT';
                                                        const badgeColor = req.status === 'Checked'
                                                            ? 'success'
                                                            : isFlagged
                                                                ? 'failure'
                                                                : req.rawStatus === 'SUBMITTED' || req.fileName
                                                                    ? 'info'
                                                                    : 'warning';
                                                        const badgeText = req.status === 'Checked'
                                                            ? 'Checked'
                                                            : req.rawStatus === 'FLAGGED'
                                                                ? 'Flagged'
                                                                : req.rawStatus === 'DEFICIENT'
                                                                    ? 'Deficient'
                                                                    : req.rawStatus === 'SUBMITTED' || req.fileName
                                                                        ? 'Submitted'
                                                                        : 'Pending';

                                                        return (
                                                            <button
                                                                key={req.id}
                                                                type="button"
                                                                onClick={() => openRequirementModal(req)}
                                                                className="w-full flex items-center justify-between gap-4 p-5 rounded-xl bg-gray-50/50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800 transition-all hover:border-primary-900/30 hover:bg-white dark:hover:bg-gray-800 text-left cursor-pointer group"
                                                            >
                                                                <div className="flex items-center gap-4 text-left min-w-0">
                                                                    <div className={`h-10 w-10 rounded-lg flex items-center justify-center shrink-0 ${
                                                                        req.status === 'Checked'
                                                                            ? 'text-green-600 bg-green-50 dark:bg-green-500/10'
                                                                            : isFlagged
                                                                                ? 'text-red-600 bg-red-50 dark:bg-red-500/10'
                                                                                : 'text-amber-500 bg-amber-50 dark:bg-amber-500/10'
                                                                    }`}>
                                                                        {req.status === 'Checked' ? <CheckCircle2 size={20} /> : isFlagged ? <AlertTriangle size={20} /> : <Clock size={20} />}
                                                                    </div>
                                                                    <div className="min-w-0">
                                                                        <p className={`text-xs font-black uppercase tracking-widest truncate ${req.status === 'Checked' ? 'text-gray-900 dark:text-white' : 'text-gray-700 dark:text-gray-300'}`}>
                                                                            {req.name}
                                                                        </p>
                                                                        {req.fileName ? (
                                                                            <p className="text-[10px] font-bold text-green-600/80 dark:text-green-400/80 uppercase tracking-widest mt-1 truncate">
                                                                                Proof: {req.fileName}
                                                                            </p>
                                                                        ) : (
                                                                            <p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1 truncate group-hover:text-primary-900 dark:group-hover:text-primary-400">
                                                                                Click to view details{isActiveTerm && req.status !== 'Checked' ? ' or submit proof' : ''}
                                                                            </p>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                                <div className="flex items-center gap-2 shrink-0">
                                                                    <Badge color={badgeColor} className="rounded-full px-3 py-1 text-[8px] font-black uppercase tracking-widest">
                                                                        {badgeText}
                                                                    </Badge>
                                                                    <Eye size={14} className="text-gray-300 group-hover:text-primary-900 dark:group-hover:text-primary-400 transition-colors" />
                                                                </div>
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </>
                            )}
                        </div>
                    </Card>


                    {/* Office Holds */}
                    <Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-10 rounded-xl">
                        <div className="flex items-center gap-4 mb-8 text-left">
                            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400">
                                <Building2 size={24} />
                            </div>
                            <div>
                                <h3 className="text-xl font-black text-gray-900 dark:text-white uppercase tracking-tight">Office Holds</h3>
                                <p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">
                                    {blockingOfficeHoldCount} active hold{blockingOfficeHoldCount === 1 ? '' : 's'} blocking clearance
                                </p>
                            </div>
                        </div>

                        {officeHolds.length === 0 ? (
                            <div className="text-center py-10 rounded-lg bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800">
                                <p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">No office holds on record.</p>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {officeHolds.map((hold) => (
                                    <div key={hold.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-5 rounded-xl bg-gray-50/50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800 text-left">
                                        <div className="space-y-1">
                                            <p className="text-xs font-black uppercase tracking-widest text-gray-900 dark:text-white">{hold.officeName}</p>
                                            <p className="text-xs font-medium text-gray-600 dark:text-gray-400">{hold.reason}</p>
                                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                                                {hold.termLabel || 'All terms'} · Placed {new Date(hold.createdAt).toLocaleDateString()}
                                            </p>
                                        </div>
                                        <Badge color={hold.status === 'ACTIVE' ? 'failure' : 'success'} className="rounded-full px-3 py-1 text-[8px] font-black uppercase tracking-widest self-start sm:self-center">
                                            {hold.status}
                                        </Badge>
                                    </div>
                                ))}
                            </div>
                        )}
                    </Card>

                    {/* Violation Records */}
                    <Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-10 rounded-xl">
                        <div className="flex items-center gap-4 mb-8 text-left">
                            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400">
                                <ShieldAlert size={24} />
                            </div>
                            <h3 className="text-xl font-black text-gray-900 dark:text-white uppercase tracking-tight">Violation Records</h3>
                        </div>

                        {loading ? (
                            <p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest text-center py-6">Loading...</p>
                        ) : violations.length === 0 ? (
                            <div className="text-center py-10 rounded-lg bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800">
                                <p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">No violation records on file.</p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left">
                                    <thead>
                                        <tr className="border-b border-gray-100 dark:border-gray-800">
                                            <th className="pb-4 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Offense</th>
                                            <th className="pb-4 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Source</th>
                                            <th className="pb-4 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Date</th>
                                            <th className="pb-4 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Severity</th>
                                            <th className="pb-4 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] text-right">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                                        {paginatedViolations.map((v) => (
                                            <tr key={v.id}>
                                                <td className="py-3 pr-4">
                                                    <p className="text-sm font-black text-gray-900 dark:text-white uppercase tracking-tight">{v.offenseTitle}</p>
                                                    {v.caseNumber ? (
                                                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-1">{v.caseNumber}</p>
                                                    ) : null}
                                                </td>
                                                <td className="py-3 pr-4">
                                                    <span className="inline-flex px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300">
                                                        {v.orgName ? v.orgName : 'SAS / Student Affairs'}
                                                    </span>
                                                </td>
                                                <td className="py-3 pr-4">
                                                    <p className="text-xs font-bold text-gray-400 uppercase tracking-widest whitespace-nowrap">
                                                        {new Date(v.incidentDate).toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' })}
                                                    </p>
                                                </td>
                                                <td className="py-3 pr-4">
                                                    <span className={`inline-flex px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest ${VIOLATION_SEVERITY_BADGE[v.severity] ?? ''}`}>
                                                        {v.severity}
                                                    </span>
                                                </td>
                                                <td className="py-3 text-right">
                                                    <span className={`inline-flex px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest ${VIOLATION_STATUS_BADGE[v.status] ?? ''}`}>
                                                        {violationStatusLabel(v.status)}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                                <TablePagination page={vioPage} totalPages={vioTotalPages} totalItems={vioTotalItems} pageSize={vioPageSize} onPageChange={setVioPage} />
                            </div>
                        )}
                    </Card>
                </div>

                <div className="space-y-10">
                    {/* Organization Memberships */}
                    <Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-8 rounded-xl">
                        <div className="flex items-center gap-4 mb-8 text-left">
                            <div className="p-3 rounded-lg bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400 font-black">
                                <Users size={20} />
                            </div>
                            <h3 className="text-lg font-black text-gray-900 dark:text-white uppercase tracking-tight">Organization Memberships</h3>
                        </div>

                        <div className="space-y-4">
                            {loading ? (
                                <p className="text-center py-8 text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Loading...</p>
                            ) : organizations.length === 0 ? (
                                <p className="text-center py-8 text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">No organization memberships on file.</p>
                            ) : organizations.map(org => (
                                <div key={org.id} className="flex items-center gap-4 p-5 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800 transition-all">
                                    <div className="h-10 w-10 rounded-lg flex items-center justify-center bg-white dark:bg-gray-900 text-primary-900 dark:text-primary-400 shadow-sm border border-gray-100 dark:border-gray-800">
                                        <BookOpen size={18} />
                                    </div>
                                    <div className="text-left">
                                        <h4 className="text-xs font-black text-gray-900 dark:text-white uppercase tracking-tight">{org.name}</h4>
                                        <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">{org.role}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </Card>

                    {/* Student Handbook — download official guidelines */}
                    <Card
                        className="border-none shadow-sm bg-white dark:bg-gray-900 p-8 rounded-xl text-left cursor-pointer group hover:shadow-md transition-all border border-transparent hover:border-primary-900/10"
                        onClick={() => {
                            setShowRulebookModal(true);
                            loadGuidelines();
                        }}
                    >
                        <div className="flex items-center justify-between mb-4">
                            <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400">
                                <FileText size={20} />
                            </div>
                            <span className="text-[10px] font-black uppercase tracking-wider text-primary-600 dark:text-primary-400 bg-primary-50 dark:bg-primary-900/30 px-2.5 py-1 rounded-lg">
                                Downloadable
                            </span>
                        </div>
                        <div className="space-y-1">
                            <h3 className="text-lg font-black text-gray-900 dark:text-white uppercase tracking-tight">Student Handbook</h3>
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Academic Manuals & Guidelines</p>
                        </div>
                    </Card>

                    {/* System Integrity */}
                    <Card className="border-none shadow-sm bg-primary-900 dark:bg-primary-950 p-8 rounded-xl text-left relative overflow-hidden">
                        <div className="absolute top-0 right-0 p-8 opacity-10 text-white pointer-events-none">
                            <History size={80} />
                        </div>
                        <div className="relative z-10 space-y-4">
                            <div className="flex items-center gap-2 text-[10px] font-black text-primary-200 uppercase tracking-[0.2em]">
                                <Activity size={12} />
                                System Integrity
                            </div>
                            <p className="text-xs font-bold text-white leading-relaxed opacity-90">
                                All data presented is fetched in real-time from the Registrar and Student Affairs database.
                            </p>
                            <div className="pt-4 border-t border-white/10 flex items-center gap-3">
                                <div className="h-2 w-2 rounded-full bg-green-400 animate-pulse" />
                                <span className="text-[9px] font-black uppercase tracking-widest text-primary-100">Live Synchronization</span>
                            </div>
                        </div>
                    </Card>
                </div>
            </div>

            {/* Requirement Detail & Proof Submission Modal */}
            <CustomModal
                show={!!selectedRequirement}
                onClose={() => { if (!uploadingProof) setSelectedRequirement(null); }}
                title={selectedRequirement?.name || 'Requirement Details'}
                subtitle={`${selectedRequirement?.category || 'Clearance'} • ${selectedRequirement?.code || ''}`}
                icon={CheckCircle2}
            >
                {selectedRequirement ? (
                    <div className="space-y-6 text-left">
                        <div className="grid grid-cols-2 gap-4 p-4 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-100 dark:border-gray-800">
                            <div>
                                <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">Status</p>
                                <p className="text-sm font-black uppercase tracking-tight text-gray-900 dark:text-white mt-1">
                                    {selectedRequirement.rawStatus}
                                </p>
                            </div>
                            <div>
                                <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">Category</p>
                                <p className="text-sm font-black uppercase tracking-tight text-gray-900 dark:text-white mt-1">
                                    {selectedRequirement.category}
                                </p>
                            </div>
                            {selectedRequirement.verifiedBy ? (
                                <div>
                                    <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">Verified By</p>
                                    <p className="text-xs font-bold text-gray-700 dark:text-gray-300 mt-1">{selectedRequirement.verifiedBy}</p>
                                </div>
                            ) : null}
                            {selectedRequirement.verifiedAt ? (
                                <div>
                                    <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">Verified At</p>
                                    <p className="text-xs font-bold text-gray-700 dark:text-gray-300 mt-1">
                                        {new Date(selectedRequirement.verifiedAt).toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' })}
                                    </p>
                                </div>
                            ) : null}
                        </div>

                        {selectedRequirement.description ? (
                            <div className="space-y-1">
                                <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">Description</p>
                                <p className="text-sm font-medium text-gray-700 dark:text-gray-300 leading-relaxed">
                                    {selectedRequirement.description}
                                </p>
                            </div>
                        ) : null}

                        {selectedRequirement.remarks ? (
                            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-900/40 space-y-1">
                                <p className="text-[10px] font-black uppercase tracking-widest text-amber-700 dark:text-amber-400">Reviewer Remarks</p>
                                <p className="text-xs font-bold text-amber-900 dark:text-amber-200">{selectedRequirement.remarks}</p>
                            </div>
                        ) : null}

                        {selectedRequirement.fileName ? (
                            <div className="flex items-center justify-between gap-4 p-4 rounded-xl bg-green-50/70 dark:bg-green-900/20 border border-green-200 dark:border-green-900/30">
                                <div className="min-w-0">
                                    <p className="text-[10px] font-black uppercase tracking-widest text-green-700 dark:text-green-400">Submitted Proof</p>
                                    <p className="text-xs font-bold text-gray-900 dark:text-white truncate mt-1">{selectedRequirement.fileName}</p>
                                </div>
                                <button
                                    type="button"
                                    disabled={downloadingProof}
                                    onClick={() => handleDownloadProof(selectedRequirement.id)}
                                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white dark:bg-gray-900 border border-green-200 dark:border-green-800 text-[10px] font-black uppercase tracking-widest text-green-700 dark:text-green-400 hover:bg-green-600 hover:text-white transition-colors shrink-0"
                                >
                                    {downloadingProof ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                                    Download
                                </button>
                            </div>
                        ) : null}

                        {proofError ? (
                            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-900/20 text-xs font-bold text-red-600 dark:text-red-400">
                                {proofError}
                            </div>
                        ) : null}

                        {isActiveTerm && selectedRequirement.rawStatus !== 'CLEARED' ? (
                            <form onSubmit={handleUploadProof} className="space-y-4 pt-4 border-t border-gray-100 dark:border-gray-800">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                                        {selectedRequirement.fileName ? 'Replace Submitted Proof' : 'Submit Proof Document'}
                                    </label>
                                    <input
                                        type="file"
                                        accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                                        onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
                                        className="block w-full text-xs text-gray-600 dark:text-gray-300 file:mr-4 file:py-2.5 file:px-4 file:rounded-lg file:border-0 file:text-[10px] file:font-black file:uppercase file:tracking-widest file:bg-primary-900/10 file:text-primary-900 dark:file:bg-primary-400/10 dark:file:text-primary-400 hover:file:bg-primary-900/20 cursor-pointer"
                                    />
                                </div>
                                <div className="flex justify-end gap-3">
                                    <button
                                        type="button"
                                        onClick={() => setSelectedRequirement(null)}
                                        className="px-5 py-2.5 rounded-lg bg-gray-100 dark:bg-gray-800 text-[10px] font-black uppercase tracking-widest text-gray-600 dark:text-gray-300"
                                    >
                                        Close
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={!uploadFile || uploadingProof}
                                        className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-primary-900 hover:bg-black text-white text-[10px] font-black uppercase tracking-widest disabled:opacity-50"
                                    >
                                        {uploadingProof ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                                        {uploadingProof ? 'Uploading...' : 'Submit Proof'}
                                    </button>
                                </div>
                            </form>
                        ) : null}
                    </div>
                ) : null}
            </CustomModal>

            {/* Student Handbook Modal */}
            <CustomModal
                show={showRulebookModal}
                onClose={() => setShowRulebookModal(false)}
                title="Student Handbook"
                subtitle="Academic Manuals & Guidelines"
                icon={FileText}
            >
                <div className="space-y-6 text-left">
                    <div className="rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-100 dark:border-amber-900/30 px-6 py-5">
                        <p className="text-xs font-bold text-amber-700 dark:text-amber-400 leading-relaxed">
                            Official student handbooks, policies, and clearance manuals published by the Student Affairs and Services (SAS) Office. You may download these for your reference.
                        </p>
                    </div>

                    <div className="space-y-3">
                        {guidelinesLoading ? (
                            <div className="py-12 text-center text-xs font-bold text-gray-400 uppercase tracking-widest">
                                Loading student handbooks...
                            </div>
                        ) : guidelines.length === 0 ? (
                            <div className="py-10 text-center rounded-lg border-2 border-dashed border-gray-200 dark:border-gray-700 p-8 space-y-2">
                                <FileText size={32} className="mx-auto text-gray-300 dark:text-gray-600" />
                                <p className="text-sm font-black text-gray-700 dark:text-gray-300 uppercase tracking-tight">No Handbooks Available Yet</p>
                                <p className="text-xs font-medium text-gray-400 max-w-sm mx-auto">
                                    Official digital handbooks will appear here once published by the SAS Office.
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                                {guidelines.map((doc) => (
                                    <div
                                        key={doc.id}
                                        className="p-5 rounded-lg bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 hover:border-primary-900/40 transition-all flex items-center justify-between group gap-4"
                                    >
                                        <div className="flex items-center gap-4 min-w-0">
                                            <div className="p-3 rounded-lg bg-white dark:bg-gray-900 text-gray-400 group-hover:text-primary-900 dark:group-hover:text-primary-400 transition-colors shrink-0 shadow-sm">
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
                                                    {doc.fileName} • {formatBytes(doc.fileSize)}
                                                </p>
                                                {doc.description && (
                                                    <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mt-1 line-clamp-1">
                                                        {doc.description}
                                                    </p>
                                                )}
                                            </div>
                                        </div>

                                        <button
                                            type="button"
                                            title="Download handbook"
                                            disabled={downloadingId === doc.id}
                                            onClick={() => handleDownloadGuideline(doc.id, doc.fileName)}
                                            className="p-3 rounded-lg bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-200 hover:bg-primary-900 hover:text-white dark:hover:bg-primary-600 transition-colors shadow-sm shrink-0 border border-gray-100 dark:border-gray-700"
                                        >
                                            {downloadingId === doc.id ? (
                                                <Loader2 size={18} className="animate-spin text-primary-600" />
                                            ) : (
                                                <Download size={18} />
                                            )}
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </CustomModal>

            {/* Cleared toast */}
            {overallClearance === 'CLEARED' && (
                <div className="fixed bottom-10 right-10 z-50">
                    <Toast className="rounded-xl shadow-2xl shadow-green-500/30 border border-green-100 dark:border-green-800">
                        <div className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-green-100 text-green-500 dark:bg-green-800 dark:text-green-200">
                            <Check className="h-6 w-6" />
                        </div>
                        <div className="ml-4 text-left">
                            <p className="text-sm font-black text-gray-900 dark:text-white uppercase tracking-tight">Status Update</p>
                            <p className="text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest mt-1">Authorized for Clearance</p>
                        </div>
                    </Toast>
                </div>
            )}
        </div>
    );
};

export default StudentDashboard;
