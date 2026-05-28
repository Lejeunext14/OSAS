/* eslint-disable @typescript-eslint/no-explicit-any */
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
    Building2
} from "lucide-react";
import { USER_REGISTRY } from "../../services/mockRegistry";
import { Card, Badge } from "flowbite-react";
import { useAuth } from "../../context/AuthContext";

const OrgStudentDetail: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { user: currentUser } = useAuth();
    
    const [student, setStudent] = useState<any>(null);
    const [requirements, setRequirements] = useState<any[]>([]);
    const [violations, setViolations] = useState<any[]>([]);

    useEffect(() => {
        const foundStudent = USER_REGISTRY.find(u => u.id === id);
        if (foundStudent) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setStudent(foundStudent);
            const orgName = currentUser?.profile.orgName || "Organization";
            
            // Mock data consistent with student and admin views
            setRequirements([
                { id: "req1", name: `${orgName} Membership Fee`, status: foundStudent.id === 'usr_st_001' ? "Checked" : "Pending" },
                { id: "req2", name: "General Assembly Attendance", status: foundStudent.id === 'usr_st_001' ? "Checked" : "Pending" },
                { id: "req3", name: "Org Shirt Payment", status: "Pending" }
            ]);

            setViolations([
                { id: "v1", title: "Absence (Meeting)", date: "2024-05-15", status: "Pending" }
            ]);
        }
    }, [id, currentUser]);

    const overallClearance = useMemo(() => {
        const allReqsCleared = requirements.every(r => r.status === 'Checked');
        // For org view, we primarily track org-level clearance but show overall if available
        return allReqsCleared ? 'CLEARED' : 'PENDING';
    }, [requirements]);

    if (!student) {
        return (
            <div className="flex items-center justify-center min-h-[400px]">
                <p className="text-gray-500 font-bold uppercase tracking-widest text-sm text-center">Loading Member Data...</p>
            </div>
        );
    }

    const studentInfo = {
        firstName: student.profile.firstName || "",
        lastName: student.profile.lastName || "",
        email: `${student.profile.firstName?.toLowerCase()}.${student.profile.lastName?.toLowerCase()}@omsc.edu.ph`,
        schoolId: student.profile.schoolId || "",
        course: student.profile.course || "",
        department: student.profile.department || "N/A",
        status: student.profile.status || "Active",
        year: student.profile.year || "N/A",
        section: student.profile.section || "N/A",
        campus: student.profile.campus || "N/A",
        enrollmentDate: "August 15, 2024"
    };

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-32 max-w-5xl mx-auto">
            {/* Header Navigation */}
            <div className="flex items-center gap-4">
                <button
                    onClick={() => navigate("/org/students")}
                    className="p-3 rounded-2xl bg-white dark:bg-gray-900 text-gray-500 hover:text-primary-900 dark:hover:text-primary-400 transition-colors shadow-sm border border-gray-100 dark:border-gray-800"
                >
                    <ChevronLeft size={20} />
                </button>
                <h1 className="text-2xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Member Profile</h1>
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
                                <span className="h-1 w-1 rounded-full bg-gray-300 dark:bg-gray-600" />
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
                            { label: "Course / Program", value: studentInfo.course, icon: BookOpen },
                            { label: "Year Level", value: studentInfo.year, icon: CalendarIcon },
                            { label: "Section", value: studentInfo.section, icon: Users },
                            { label: "Campus", value: studentInfo.campus, icon: Building2 },
                            { label: "Member Since", value: studentInfo.enrollmentDate, icon: Clock },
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

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {requirements.map((req) => (
                            <div key={req.id} className="flex items-center justify-between group p-5 rounded-3xl bg-gray-50/50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800 transition-all">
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
                                            {req.status === 'Checked' ? 'Verified' : 'Pending Verification'}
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
                <Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-6 rounded-4xl">
                    <div className="flex items-center gap-3 mb-8 text-left">
                        <div className="p-2 rounded-xl bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400">
                            <ShieldAlert size={20} />
                        </div>
                        <h3 className="text-lg font-black text-gray-900 dark:text-white uppercase tracking-tight">Organization Violations</h3>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead>
                                <tr className="border-b border-gray-100 dark:border-gray-800">
                                    <th className="pb-4 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Offense</th>
                                    <th className="pb-4 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Date</th>
                                    <th className="pb-4 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] text-right">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                                {violations.map((v) => (
                                    <tr key={v.id} className="group">
                                        <td className="py-5">
                                            <p className="text-sm font-black text-gray-900 dark:text-white uppercase tracking-tight">{v.title}</p>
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
                                ))}
                            </tbody>
                        </table>
                    </div>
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
        </div>
    );
};

export default OrgStudentDetail;
