import React, { useState, useEffect, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { 
    ChevronLeft, 
    Mail, 
    BookOpen, 
    Calendar as CalendarIcon, 
    IdCard, 
    CheckCircle2, 
    Clock, 
    Users, 
    ShieldAlert,
    Building2,
    AlertTriangle,
    Download,
    Plus,
} from "lucide-react";
import { Card, Badge } from "flowbite-react";
import { api, type StudentDetailResponse, type ViolationRecord } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import LogViolationModal from "../../components/org/LogViolationModal";

const OrgStudentDetail: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { user: currentUser } = useAuth();

    const [detail, setDetail] = useState<StudentDetailResponse | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [downloading, setDownloading] = useState(false);
    const [slipError, setSlipError] = useState<string | null>(null);
    const [showLogViolation, setShowLogViolation] = useState(false);
    const [violations, setViolations] = useState<ViolationRecord[]>([]);
    const [termsList, setTermsList] = useState<Array<{ id: string; academicYear: string; term: string; isActive: boolean }>>([]);
    const [selectedTermId, setSelectedTermId] = useState<string>("");

    const orgCode = currentUser?.profile.orgCode || "";
    const orgName = currentUser?.profile.orgName || "Organization";

    // Load terms once; default to active term.
    useEffect(() => {
        api.terms.getAll()
            .then((terms) => {
                setTermsList(terms);
                const active = terms.find((t) => t.isActive);
                if (active) setSelectedTermId(active.id);
            })
            .catch(() => { /* non-critical */ });
    }, []);

    useEffect(() => {
        let cancelled = false;
        const load = async () => {
            if (!id) return;
            try {
                const res = await api.students.getById(id, selectedTermId || undefined);
                if (!cancelled) {
                    setDetail(res);
                    setViolations(res.violations ?? []);
                    setError(null);
                }
            } catch (err) {
                console.warn("Failed to load member record:", err);
                if (!cancelled) setError("Could not load this member's profile. It may not exist.");
            } finally {
                if (!cancelled) setLoading(false);
            }
        };
        load();
        return () => {
            cancelled = true;
        };
    }, [id, selectedTermId]);


    // Codes of the requirements this organization added itself (Membership Fee, etc.).
    const [orgRequirementCodes, setOrgRequirementCodes] = useState<string[]>([]);
    const orgLookupKey = currentUser?.profile.orgId || orgCode;

    useEffect(() => {
        if (!orgLookupKey) return;
        api.organizations.getCustomRequirements(orgLookupKey)
            .then((defs) => setOrgRequirementCodes(defs.map((d) => d.code)))
            .catch(() => { /* non-critical */ });
    }, [orgLookupKey]);

    // Every requirement that belongs to this organization: its clearance requirement
    // plus any requirement definitions the org created.
    const orgReqs = useMemo(() => {
        if (!detail) return [];
        const patternCode = `req_${orgCode.toLowerCase()}`;
        const explicit = detail.requirements.filter(
            (r) =>
                r.code === patternCode ||
                r.code === orgCode ||
                orgRequirementCodes.includes(r.code)
        );
        if (explicit.length > 0) return explicit;

        // Fallback for older data: any requirement tagged as an organization requirement.
        return detail.requirements.filter((r) => r.category === 'ORGANIZATION');
    }, [detail, orgCode, orgRequirementCodes]);

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[400px]">
                <p className="text-gray-500 font-bold uppercase tracking-widest text-sm text-center">Loading Member Data...</p>
            </div>
        );
    }

    if (error || !detail) {
        return (
            <div className="space-y-8 pb-16 max-w-5xl mx-auto">
                <div className="flex items-center gap-4">
                    <button
                        onClick={() => navigate("/org/students")}
                        className="p-3 rounded-2xl bg-white dark:bg-gray-900 text-gray-500 hover:text-primary-900 dark:hover:text-primary-400 transition-colors shadow-sm border border-gray-100 dark:border-gray-800"
                    >
                        <ChevronLeft size={20} />
                    </button>
                    <h1 className="text-2xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Member Profile</h1>
                </div>
                <div className="flex items-center gap-3 p-8 rounded-4xl bg-red-50 dark:bg-red-900/10 text-red-600 dark:text-red-400">
                    <AlertTriangle size={20} />
                    <p className="text-sm font-bold">{error || "Member not found."}</p>
                </div>
            </div>
        );
    }

    const studentInfo = {
        firstName: detail.firstName || "",
        lastName: detail.lastName || "",
        email: `${(detail.firstName || "").toLowerCase()}.${(detail.lastName || "").toLowerCase()}@omsc.edu.ph`,
        schoolId: detail.studentId || detail.loginId || "",
        course: detail.course || "",
        department: detail.department || "N/A",
        status: detail.status || "Active",
        year: detail.year || "N/A",
        section: detail.section || "N/A",
        campus: detail.campus || "N/A",
        memberSince: detail.academicHistory?.[0]?.academicYear || "—",
    };

    const overallClearance =
        orgReqs.length > 0 && orgReqs.every((r) => r.status === 'CLEARED') ? 'CLEARED' : 'PENDING';

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-32 max-w-5xl mx-auto">
            {/* Header Navigation */}
            <div className="flex items-center gap-4 flex-wrap">
                <button
                    onClick={() => navigate("/org/students")}
                    className="p-3 rounded-2xl bg-white dark:bg-gray-900 text-gray-500 hover:text-primary-900 dark:hover:text-primary-400 transition-colors shadow-sm border border-gray-100 dark:border-gray-800"
                >
                    <ChevronLeft size={20} />
                </button>
                <h1 className="text-2xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Member Profile</h1>

                <div className="ml-auto flex items-center gap-3 flex-wrap">
                    {termsList.length > 1 && (
                        <select
                            value={selectedTermId}
                            onChange={(e) => setSelectedTermId(e.target.value)}
                            className="text-xs font-bold uppercase tracking-widest bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-primary-900/20"
                        >
                            {termsList.map((t) => (
                                <option key={t.id} value={t.id}>
                                    {t.academicYear} {t.term.replace('_SEMESTER','').replace('FIRST','1st Sem').replace('SECOND','2nd Sem').replace('SUMMER','Summer')}{t.isActive ? ' (Active)' : ''}
                                </option>
                            ))}
                        </select>
                    )}
                    <button
                        onClick={async () => {
                            if (!id) return;
                            setSlipError(null);
                            setDownloading(true);
                            try {
                                await api.students.downloadClearanceSlip(id);
                            } catch (err) {
                                setSlipError(err instanceof Error ? err.message : "Download failed");
                            } finally {
                                setDownloading(false);
                            }
                        }}
                        disabled={downloading}
                        className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-xs font-black uppercase tracking-widest text-gray-500 hover:text-gray-900 dark:hover:text-white transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <Download size={16} />
                        {downloading ? "Preparing…" : "Download Slip"}
                    </button>
                    {slipError ? (
                        <p className="text-right text-[11px] font-bold text-red-600 dark:text-red-400 uppercase tracking-wider mt-2">
                            {slipError}
                        </p>
                    ) : null}
                </div>

            </div>

            {/* Profile Hero Section */}
            <div className="relative group overflow-hidden bg-white dark:bg-gray-900 rounded-4xl shadow-sm border border-gray-100 dark:border-gray-800 p-8 md:p-12">
                <div className="absolute top-0 right-0 p-12 opacity-[0.03] dark:opacity-[0.05] pointer-events-none text-gray-900 dark:text-white">
                    <Users size={180} />
                </div>
                
                <div className="relative flex flex-col md:flex-row items-center md:items-start gap-8 md:gap-12">
                    <div className="h-32 w-32 md:h-40 md:w-40 rounded-[2.5rem] bg-linear-to-br from-primary-600 to-primary-900 text-white flex items-center justify-center font-black text-4xl shadow-2xl shadow-primary-900/20 ring-8 ring-primary-50 dark:ring-primary-900/10">
                        {studentInfo.firstName[0]}{studentInfo.lastName[0]}
                    </div>
                    
                    <div className="flex-1 text-center md:text-left space-y-4">
                        <div className="space-y-1">
                            <h2 className="text-4xl md:text-5xl font-black text-gray-900 dark:text-white uppercase tracking-tighter leading-none">
                                {studentInfo.firstName} {studentInfo.lastName}
                            </h2>
                            
                            <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 pt-2">
                                <Badge color={studentInfo.status === 'Active' ? 'success' : 'failure'} className="rounded-full px-4 py-1.5 text-[10px] font-black uppercase tracking-widest">
                                    {studentInfo.status}
                                </Badge>
                                <Badge color={overallClearance === 'CLEARED' ? 'success' : 'warning'} className="rounded-full px-4 py-1.5 text-[10px] font-black uppercase tracking-widest border border-current animate-pulse">
                                    Organization Status: {overallClearance}
                                </Badge>
                                <span className="h-1 w-1 rounded-full bg-gray-300 dark:text-gray-600" />
                                <span className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
                                    ID: {studentInfo.schoolId}
                                </span>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-center md:justify-start gap-6 pt-4">
                            <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400">
                                <Mail size={14} className="text-primary-900" />
                                <span className="text-xs font-bold tracking-tight">{studentInfo.email}</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="space-y-8">
                {/* Academic Info Section */}
                <Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-6 rounded-4xl">
                    <div className="flex items-center gap-3 mb-8 text-left">
                        <div className="p-2 rounded-xl bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
                            <IdCard size={20} />
                        </div>
                        <h3 className="text-lg font-black text-gray-900 dark:text-white uppercase tracking-tight">Academic Information</h3>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
                        {[
                            { label: "College / Department", value: studentInfo.department, icon: Building2 },
                            { label: "Academic Program", value: studentInfo.course, icon: BookOpen },
                            { label: "Year Level", value: studentInfo.year, icon: CalendarIcon },
                            { label: "Section", value: studentInfo.section, icon: Users },
                            { label: "Campus", value: studentInfo.campus, icon: Building2 },
                            { label: "Member Since", value: studentInfo.memberSince, icon: Clock },
                        ].map((field, idx) => (
                            <div key={idx} className="space-y-3 text-left">
                                <div className="flex items-center gap-2 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">
                                    <field.icon size={12} />
                                    {field.label}
                                </div>
                                <p className="text-base font-bold text-gray-900 dark:text-gray-100 tracking-tight">
                                    {field.value}
                                </p>
                            </div>
                        ))}
                    </div>
                </Card>

                {/* Organization Requirements Section */}
                <Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-6 rounded-4xl">
                    <div className="flex items-center justify-between mb-8">
                        <div className="flex items-center gap-3">
                            <div className="p-2 rounded-xl bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
                                <CheckCircle2 size={20} />
                            </div>
                            <h3 className="text-lg font-black text-gray-900 dark:text-white uppercase tracking-tight">Organization Requirements</h3>
                        </div>
                    </div>

                    {orgReqs.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {orgReqs.map((req) => (
                                <div key={req.id} className="flex items-center justify-between group p-5 rounded-3xl bg-gray-50/50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800 transition-all">
                                    <div className="flex items-center gap-4 text-left">
                                        <div className={`h-10 w-10 rounded-xl flex items-center justify-center transition-all ${
                                            req.status === 'CLEARED'
                                                ? 'text-green-600 bg-green-50 dark:bg-green-500/10'
                                                : 'text-amber-500 bg-amber-50 dark:bg-amber-500/10'
                                        }`}>
                                            {req.status === 'CLEARED' ? <CheckCircle2 size={20} /> : <Clock size={20} />}
                                        </div>
                                        <div>
                                            <p className={`text-xs font-black uppercase tracking-widest ${req.status === 'CLEARED' ? 'text-gray-900 dark:text-white' : 'text-gray-500 dark:text-gray-400'}`}>
                                                {req.name}
                                            </p>
                                            <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">
                                                {req.status === 'CLEARED'
                                                    ? `Verified${req.verifiedAt ? ` · ${new Date(req.verifiedAt).toLocaleDateString()}` : ""}${req.verifiedBy ? ` by ${req.verifiedBy}` : ""}`
                                                    : 'Pending Verification'}
                                            </p>
                                        </div>
                                    </div>
                                    <Badge color={req.status === 'CLEARED' ? 'success' : 'warning'} className="rounded-full px-3 py-1 text-[8px] font-black uppercase tracking-widest">
                                        {req.status}
                                    </Badge>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="flex items-center gap-3 p-5 rounded-3xl bg-gray-50/50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800">
                            <Clock size={18} className="text-amber-500" />
                            <p className="text-sm font-bold text-gray-600 dark:text-gray-400">
                                No {orgName} clearance record for this student yet.
                            </p>
                        </div>
                    )}
                </Card>

                {/* Violation Records Section */}
                <Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-6 rounded-4xl">
                    <div className="flex items-center justify-between mb-8">
                        <div className="flex items-center gap-3 text-left">
                            <div className="p-2 rounded-xl bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400">
                                <ShieldAlert size={20} />
                            </div>
                            <h3 className="text-lg font-black text-gray-900 dark:text-white uppercase tracking-tight">Organization Violations</h3>
                        </div>
                        <button
                            type="button"
                            onClick={() => setShowLogViolation(true)}
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-red-600 hover:bg-red-700 dark:bg-red-700 dark:hover:bg-red-600 text-white text-[10px] font-black uppercase tracking-widest shadow-lg shadow-red-600/20 transition-all active:scale-95"
                        >
                            <Plus size={14} />
                            Log Violation
                        </button>
                    </div>

                    {violations.length === 0 ? (
                        <div className="flex flex-col items-center gap-4 py-10 text-center">
                            <div className="p-5 rounded-full bg-gray-50 dark:bg-gray-800 text-gray-300 dark:text-gray-600">
                                <ShieldAlert size={28} />
                            </div>
                            <p className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">No violation records</p>
                            <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
                                No violations filed by {orgName} against this member
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {violations.map((v) => {
                                const severityStyles: Record<string, string> = {
                                    MINOR: "bg-yellow-50 text-yellow-700 ring-yellow-600/20 dark:bg-yellow-900/20 dark:text-yellow-400",
                                    MODERATE: "bg-orange-50 text-orange-700 ring-orange-600/20 dark:bg-orange-900/20 dark:text-orange-400",
                                    MAJOR: "bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-900/20 dark:text-red-400",
                                    GRAVE: "bg-rose-100 text-rose-900 ring-rose-800/20 dark:bg-rose-900/30 dark:text-rose-300",
                                };
                                const statusStyles: Record<string, string> = {
                                    UNDER_INVESTIGATION: "bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-900/20 dark:text-amber-400",
                                    ACTIVE_RECORD: "bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-900/20 dark:text-red-400",
                                    RESOLVED: "bg-green-50 text-green-700 ring-green-600/20 dark:bg-green-900/20 dark:text-green-400",
                                    DISMISSED: "bg-gray-50 text-gray-500 ring-gray-400/20 dark:bg-gray-800 dark:text-gray-400",
                                    EXPUNGED: "bg-gray-50 text-gray-400 ring-gray-300/20 dark:bg-gray-800/50 dark:text-gray-500",
                                };
                                return (
                                    <div
                                        key={v.id}
                                        className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 p-5 rounded-3xl bg-gray-50/50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800"
                                    >
                                        <div className="flex-1 space-y-2 text-left">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className={`inline-flex rounded-xl px-3 py-1 text-[9px] font-black uppercase tracking-widest ring-1 ring-inset ${severityStyles[v.severity] || ""}`}>
                                                    {v.severity}
                                                </span>
                                                <span className={`inline-flex rounded-xl px-3 py-1 text-[9px] font-black uppercase tracking-widest ring-1 ring-inset ${statusStyles[v.status] || ""}`}>
                                                    {v.status.replace(/_/g, " ")}
                                                </span>
                                            </div>
                                            <p className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">{v.offenseTitle}</p>
                                            <p className="text-xs font-medium text-gray-500 dark:text-gray-400 line-clamp-2">{v.description}</p>
                                            {v.sanctionDetails && (
                                                <p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
                                                    Sanction: {v.sanctionDetails}
                                                </p>
                                            )}
                                        </div>
                                        <div className="shrink-0 text-right space-y-1">
                                            <p className="text-[9px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">
                                                {new Date(v.incidentDate).toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" })}
                                            </p>
                                            <p className="text-[9px] font-bold text-gray-300 dark:text-gray-600 uppercase tracking-widest font-mono">
                                                {v.caseNumber}
                                            </p>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </Card>
            </div>

            {/* Sticky Footer Actions */}
            <div className="sticky bottom-0 z-30 bg-white/80 dark:bg-gray-950/80 backdrop-blur-xl border-t border-gray-100 dark:border-gray-800 p-6 flex justify-center -mx-6 md:-mx-10 lg:-mx-16 -mb-6 md:-mb-10 lg:-mb-16">
                <div className="w-full max-w-5xl flex justify-between items-center px-4">
                    <div className="hidden md:block text-left">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Organization Portal</p>
                        <h4 className="text-sm font-black text-gray-900 dark:text-white uppercase tracking-tight">
                            Member Records View
                        </h4>
                    </div>
                    
                    <div className="flex gap-4 w-full md:w-auto">
                        <button
                            onClick={() => navigate("/org/students")}
                            className="w-full md:w-auto inline-flex items-center justify-center gap-3 px-12 py-4 rounded-2xl bg-gray-900 dark:bg-white text-white dark:text-black text-xs font-black uppercase tracking-widest shadow-2xl transition-transform active:scale-95"
                        >
                            <ChevronLeft size={18} />
                            Back to Directory
                        </button>
                    </div>
                </div>
            </div>

            {/* Log Violation Modal */}
            {detail && (
                <LogViolationModal
                    show={showLogViolation}
                    onClose={() => setShowLogViolation(false)}
                    studentId={detail.id}
                    studentName={`${studentInfo.firstName} ${studentInfo.lastName}`.trim()}
                    onViolationLogged={async () => {
                        // Refresh violations list from the backend after a new one is filed
                        try {
                            const refreshed = await api.students.getById(detail.id, selectedTermId || undefined);
                            setViolations(refreshed.violations ?? []);
                        } catch {
                            // non-critical refresh failure — violations will show next hard reload
                        }
                    }}
                />
            )}
        </div>
    );
};

export default OrgStudentDetail;
