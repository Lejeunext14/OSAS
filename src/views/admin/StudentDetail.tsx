import React, { useState, useEffect, useMemo } from "react";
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
    Users,
    CreditCard,
    Download
} from "lucide-react";
import { api } from "../../services/api";
import { Card, Badge, TextInput, Select } from "flowbite-react";
import { COURSE_OPTIONS, COURSE_NAMES } from "../../constants/courses";
import { useToast } from "../../context/ToastContext";

interface Requirement {
    id: string;
    name: string;
    status: 'Checked' | 'Pending';
}

interface Violation {
    id: string;
    title: string;
    date: string;
    status: 'Settled' | 'Pending';
}

interface Payment {
    id: string;
    receiptNo: string;
    date: string;
    status: 'PAID' | 'NOT PAID';
}

interface OrgMembership {
    id: string;
    name: string;
    role: string;
}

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
    const [violations, setViolations] = useState<Violation[]>([
        { id: "v1", title: "Late Submission (Major Project)", date: "2024-05-15", status: "Pending" },
        { id: "v2", title: "Dress Code Violation", date: "2024-03-10", status: "Settled" },
    ]);
    const [payments, setPayments] = useState<Payment[]>([
        { id: "p1", receiptNo: "SSG", date: "2025-08-15", status: "PAID" },
        { id: "p2", receiptNo: "PADC", date: "2025-08-15", status: "NOT PAID" },
        { id: "p3", receiptNo: "SciMath Club", date: "2025-08-15", status: "PAID" },
    ]);
    const [organizations, setOrganizations] = useState<OrgMembership[]>([]);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [activeYear, setActiveYear] = useState<string>("");
    const [activeSemester, setActiveSemester] = useState<string>("");
    const [termsList, setTermsList] = useState<Array<{ id: string; academicYear: string; term: string; isActive: boolean }>>([]);

    useEffect(() => {
        api.terms.getAll()
            .then((terms) => {
                setTermsList(terms);
                const active = terms.find((t) => t.isActive);
                if (active) {
                    setActiveYear(active.academicYear);
                    setActiveSemester(formatTerm(active.term));
                }
            })
            .catch(() => { /* Active term is display-only; ignore failures. */ });
    }, []);

    useEffect(() => {
        document.title = `${formData.firstName || "Student"} ${formData.lastName || ""} · Student Profile Viewer`;
    }, [formData.firstName, formData.lastName]);

    useEffect(() => {
        const loadStudentData = async () => {
            if (!id) return;
            setLoadError(null);
            try {
                const liveData = await api.students.getById(id);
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
                        schoolId: liveData.studentId || liveData.loginId,
                        createdAt: liveData.createdAt,
                        course: liveData.course || "BSIT",
                        department: liveData.department || "General Academic",
                        year: liveData.year || "1st Year",
                        section: liveData.section || "A",
                        campus: liveData.campus || "San Jose",
                        status: liveData.status || "Active",
                        bio: liveData.bio,
                    },
                };
                setStudent(studentObj);
                setFormData({
                    firstName: liveData.firstName || "",
                    lastName: liveData.lastName || "",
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
                        name: o.orgName || o.orgCode,
                        role: o.role || 'Member',
                    }))
                );
            } catch (err) {
                setLoadError(err instanceof Error ? err.message : "Could not load this student's record.");
            }
        };

        loadStudentData();
    }, [id]);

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
            } catch (err) {
                console.warn("Requirement toggle API call failed:", err);
                return;
            }
        }
        toast.success("Requirement Updated", currentReq?.name ?? "Status changed");
    };

    const overallClearance = useMemo(() => {
        const allReqsCleared = requirements.every(r => r.status === 'Checked');
        const allViolationsSettled = violations.every(v => v.status === 'Settled');
        const allPaymentsComplete = payments.every(p => p.status === 'PAID');
        
        return allReqsCleared && allViolationsSettled && allPaymentsComplete ? 'CLEARED' : 'PENDING';
    }, [requirements, violations, payments]);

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
                const liveData = await api.students.getById(student.id);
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
                            name: o.orgName || o.orgCode,
                            role: o.role || 'Member',
                        }))
                    );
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
                    className="px-8 py-3 rounded-2xl bg-primary-900 hover:bg-black text-white text-[10px] font-black uppercase tracking-widest transition-colors"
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
                    className="p-3 rounded-2xl bg-white dark:bg-gray-900 text-gray-500 hover:text-primary-900 dark:hover:text-primary-400 transition-colors shadow-sm border border-gray-100 dark:border-gray-800"
                >
                    <ChevronLeft size={20} />
                </button>
                <h1 className="text-2xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Student Profile</h1>
                <div className="flex items-center gap-3 ml-auto">
                    <Select
                        value={activeYear}
                        onChange={(e) => setActiveYear(e.target.value)}
                        className="w-40 [&>div>select]:rounded-2xl [&>div>select]:border-gray-100 [&>div>select]:bg-white dark:[&>div>select]:bg-gray-900 [&>div>select]:text-xs [&>div>select]:font-bold [&>div>select]:uppercase [&>div>select]:tracking-widest"
                    >
                        <option value="">-- Year --</option>
                        {Array.from(new Set(termsList.map((t) => t.academicYear))).map((year) => (
                            <option key={year} value={year}>{year}</option>
                        ))}
                    </Select>
                    <Select
                        value={activeSemester}
                        onChange={(e) => setActiveSemester(e.target.value)}
                        className="w-40 [&>div>select]:rounded-2xl [&>div>select]:border-gray-100 [&>div>select]:bg-white dark:[&>div>select]:bg-gray-900 [&>div>select]:text-xs [&>div>select]:font-bold [&>div>select]:uppercase [&>div>select]:tracking-widest"
                    >
                        <option value="">-- Sem --</option>
                        <option value="1st Sem">1st Sem</option>
                        <option value="2nd Sem">2nd Sem</option>
                        <option value="Summer">Summer</option>
                    </Select>
                </div>
                </div>

            {/* Profile Hero Section */}
            <div className="relative group overflow-hidden bg-white dark:bg-gray-900 rounded-4xladow-sm border border-gray-100 dark:border-gray-800 p-8 md:p-12">
                <div className="absolute top-0 right-0 p-12 opacity-[0.03] dark:opacity-[0.05] pointer-events-none text-gray-900 dark:text-white">
                    <User size={180} />
                </div>
                
                <div className="relative flex flex-col md:flex-row items-center md:items-start gap-8 md:gap-12">
                    <div className="h-32 w-32 md:h-40 md:w-40 rounded-[2.5rem] bg-linear-to-br from-primary-600 to-primary-900 text-white flex items-center justify-center font-black text-4xl shadow-2xl shadow-primary-900/20 ring-8 ring-primary-50 dark:ring-primary-900/10">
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
                                <Badge color={formData.status === 'ACTIVE' ? 'success' : 'failure'} className="rounded-full px-4 py-1.5 text-[10px] font-black uppercase tracking-widest">
                                    {statusLabel(formData.status)}
                                </Badge>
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
                {/* Information Section */}
                <Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-6 rounded-4xl">
                    <div className="flex items-center gap-3 mb-8">
                        <div className="p-2 rounded-xl bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
                            <IdCard size={20} />
                        </div>
                        <h3 className="text-lg font-black text-gray-900 dark:text-white uppercase tracking-tight">Official Information</h3>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
                        {[
                            { label: "Academic Program", value: formData.course, icon: BookOpen, name: "course", type: "select", options: COURSE_OPTIONS.map(c => c.code) },
                            { label: "Campus", value: formData.campus ? `${formData.campus}` : "—", icon: Activity, name: "campus", type: "select", options: ["San Jose", "Sablayan", "Mamburao", "Lubang", "Murtha"] },
                            { label: "Semester", value: activeSemester || "—", icon: CalendarIcon, name: "semester", readOnly: true },
                            { label: "Department", value: formData.department || "—", icon: BookOpen, name: "department" },
                            { label: "Year Level", value: formData.yearLevel || "—", icon: User, name: "yearLevel", type: "select", options: ["1st Year", "2nd Year", "3rd Year", "4th Year"] },
                            { label: "Section", value: formData.section || "—", icon: User, name: "section" },
                            { label: "Student Number", value: formData.schoolId || "—", icon: IdCard, name: "schoolId", readOnly: true },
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
                                                    {field.name === "course" && COURSE_NAMES[opt] ? `${COURSE_NAMES[opt]} (${opt})` : field.name === "status" ? statusLabel(opt) : opt}
                                                </option>
                                            ))}
                                        </Select>
                                    ) : (
                                        <TextInput 
                                            name={field.name} 
                                            value={field.value} 
                                            onChange={handleInputChange}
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
                    <Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-6 rounded-4xl">
                        <div className="flex items-center gap-3 mb-8">
                            <div className="p-2 rounded-xl bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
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
                {/* <Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-6 rounded-4xl">
                    <div className="flex items-center gap-3 mb-6">
                        <div className="p-2 rounded-xl bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
                            <AlertCircle size={20} />
                        </div>
                        <h3 className="text-lg font-black text-gray-900 dark:text-white uppercase tracking-tight">Academic Profile</h3>
                    </div>
                    <p className="text-gray-600 dark:text-gray-400 leading-relaxed font-medium text-left">
                        {student.profile.bio || "No profile information has been provided for this student. This record focuses on academic requirements and clearance tracking."}
                    </p>
                </Card> */}

                {/* Requirements Checklist Section */}
                <Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-6 rounded-4xl">
                    <div className="flex items-center justify-between mb-8">
                        <div className="flex items-center gap-3">
                            <div className="p-2 rounded-xl bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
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

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {requirements.map((req) => (
                            <div key={req.id} className="flex items-center justify-between group p-4 rounded-2xl bg-gray-50/50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800">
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

                {/* Violation Records Section */}
                <Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-6 rounded-4xl">
                    <div className="flex items-center gap-3 mb-8">
                        <div className="p-2 rounded-xl bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
                            <ShieldAlert size={20} />
                        </div>
                        <h3 className="text-lg font-black text-gray-900 dark:text-white uppercase tracking-tight">Violation Records</h3>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead>
                                <tr className="border-b border-gray-100 dark:border-gray-800">
                                    <th className="pb-4 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Offense</th>
                                    <th className="pb-4 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Date</th>
                                    <th className="pb-4 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                                {violations.map((v) => (
                                    <tr key={v.id} className="group">
                                        <td className="py-4">
                                            <p className="text-sm font-bold text-gray-900 dark:text-white uppercase">{v.title}</p>
                                        </td>
                                        <td className="py-4">
                                            <p className="text-xs font-medium text-gray-500">{v.date}</p>
                                        </td>
                                        <td className="py-4">
                                            {isEditing ? (
                                                <Select 
                                                    value={v.status} 
                                                    onChange={(e) => setViolations((prev: Violation[]) => prev.map((item: Violation) => item.id === v.id ? { ...item, status: e.target.value as 'Settled' | 'Pending' } : item))}
                                                    sizing="sm"
                                                >
                                                    <option value="Pending">Pending</option>
                                                    <option value="Settled">Settled</option>
                                                </Select>
                                            ) : (
                                                <Badge color={v.status === 'Settled' ? 'success' : 'failure'} size="xs" className="rounded-full uppercase text-[9px] font-black px-3">
                                                    {v.status}
                                                </Badge>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Card>

                {/* Organizations Section */}
                <Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-6 rounded-4xl">
                    <div className="flex items-center gap-3 mb-8">
                        <div className="p-2 rounded-xl bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
                            <Users size={20} />
                        </div>
                        <h3 className="text-lg font-black text-gray-900 dark:text-white uppercase tracking-tight">Organization Memberships</h3>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {organizations.map((org) => (
                            <div key={org.id} className="p-5 rounded-3xl bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800 flex items-center gap-4">
                                <div className="h-12 w-12 rounded-2xl bg-white dark:bg-gray-900 flex items-center justify-center text-primary-900 dark:text-primary-400 shadow-sm">
                                    <BookOpen size={20} />
                                </div>
                                <div className="text-left">
                                    <h4 className="text-sm font-black text-gray-900 dark:text-white uppercase tracking-tight">{org.name}</h4>
                                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{org.role}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </Card>

                {/* Payment History Section */}
                <Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-8 rounded-4xl">
                    <div className="flex items-center gap-4 mb-8 text-left">
                        <div className="p-3 rounded-2xl bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400">
                            <CreditCard size={20} />
                        </div>
                        <h3 className="text-lg font-black text-gray-900 dark:text-white uppercase tracking-tight">Payment History</h3>
                    </div>

                    <div className="space-y-6">
                        {payments.map((p) => (
                            <div key={p.id} className="flex items-center justify-between group p-2 text-left">
                                <div>
                                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">{p.receiptNo}</p>
                                </div>
                                <div className="flex items-center gap-4">
                                    {isEditing ? (
                                        <Select 
                                            value={p.status} 
                                            onChange={(e) => setPayments((prev: Payment[]) => prev.map((item: Payment) => item.id === p.id ? { ...item, status: e.target.value as 'PAID' | 'NOT PAID' } : item))}
                                            sizing="sm"
                                            className="min-w-[120px]"
                                        >
                                            <option value="NOT PAID">NOT PAID</option>
                                            <option value="PAID">PAID</option>
                                        </Select>
                                    ) : (
                                        <Badge color={p.status === 'PAID' ? 'success' : 'warning'} className="rounded-full px-3 py-1 text-[8px] font-black uppercase tracking-widest">
                                            {p.status}
                                        </Badge>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </Card>
            </div>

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
                                    className="flex-1 md:flex-none inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-xs font-black uppercase tracking-widest text-gray-500 hover:text-gray-900 dark:hover:text-white transition-all"
                                >
                                    <X size={18} />
                                    Discard
                                </button>
                                <button
                                    onClick={handleSave}
                                    className="flex-1 md:flex-none inline-flex items-center justify-center gap-2 px-10 py-3.5 rounded-2xl bg-primary-900 text-white text-xs font-black uppercase tracking-widest shadow-xl shadow-primary-900/20 hover:bg-black transition-all"
                                >
                                    <Save size={18} />
                                    Commit Changes
                                </button>
                            </>
                        ) : (
                            <>
                                <button
                                    onClick={handleDownloadSlip}
                                    disabled={downloading}
                                    className="flex-1 md:flex-none inline-flex items-center justify-center gap-3 px-8 py-4 rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-xs font-black uppercase tracking-widest text-gray-500 hover:text-gray-900 dark:hover:text-white transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    <Download size={18} />
                                    {downloading ? "Preparing…" : "Download Slip"}
                                </button>
                                <button
                                    onClick={() => setIsEditing(true)}
                                    className="w-full md:w-auto inline-flex items-center justify-center gap-3 px-12 py-4 rounded-2xl bg-gray-900 dark:bg-white text-white dark:text-black text-xs font-black uppercase tracking-widest shadow-2xl transition-transform active:scale-95"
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
