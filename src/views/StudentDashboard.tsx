import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Card, Badge, Alert, Toast } from 'flowbite-react';
import { 
  Mail, 
  Phone, 
  BookOpen, 
  Calendar as CalendarIcon, 
  IdCard, 
  CheckCircle2, 
  Clock, 
  Users, 
  CreditCard, 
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
  Upload,
  Loader2
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../services/api';
import StudentProfileEditor from '../components/admin/StudentProfileEditor';
import CustomModal from '../components/shared/CustomModal';

interface Requirement {
    id: string;
    name: string;
    status: 'Checked' | 'Pending';
    fileName?: string | null;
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

const StudentDashboard: React.FC = () => {
    const { user } = useAuth();
    const toast = useToast();
    const profile = user?.profile;
    const [showEditModal, setShowEditModal] = useState(false);
    const [showRulebookModal, setShowRulebookModal] = useState(false);
    const [downloading, setDownloading] = useState(false);
    const [slipError, setSlipError] = useState<string | null>(null);
    
    const [requirements, setRequirements] = useState<Requirement[]>([]);
    const [violations] = useState<Violation[]>([
        { id: "v1", title: "Late Submission (Major Project)", date: "2024-05-15", status: "Pending" },
        { id: "v2", title: "Dress Code Violation", date: "2024-03-10", status: "Settled" },
    ]);
    const [payments] = useState<Payment[]>([
        { id: "p1", receiptNo: "SSG", date: "2025-08-15", status: "PAID" },
        { id: "p2", receiptNo: "PADC", date: "2025-08-15", status: "NOT PAID" },
        { id: "p3", receiptNo: "SciMath Club", date: "2025-08-15", status: "PAID" },
    ]);
    const [organizations, setOrganizations] = useState<OrgMembership[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [uploadingId, setUploadingId] = useState<string | null>(null);
    const [uploadError, setUploadError] = useState<string | null>(null);

    const loadStudentRecord = useCallback(async () => {
        if (!user) {
            setLoading(false);
            return;
        }
        const targetId = user.id || user.studentId;
        if (!targetId) {
            setLoading(false);
            return;
        }
        try {
            const liveData = await api.students.getById(targetId);
            setRequirements(
                (liveData.requirements ?? []).map((r) => ({
                    id: r.id,
                    name: r.name,
                    status: r.status === 'CLEARED' ? ('Checked' as const) : ('Pending' as const),
                    fileName: r.fileName ?? null,
                }))
            );
            setOrganizations(
                (liveData.organizations ?? []).map((o, idx) => ({
                    id: `org-${idx}`,
                    name: o.orgName || o.orgCode,
                    role: o.role || 'Member',
                }))
            );
        } catch (err) {
            setError(err instanceof Error ? err.message : "Could not load your clearance records");
        } finally {
            setLoading(false);
        }
    }, [user]);

    useEffect(() => {
        const t = setTimeout(() => {
            loadStudentRecord();
        }, 0);
        return () => clearTimeout(t);
    }, [loadStudentRecord]);

    const submitProof = async (reqId: string, e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        setUploadingId(reqId);
        setUploadError(null);
        try {
            await api.students.uploadRequirementDocument(reqId, file);
            toast.success("Proof Submitted", `${file.name} uploaded for review`);
            await loadStudentRecord();
        } catch (err) {
            const message = err instanceof Error ? err.message : "Upload failed";
            setUploadError(message);
            toast.error("Upload Failed", message);
        } finally {
            setUploadingId(null);
        }
    };

    const overallClearance = useMemo(() => {
        const allReqsCleared = requirements.length > 0 && requirements.every(r => r.status === 'Checked');
        const allViolationsSettled = violations.length > 0 && violations.every(v => v.status === 'Settled');
        const allPaymentsComplete = payments.length > 0 && payments.every(p => p.status === 'PAID');
        
        return allReqsCleared && allViolationsSettled && allPaymentsComplete ? 'CLEARED' : 'PENDING';
    }, [requirements, violations, payments]);

    if (!user) return null;

    return (
        <div className="space-y-10 animate-in fade-in duration-500 max-w-7xl mx-auto pb-32">
            
            {/* Clearance Notification Banner - Only shows when fully eligible */}
            {overallClearance === 'CLEARED' && (
                <Alert 
                    color="success" 
                    rounded={false} 
                    className="rounded-4xl border-none shadow-2xl shadow-green-500/20 bg-green-50 dark:bg-green-900/20 py-8 px-10 animate-in slide-in-from-top-4 duration-700"
                    icon={Bell}
                >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
                        <div className="text-left">
                            <h3 className="text-2xl font-black text-green-800 dark:text-green-300 uppercase tracking-tighter leading-none mb-2">Clearance Requirements Complete</h3>
                            <p className="text-sm font-bold text-green-700/70 dark:text-green-400/70 uppercase tracking-widest leading-relaxed">
                                All listed requirements have been cleared. You may download your clearance slip.
                            </p>
                        </div>
                        <button className="px-10 py-4 bg-green-600 hover:bg-green-700 text-white rounded-2xl text-xs font-black uppercase tracking-[0.2em] shadow-xl shadow-green-600/30 transition-all active:scale-95">
                            Download Clearance Slip
                        </button>
                    </div>
                </Alert>
            )}

            {/* Profile hero section */}
            <div className="relative group overflow-hidden bg-white dark:bg-gray-900 rounded-4xl shadow-sm border border-gray-100 dark:border-gray-800 p-8 md:p-16">
                <div className="absolute top-0 right-0 p-12 opacity-[0.03] dark:opacity-[0.05] pointer-events-none text-gray-900 dark:text-white">
                    <User size={240} />
                </div>
                
                <div className="relative flex flex-col md:flex-row items-center md:items-start gap-12 md:gap-16">
                    <div className="h-40 w-40 md:h-48 md:w-48 rounded-[3rem] bg-linear-to-br from-primary-600 to-primary-900 text-white flex items-center justify-center font-black text-6xl shadow-2xl shadow-primary-900/30 ring-8 ring-primary-50 dark:ring-primary-900/10">
                        {profile?.firstName?.[0]}{profile?.lastName?.[0]}
                    </div>
                    
                    <div className="flex-1 text-center md:text-left space-y-6">
                        <div className="space-y-2">
                            <h2 className="text-5xl md:text-6xl font-black text-gray-900 dark:text-white uppercase tracking-tighter leading-none">
                                {profile?.firstName} <br/> {profile?.lastName}
                            </h2>
                            
                            <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 pt-4">
                                <Badge color={overallClearance === 'CLEARED' ? 'success' : 'warning'} className="rounded-full px-5 py-2 text-[11px] font-black uppercase tracking-widest border border-current">
                                    Overall: {overallClearance}
                                </Badge>
                                <span className="h-1 w-1 rounded-full bg-gray-300 dark:bg-gray-600" />
                                <span className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
                                    Student ID: {profile?.schoolId}
                                </span>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-center md:justify-start gap-8 pt-6 border-t border-gray-100 dark:border-gray-800">
                            <div className="space-y-2">
                                <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] flex items-center gap-2">
                                    <Mail size={12} className="text-primary-900" /> Email Address
                                </p>
                                <p className="text-sm font-bold text-gray-700 dark:text-gray-300">{profile?.firstName?.toLowerCase()}.{profile?.lastName?.toLowerCase()}@omsc.edu.ph</p>
                            </div>
                            <div className="space-y-2">
                                <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] flex items-center gap-2">
                                    <Phone size={12} className="text-primary-900" /> Contact
                                </p>
                                <p className="text-sm font-bold text-gray-700 dark:text-gray-300">0912 345 6789</p>
                            </div>
                        </div>

                        {/* <div className="pt-4">
                            <Button 
                                color="dark" 
                                className="rounded-2xl bg-primary-900 hover:bg-black font-black uppercase text-[10px] tracking-widest px-8 h-12 shadow-lg shadow-primary-900/20"
                                onClick={() => setShowEditModal(true)}
                            >
                                Edit Profile Info
                            </Button>
                        </div> */}
                        <div className="pt-6">
                            <button
                                onClick={async () => {
                                    const targetId = user?.id || user?.studentId;
                                    if (!targetId) return;
                                    setSlipError(null);
                                    setDownloading(true);
                                    try {
                                        await api.students.downloadClearanceSlip(targetId);
                                    } catch (err) {
                                        setSlipError(err instanceof Error ? err.message : "Download failed");
                                    } finally {
                                        setDownloading(false);
                                    }
                                }}
                                disabled={downloading}
                                className="inline-flex items-center justify-center gap-3 rounded-2xl bg-primary-900 hover:bg-black font-black uppercase text-[10px] tracking-widest px-8 h-12 shadow-lg shadow-primary-900/20 text-white transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <Download size={16} />
                                {downloading ? "Preparing…" : "Download Clearance Slip"}
                            </button>
                            {slipError ? (
                                <p className="text-[11px] font-bold text-red-600 dark:text-red-400 uppercase tracking-wider mt-2">
                                    {slipError}
                                </p>
                            ) : null}
                        </div>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-10">
                {error ? (
                    <div className="xl:col-span-3 flex items-center gap-3 justify-center text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded-2xl px-6 py-5">
                        <ShieldAlert size={20} />
                        <p className="text-sm font-bold">{error}</p>
                    </div>
                ) : null}
                <div className="xl:col-span-2 space-y-10">
                    {/* Official Information Grid (Matching Admin View) */}
                    <Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-10 rounded-4xl">
                        <div className="flex items-center gap-4 mb-10 text-left">
                            <div className="p-3 rounded-2xl bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400 font-black">
                                <IdCard size={24} />
                            </div>
                            <h3 className="text-xl font-black text-gray-900 dark:text-white uppercase tracking-tight">Official Information</h3>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
                            {[
                                { label: "Academic Program", value: profile?.course, icon: BookOpen },
                                { label: "Campus", value: `${profile?.campus} Campus`, icon: Building2 },
                                { label: "Academic Term", value: "2025-2026 1st Sem", icon: CalendarIcon },
                                { label: "Department", value: profile?.department, icon: GraduationCap },
                                { label: "Student Number", value: profile?.schoolId, icon: IdCard },
                                { label: "Account Created", value: "August 15, 2024", icon: Clock },
                            ].map((field, idx) => (
                                <div key={idx} className="space-y-3 text-left">
                                    <div className="flex items-center gap-2 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">
                                        <field.icon size={14} className="text-primary-900" />
                                        {field.label}
                                    </div>
                                    <p className="text-lg font-bold text-gray-900 dark:text-gray-100 tracking-tight leading-none">
                                        {field.value}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </Card>

                    {/* Requirements Checklist Section */}
                    <Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-10 rounded-4xl">
                        <div className="flex items-center justify-between mb-10 text-left">
                            <div className="flex items-center gap-4">
                                <div className="p-3 rounded-2xl bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
                                    <CheckCircle2 size={24} />
                                </div>
                                <h3 className="text-xl font-black text-gray-900 dark:text-white uppercase tracking-tight">Requirements Checklist</h3>
                            </div>
                            <div className="h-14 w-14 rounded-full border-4 border-primary-50 dark:border-primary-900/20 border-t-primary-900 dark:border-t-primary-400 flex items-center justify-center shadow-inner">
                                <span className="text-[10px] font-black text-primary-900 dark:text-primary-400">
                                    {requirements.length > 0 ? Math.round((requirements.filter(r => r.status === 'Checked').length / requirements.length) * 100) : 0}%
                                </span>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {loading ? (
                                <div className="col-span-full text-center py-10">
                                    <p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Loading Requirements...</p>
                                </div>
                            ) : requirements.length === 0 ? (
                                <div className="col-span-full text-center py-10">
                                    <p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">No clearance requirements loaded.</p>
                                </div>
                            ) : requirements.map((req) => (
                                <div key={req.id} className="flex items-center justify-between gap-4 p-5 rounded-3xl bg-gray-50/50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800 transition-all hover:border-primary-900/20">
                                    <div className="flex items-center gap-4 text-left min-w-0">
                                        <div className={`h-10 w-10 rounded-xl flex items-center justify-center ${
                                            req.status === 'Checked' 
                                                ? 'text-green-600 bg-green-50 dark:bg-green-500/10' 
                                                : 'text-amber-500 bg-amber-50 dark:bg-amber-500/10'
                                        }`}>
                                            {req.status === 'Checked' ? <CheckCircle2 size={20} /> : <Clock size={20} />}
                                        </div>
                                        <div className="min-w-0">
                                            <p className={`text-xs font-black uppercase tracking-widest truncate ${req.status === 'Checked' ? 'text-gray-900 dark:text-white' : 'text-gray-500 dark:text-gray-400'}`}>
                                                {req.name}
                                            </p>
                                            {req.fileName ? (
                                                <p className="text-[10px] font-bold text-green-600/80 dark:text-green-400/80 uppercase tracking-widest mt-1.5 truncate">
                                                    Proof: {req.fileName}
                                                </p>
                                            ) : null}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3 shrink-0">
                                        {req.status !== 'Checked' && (
                                            <label className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-widest border transition-all cursor-pointer ${
                                                uploadingId === req.id
                                                    ? 'opacity-60 pointer-events-none'
                                                    : 'border-primary-900/10 dark:border-primary-400/20 text-primary-900 dark:text-primary-400 hover:bg-primary-900 dark:hover:bg-primary-400 hover:text-white dark:hover:text-black'
                                            }`}>
                                                {uploadingId === req.id ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                                                {uploadingId === req.id ? 'Uploading…' : req.fileName ? 'Replace Proof' : 'Submit Proof'}
                                                <input
                                                    type="file"
                                                    className="hidden"
                                                    disabled={uploadingId === req.id}
                                                    onChange={(e) => submitProof(req.id, e)}
                                                />
                                            </label>
                                        )}
                                        <Badge color={req.status === 'Checked' ? 'success' : 'warning'} className="rounded-full px-3 py-1 text-[8px] font-black uppercase tracking-widest">
                                            {req.status === 'Checked' ? 'Checked' : req.fileName ? 'Submitted' : 'Pending'}
                                        </Badge>
                                    </div>
                                </div>
                            ))}
                            {uploadError ? (
                                <div className="col-span-full text-center pt-4">
                                    <p className="text-xs font-bold text-red-600 dark:text-red-400 uppercase tracking-widest">{uploadError}</p>
                                </div>
                            ) : null}
                        </div>
                    </Card>

                    {/* Violation Records Section */}
                    <Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-10 rounded-4xl">
                        <div className="flex items-center gap-4 mb-8 text-left">
                            <div className="p-3 rounded-2xl bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400">
                                <ShieldAlert size={24} />
                            </div>
                            <h3 className="text-xl font-black text-gray-900 dark:text-white uppercase tracking-tight">Violation Records</h3>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left">
                                <thead>
                                    <tr className="border-b border-gray-100 dark:border-gray-800">
                                        <th className="pb-4 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Offense Detail</th>
                                        <th className="pb-4 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Date</th>
                                        <th className="pb-4 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] text-right">Settlement</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                                    {violations.map((v) => (
                                        <tr key={v.id} className="group">
                                            <td className="py-6">
                                                <p className="text-sm font-black text-gray-900 dark:text-white uppercase tracking-tight">{v.title}</p>
                                            </td>
                                            <td className="py-6">
                                                <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">{v.date}</p>
                                            </td>
                                            <td className="py-6 text-right">
                                                <Badge color={v.status === 'Settled' ? 'success' : 'failure'} size="xs" className="rounded-full uppercase text-[9px] font-black px-5 py-1.5 inline-flex">
                                                    {v.status}
                                                </Badge>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </Card>
                </div>

                <div className="space-y-10">
                    {/* Organization Memberships Section */}
                    <Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-8 rounded-4xl">
                        <div className="flex items-center gap-4 mb-8 text-left">
                            <div className="p-3 rounded-2xl bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400 font-black">
                                <Users size={20} />
                            </div>
                            <h3 className="text-lg font-black text-gray-900 dark:text-white uppercase tracking-tight">Organization Memberships</h3>
                        </div>

                        <div className="space-y-4">
                            {loading ? (
                                <p className="text-center py-8 text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Loading Memberships...</p>
                            ) : organizations.length === 0 ? (
                                <p className="text-center py-8 text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">No organization memberships on file.</p>
                            ) : organizations.map(org => (
                                <div key={org.id} className="flex items-center gap-4 p-5 rounded-3xl bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800 transition-all">
                                    <div className="h-10 w-10 rounded-xl flex items-center justify-center bg-white dark:bg-gray-900 text-primary-900 dark:text-primary-400 shadow-sm border border-gray-100 dark:border-gray-800">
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
                                    <Badge color={p.status === 'PAID' ? 'success' : 'warning'} className="rounded-full px-3 py-1 text-[8px] font-black uppercase tracking-widest">
                                        {p.status}
                                    </Badge>
                                </div>
                            ))}
                        </div>
                    </Card>

                    {/* Rulebook Section */}
                    <Card 
                        className="border-none shadow-sm bg-white dark:bg-gray-900 p-8 rounded-4xl text-left cursor-pointer group hover:shadow-md transition-all border border-transparent hover:border-primary-900/10"
                        onClick={() => setShowRulebookModal(true)}
                    >
                        <div className="flex items-center justify-between mb-4">
                            <div className="p-3 rounded-2xl bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
                                <FileText size={20} />
                            </div>
                            <Download size={16} className="text-gray-300 group-hover:text-primary-900 transition-colors" />
                        </div>
                        <div className="space-y-1">
                            <h3 className="text-lg font-black text-gray-900 dark:text-white uppercase tracking-tight">Student Handbook</h3>
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Manuals & Guidelines</p>
                        </div>
                    </Card>

                    {/* Data Integrity Section */}
                    <Card className="border-none shadow-sm bg-primary-900 dark:bg-primary-950 p-8 rounded-4xl text-left relative overflow-hidden">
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

            {/* Profile Edit Modal (Reuse existing) */}
            <StudentProfileEditor 
                student={user}
                show={showEditModal}
                onClose={() => setShowEditModal(false)}
                onSave={async (updatedStudent) => {
                    if (user?.id) {
                        try {
                            await api.students.update(user.id, { bio: updatedStudent.profile.bio });
                            toast.success("Profile Updated", "Your bio has been saved");
                        } catch (err) {
                            console.warn("Bio update failed:", err);
                            throw err;
                        }
                    }
                }}
            />
            
            {/* Rulebook Modal */}
            <CustomModal 
                show={showRulebookModal} 
                onClose={() => setShowRulebookModal(false)} 
                title="Student Handbook"
                subtitle="Academic Manuals & Guidelines"
                icon={FileText}
            >
                <div className="space-y-8 text-left">
                    <div className="grid grid-cols-1 gap-4">
                        {[
                            { title: "Academic Integrity", size: "2.4MB", type: "PDF" },
                            { title: "Student Code of Conduct", size: "1.8MB", type: "PDF" },
                            { title: "Student Organization Handbook", size: "3.1MB", type: "PDF" },
                            { title: "Clearance Procedures", size: "0.9MB", type: "PDF" }
                        ].map(doc => (
                            <button key={doc.title} className="p-6 rounded-2xl bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 hover:border-primary-900 transition-all flex items-center justify-between group">
                                <div className="flex items-center gap-4">
                                    <div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-700 text-gray-400 group-hover:text-primary-900 transition-colors">
                                        <FileText size={20} />
                                    </div>
                                    <div>
                                        <p className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">{doc.title}</p>
                                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{doc.size} • {doc.type}</p>
                                    </div>
                                </div>
                                <Download size={18} className="text-gray-300 group-hover:text-primary-900 transition-colors" />
                            </button>
                        ))}
                    </div>
                </div>
            </CustomModal>
            
            {/* Real-time Eligibility Toast */}
            {overallClearance === 'CLEARED' && (
                <div className="fixed bottom-10 right-10 z-50">
                    <Toast className="rounded-3xl shadow-2xl shadow-green-500/30 border border-green-100 dark:border-green-800">
                        <div className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-green-100 text-green-500 dark:bg-green-800 dark:text-green-200">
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
