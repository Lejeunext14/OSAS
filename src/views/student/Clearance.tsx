import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { 
    ChevronLeft, 
    BookOpen, 
    Calendar as CalendarIcon, 
    IdCard,
    CheckCircle2,
    Clock,
    Activity,
    ShieldAlert,
    Users,
    CreditCard,
    Building2,
    Mail,
    Phone,
    MapPin,
    MessageSquare,
    ClipboardCheck
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { Card, Badge } from "flowbite-react";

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
    amount: string;
    date: string;
    status: 'Complete' | 'Pending';
}

interface OrgMembership {
    id: string;
    name: string;
    role: string;
}

const StudentClearance: React.FC = () => {
    const { user } = useAuth();
    const profile = user?.profile;
    const navigate = useNavigate();
    
    const [requirements, setRequirements] = useState<Requirement[]>([]);
    const [violations, setViolations] = useState<Violation[]>([]);
    const [payments, setPayments] = useState<Payment[]>([]);
    const [organizations, setOrganizations] = useState<OrgMembership[]>([]);

    useEffect(() => {
        if (user) {
            // Mocking data based on user identity for consistency with Admin view
            setRequirements([
                { id: "ssg", name: "SSG (Student Government)", status: "Checked" },
                { id: "lsc", name: "LSC (Library Student Council)", status: "Pending" },
                { id: "library", name: "Library Slip", status: "Pending" },
                { id: "dept", name: "Departmental Clearance", status: "Checked" }
            ]);
            setViolations([
                { id: "v1", title: "Late Submission (Major Project)", date: "2024-05-15", status: "Pending" },
                { id: "v2", title: "Dress Code Violation", date: "2024-03-10", status: "Settled" }
            ]);
            setPayments([
                { id: "p1", receiptNo: "OR-12345", amount: "₱500.00", date: "2024-08-15", status: "Complete" },
                { id: "p2", receiptNo: "N/A", amount: "₱200.00", date: "N/A", status: "Pending" }
            ]);
            
            // Transform user profile organizations
            const orgs = (profile?.organizations || ["SSG", "SC"]).map((org, index) => ({
                id: `org-${index}`,
                name: org,
                role: org === "SSG" ? "Officer" : "Member"
            }));
            setOrganizations(orgs);
        }
    }, [user, profile]);

    const overallClearance = useMemo(() => {
        const allReqsCleared = requirements.every(r => r.status === 'Checked');
        const allViolationsSettled = violations.every(v => v.status === 'Settled');
        const allPaymentsComplete = payments.every(p => p.status === 'Complete');
        
        return allReqsCleared && allViolationsSettled && allPaymentsComplete ? 'CLEARED' : 'PENDING';
    }, [requirements, violations, payments]);

    if (!user) {
        return (
            <div className="flex items-center justify-center min-h-[400px]">
                <p className="text-gray-500 font-bold uppercase tracking-widest text-sm text-center">Identifying Student...</p>
            </div>
        );
    }

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-32 max-w-5xl mx-auto">
            {/* Header Navigation */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <button
                        onClick={() => navigate("/student")}
                        className="p-3 rounded-2xl bg-white dark:bg-gray-900 text-gray-500 hover:text-primary-900 dark:hover:text-primary-400 transition-colors shadow-sm border border-gray-100 dark:border-gray-800"
                    >
                        <ChevronLeft size={20} />
                    </button>
                    <h1 className="text-2xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Clearance Status</h1>
                </div>

                <button
                    className="hidden md:flex items-center gap-2 px-6 py-3 rounded-xl bg-primary-900 text-white text-[10px] font-black uppercase tracking-widest hover:bg-black transition-all shadow-lg shadow-primary-900/10 active:scale-95"
                >
                    <MessageSquare size={14} />
                    Contact Admin
                </button>
            </div>

            {/* Profile Hero Section */}
            <div className="relative group overflow-hidden bg-white dark:bg-gray-900 rounded-[2rem] shadow-sm border border-gray-100 dark:border-gray-800 p-8 md:p-12">
                <div className="absolute top-0 right-0 p-12 opacity-[0.03] dark:opacity-[0.05] pointer-events-none text-gray-900 dark:text-white">
                    <ClipboardCheck size={180} />
                </div>
                
                <div className="relative flex flex-col md:flex-row items-center md:items-start gap-8 md:gap-12">
                    <div className="h-32 w-32 md:h-40 md:w-40 rounded-[2.5rem] bg-linear-to-br from-primary-600 to-primary-900 text-white flex items-center justify-center font-black text-4xl shadow-2xl shadow-primary-900/20 ring-8 ring-primary-50 dark:ring-primary-900/10">
                        {profile?.firstName?.[0]}{profile?.lastName?.[0]}
                    </div>
                    
                    <div className="flex-1 text-center md:text-left space-y-4">
                        <div className="space-y-1">
                            <h2 className="text-4xl md:text-5xl font-black text-gray-900 dark:text-white uppercase tracking-tighter leading-none">
                                {profile?.firstName} {profile?.lastName}
                            </h2>
                            
                            <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 pt-2">
                                <Badge color={profile?.status === 'Active' ? 'success' : 'failure'} className="rounded-full px-4 py-1.5 text-[10px] font-black uppercase tracking-widest">
                                    {profile?.status}
                                </Badge>
                                <Badge color={overallClearance === 'CLEARED' ? 'success' : 'warning'} className="rounded-full px-4 py-1.5 text-[10px] font-black uppercase tracking-widest border border-current animate-pulse">
                                    Overall: {overallClearance}
                                </Badge>
                                <span className="h-1 w-1 rounded-full bg-gray-300 dark:bg-gray-600" />
                                <span className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
                                    Student ID: {profile?.schoolId}
                                </span>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-center md:justify-start gap-6 pt-4">
                            <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400">
                                <Mail size={14} className="text-primary-900" />
                                <span className="text-xs font-bold tracking-tight">{profile?.firstName?.toLowerCase()}.{profile?.lastName?.toLowerCase()}@omsc.edu.ph</span>
                            </div>
                            <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400">
                                <Phone size={14} className="text-primary-900" />
                                <span className="text-xs font-bold tracking-tight">0912 345 6789</span>
                            </div>
                            <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400">
                                <MapPin size={14} className="text-primary-900" />
                                <span className="text-xs font-bold tracking-tight">{profile?.campus} Campus</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 gap-8">
                {/* Academic Info Section */}
                <Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-6 rounded-[2rem]">
                    <div className="flex items-center gap-3 mb-8 text-left">
                        <div className="p-2 rounded-xl bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
                            <IdCard size={20} />
                        </div>
                        <h3 className="text-lg font-black text-gray-900 dark:text-white uppercase tracking-tight">Academic Info</h3>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
                        {[
                            { label: "College / Department", value: profile?.department, icon: Building2 },
                            { label: "Course / Program", value: profile?.course, icon: BookOpen },
                            { label: "Current Term", value: "2025-2026 1st Sem", icon: CalendarIcon },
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

                {/* Requirements Checklist Section */}
                <Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-6 rounded-[2rem]">
                    <div className="flex items-center justify-between mb-8">
                        <div className="flex items-center gap-3">
                            <div className="p-2 rounded-xl bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
                                <CheckCircle2 size={20} />
                            </div>
                            <h3 className="text-lg font-black text-gray-900 dark:text-white uppercase tracking-tight">Requirements Checklist</h3>
                        </div>
                        <div className="flex items-center gap-4">
                            <div className="text-right hidden sm:block">
                                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest leading-none mb-1">Overall Progress</p>
                                <p className="text-sm font-black text-primary-900 dark:text-primary-400">
                                    {requirements.filter(r => r.status === 'Checked').length}/{requirements.length} Items
                                </p>
                            </div>
                            <div className="h-12 w-12 rounded-full border-4 border-primary-50 dark:border-primary-900/20 border-t-primary-900 dark:border-t-primary-400 flex items-center justify-center">
                                <span className="text-[10px] font-black text-primary-900 dark:text-primary-400">
                                    {requirements.length > 0 ? Math.round((requirements.filter(r => r.status === 'Checked').length / requirements.length) * 100) : 0}%
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {requirements.map((req) => (
                            <div key={req.id} className="flex items-center justify-between group p-5 rounded-3xl bg-gray-50/50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800 transition-all hover:border-primary-900/20">
                                <div className="flex items-center gap-4 text-left">
                                    <div className={`h-10 w-10 rounded-xl flex items-center justify-center transition-all ${
                                        req.status === 'Checked' 
                                            ? 'text-green-600 bg-green-50 dark:bg-green-500/10' 
                                            : 'text-amber-500 bg-amber-50 dark:bg-amber-500/10'
                                    }`}>
                                        {req.status === 'Checked' ? <CheckCircle2 size={20} /> : <Clock size={20} />}
                                    </div>
                                    <div>
                                        <p className={`text-xs font-black uppercase tracking-widest ${req.status === 'Checked' ? 'text-gray-900 dark:text-white' : 'text-gray-500 dark:text-gray-400'}`}>
                                            {req.name}
                                        </p>
                                        <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">
                                            {req.status === 'Checked' ? 'Verified by Office' : 'Awaiting Processing'}
                                        </p>
                                    </div>
                                </div>
                                <Badge color={req.status === 'Checked' ? 'success' : 'warning'} className="rounded-full px-3 py-1 text-[8px] font-black uppercase tracking-widest">
                                    {req.status}
                                </Badge>
                            </div>
                        ))}
                    </div>
                </Card>

                {/* Violation Records Section */}
                <Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-6 rounded-[2rem]">
                    <div className="flex items-center gap-3 mb-8 text-left">
                        <div className="p-2 rounded-xl bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400">
                            <ShieldAlert size={20} />
                        </div>
                        <h3 className="text-lg font-black text-gray-900 dark:text-white uppercase tracking-tight">Violation Records</h3>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead>
                                <tr className="border-b border-gray-100 dark:border-gray-800">
                                    <th className="pb-4 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Offense / Incident</th>
                                    <th className="pb-4 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Recorded On</th>
                                    <th className="pb-4 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] text-right">Settlement Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                                {violations.length > 0 ? (
                                    violations.map((v) => (
                                        <tr key={v.id} className="group">
                                            <td className="py-5">
                                                <p className="text-sm font-black text-gray-900 dark:text-white uppercase tracking-tight">{v.title}</p>
                                                <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mt-1">Ref ID: {v.id.toUpperCase()}</p>
                                            </td>
                                            <td className="py-5">
                                                <p className="text-xs font-bold text-gray-600 dark:text-gray-400 uppercase tracking-widest">{v.date}</p>
                                            </td>
                                            <td className="py-5 text-right">
                                                <Badge color={v.status === 'Settled' ? 'success' : 'failure'} size="xs" className="rounded-full uppercase text-[9px] font-black px-4 py-1 inline-flex">
                                                    {v.status}
                                                </Badge>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan={3} className="py-8 text-center">
                                            <p className="text-xs font-bold text-gray-400 uppercase tracking-[0.2em]">No violation records found</p>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </Card>

                {/* Organizations Section */}
                <Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-6 rounded-[2rem]">
                    <div className="flex items-center gap-3 mb-8 text-left">
                        <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400">
                            <Users size={20} />
                        </div>
                        <h3 className="text-lg font-black text-gray-900 dark:text-white uppercase tracking-tight">Organization Memberships</h3>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {organizations.map((org) => (
                            <div key={org.id} className="p-6 rounded-[2rem] bg-gray-50/50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800 flex items-center gap-4 transition-all hover:bg-white dark:hover:bg-gray-800 hover:shadow-md">
                                <div className="h-12 w-12 rounded-2xl bg-white dark:bg-gray-900 flex items-center justify-center text-primary-900 dark:text-primary-400 shadow-sm border border-gray-100 dark:border-gray-700">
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
                <Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-6 rounded-[2rem]">
                    <div className="flex items-center gap-3 mb-8 text-left">
                        <div className="p-2 rounded-xl bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400">
                            <CreditCard size={20} />
                        </div>
                        <h3 className="text-lg font-black text-gray-900 dark:text-white uppercase tracking-tight">Payment History</h3>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead>
                                <tr className="border-b border-gray-100 dark:border-gray-800">
                                    <th className="pb-4 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">OR Number</th>
                                    <th className="pb-4 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Amount Paid</th>
                                    <th className="pb-4 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Payment Date</th>
                                    <th className="pb-4 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] text-right">Verification</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                                {payments.map((p) => (
                                    <tr key={p.id} className="group">
                                        <td className="py-5">
                                            <p className="text-sm font-black text-gray-900 dark:text-white uppercase tracking-tighter">{p.receiptNo}</p>
                                        </td>
                                        <td className="py-5">
                                            <p className="text-sm font-black text-primary-900 dark:text-primary-400">{p.amount}</p>
                                        </td>
                                        <td className="py-5">
                                            <p className="text-xs font-bold text-gray-500 uppercase tracking-widest">{p.date}</p>
                                        </td>
                                        <td className="py-5 text-right">
                                            <Badge color={p.status === 'Complete' ? 'success' : 'warning'} size="xs" className="rounded-full uppercase text-[9px] font-black px-4 py-1 inline-flex">
                                                {p.status}
                                            </Badge>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Card>
            </div>

            {/* System Footer Notice */}
            <div className="flex flex-col md:flex-row items-center gap-6 p-10 rounded-[3rem] bg-gray-50/50 dark:bg-gray-800/30 border border-gray-100 dark:border-gray-800 text-left">
                <div className="h-14 w-14 rounded-2xl bg-white dark:bg-gray-900 flex items-center justify-center text-gray-400 shrink-0 shadow-sm border border-gray-100 dark:border-gray-800">
                    <Activity size={24} />
                </div>
                <div className="flex-1">
                    <p className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Transparency & Record Integrity</p>
                    <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1 max-w-2xl leading-relaxed">
                        This view reflects your official standing as recorded by the Registrar and Student Life offices. If you believe there is a discrepancy, please contact the relevant department or request a review.
                    </p>
                </div>
                <button
                    className="w-full md:w-auto inline-flex items-center justify-center gap-3 px-10 py-4 rounded-2xl bg-gray-900 dark:bg-white text-white dark:text-black text-[10px] font-black uppercase tracking-widest shadow-2xl transition-transform active:scale-95"
                >
                    Request Review
                </button>
            </div>
        </div>
    );
};

export default StudentClearance;
