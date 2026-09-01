import React, { useState, useEffect, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { 
    ChevronLeft, 
    Mail, 
    Phone, 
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
    CreditCard
} from "lucide-react";
import { api } from "../../services/api";
import { USER_REGISTRY } from "../../services/mockRegistry";
import { ADMINISTRATIVE_REQUIREMENTS, DEPARTMENT_ORGANIZATION_MAP } from "../../services/dataMocks";
import { Card, Badge, TextInput, Select } from "flowbite-react";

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

const StudentDetail: React.FC = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    
    const [isEditing, setIsEditing] = useState(false);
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

    useEffect(() => {
        const loadStudentData = async () => {
            if (!id) return;
            try {
                const liveData = await api.students.getById(id);
                if (liveData) {
                    const studentObj = {
                        id: liveData.id,
                        loginId: liveData.loginId,
                        studentId: liveData.studentId || liveData.loginId,
                        role: "Student",
                        profile: {
                            firstName: liveData.firstName || "",
                            lastName: liveData.lastName || "",
                            schoolId: liveData.studentId || liveData.loginId,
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
                        email: `${liveData.firstName?.toLowerCase() || 'student'}.${liveData.lastName?.toLowerCase() || 'user'}@omsc.edu.ph`,
                        phone: "0912 345 6789",
                        schoolId: liveData.studentId || liveData.loginId,
                        course: liveData.course || "BSIT",
                        status: liveData.status || "Active",
                        enrollmentDate: "August 15, 2024"
                    });

                    if (liveData.requirements && liveData.requirements.length > 0) {
                        setRequirements(
                            liveData.requirements.map((r) => ({
                                id: r.id,
                                name: r.name,
                                status: r.status === 'CLEARED' ? ('Checked' as const) : ('Pending' as const),
                            }))
                        );
                    }

                    if (liveData.organizations && liveData.organizations.length > 0) {
                        setOrganizations(
                            liveData.organizations.map((o, idx) => ({
                                id: `org_${idx}`,
                                name: o.orgName || o.orgCode,
                                role: o.role || 'Member',
                            }))
                        );
                    }
                    return;
                }
            } catch (err) {
                console.warn("Live student detail fetch failed, falling back to registry:", err);
            }

            const foundStudent = USER_REGISTRY.find(u => u.id === id || u.studentId === id);
            if (foundStudent) {
                setStudent(foundStudent);
                const course = foundStudent.profile.course || "BSIT";
                setFormData({
                    firstName: foundStudent.profile.firstName || "",
                    lastName: foundStudent.profile.lastName || "",
                    email: `${foundStudent.profile.firstName?.toLowerCase()}.${foundStudent.profile.lastName?.toLowerCase()}@omsc.edu.ph`,
                    phone: "0912 345 6789",
                    schoolId: foundStudent.profile.schoolId || "",
                    course: course,
                    status: foundStudent.profile.status || "Active",
                    enrollmentDate: "August 15, 2024"
                });

                const orgs = DEPARTMENT_ORGANIZATION_MAP[course];
                const dynamicReqs: Requirement[] = [
                    ...ADMINISTRATIVE_REQUIREMENTS.map(req => ({
                        id: req.id,
                        name: req.name,
                        status: 'Pending' as const
                    })),
                ];

                if (orgs) {
                    dynamicReqs.push(
                        { id: "req_ssg", name: `${orgs.ssg} Clearance`, status: 'Checked' as const },
                        { id: "req_local", name: `${orgs.local} Clearance`, status: 'Pending' as const },
                        { id: "req_club", name: `${orgs.club} Clearance`, status: 'Pending' as const }
                    );
                }

                setRequirements(dynamicReqs);
                setOrganizations([
                    { id: "o1", name: orgs?.ssg || "SSG", role: "Officer" },
                    { id: "o2", name: orgs?.local || "PADC", role: "Member" }
                ]);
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
            }
        }
    };

    const overallClearance = useMemo(() => {
        const allReqsCleared = requirements.every(r => r.status === 'Checked');
        const allViolationsSettled = violations.every(v => v.status === 'Settled');
        const allPaymentsComplete = payments.every(p => p.status === 'PAID');
        
        return allReqsCleared && allViolationsSettled && allPaymentsComplete ? 'CLEARED' : 'PENDING';
    }, [requirements, violations, payments]);

    const handleSave = async () => {
        if (student?.id) {
            try {
                await api.students.update(student.id, {
                    firstName: formData.firstName,
                    lastName: formData.lastName,
                    course: formData.course,
                    status: formData.status,
                });
            } catch (err) {
                console.warn("Student update API call failed:", err);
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
                schoolId: formData.schoolId
            }
        });
        setIsEditing(false);
    };

    const handleCancel = () => {
        setFormData({
            firstName: student.profile.firstName || "",
            lastName: student.profile.lastName || "",
            email: `${student.profile.firstName?.toLowerCase()}.${student.profile.lastName?.toLowerCase()}@omsc.edu.ph`,
            phone: "0912 345 6789",
            schoolId: student.profile.schoolId || "",
            course: student.profile.course || "",
            status: student.profile.status || "Active",
            enrollmentDate: "August 15, 2024"
        });
        
        // Re-initialize mock data (resetting changes)
        setRequirements([
            { id: "ssg", name: "SSG (Student Government)", status: "Checked" },
            { id: "lsc", name: "LSC (Library Student Council)", status: "Pending" },
            { id: "library", name: "Library Slip", status: "Pending" }
        ]);
        setViolations([
            { id: "v1", title: "Late Submission (Major Project)", date: "2024-05-15", status: "Pending" },
            { id: "v2", title: "Dress Code Violation", date: "2024-03-10", status: "Settled" }
        ]);
        setPayments([
            { id: "p1", receiptNo: "SSG", date: "2025-08-15", status: "PAID" },
            { id: "p2", receiptNo: "PADC", date: "2025-08-15", status: "NOT PAID" },
            { id: "p3", receiptNo: "SciMath Club", date: "2025-08-15", status: "PAID" },
        ]);
        
        setIsEditing(false);
    };

    if (!student) {
        return (
            <div className="flex items-center justify-center min-h-[400px]">
                <p className="text-gray-500 font-bold uppercase tracking-widest text-sm">Loading Dossier...</p>
            </div>
        );
    }

    // Custom Switch for edit mode
    const CustomSwitch = ({ checked, onChange }: { checked: boolean; onChange: () => void }) => (
        <button
            onClick={onChange}
            disabled={!isEditing}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary-900 focus:ring-offset-2 ${
                checked ? 'bg-primary-900' : 'bg-gray-200 dark:bg-gray-700'
            } ${!isEditing ? 'opacity-50 cursor-not-allowed' : ''}`}
        >
            <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    checked ? 'translate-x-5' : 'translate-x-0'
                }`}
            />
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
                                <Badge color={formData.status === 'Active' ? 'success' : 'failure'} className="rounded-full px-4 py-1.5 text-[10px] font-black uppercase tracking-widest">
                                    {formData.status}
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
                            { label: "Email Address", value: formData.email, icon: Mail, name: "email" },
                            { label: "Phone Number", value: formData.phone, icon: Phone, name: "phone" },
                            { label: "Course / Program", value: formData.course, icon: BookOpen, name: "course", type: "select", options: ["BSIT", "BSBA-OM", "BSBA-FM", "BEED", "BSED"] },
                            { label: "School ID", value: formData.schoolId, icon: IdCard, name: "schoolId" },
                            { label: "Enrollment Date", value: formData.enrollmentDate, icon: CalendarIcon, name: "enrollmentDate", readOnly: true },
                            { label: "Status", value: formData.status, icon: Activity, name: "status", type: "select", options: ["Active", "Suspended", "Dropped", "Pending"] },
                        ].map((field, idx) => (
                            <div key={idx} className="space-y-3 text-left">
                                <div className="flex items-center gap-2 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">
                                    <field.icon size={12} />
                                    {field.label}
                                </div>
                                {isEditing && !field.readOnly ? (
                                    field.type === "select" ? (
                                        <Select name={field.name} value={field.value} onChange={handleInputChange}>
                                            {field.options?.map(opt => <option key={opt} value={opt}>{opt}</option>)}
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

                {/* Academic Profile Section */}
                {/* <Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-6 rounded-4xl">
                    <div className="flex items-center gap-3 mb-6">
                        <div className="p-2 rounded-xl bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
                            <AlertCircle size={20} />
                        </div>
                        <h3 className="text-lg font-black text-gray-900 dark:text-white uppercase tracking-tight">Academic Profile</h3>
                    </div>
                    <p className="text-gray-600 dark:text-gray-400 leading-relaxed font-medium text-left">
                        {student.profile.bio || "No biological information provided for this student. Academic performance and requirements tracking are the primary focus of this dossier."}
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
                                    <CustomSwitch 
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
                            <button
                                onClick={() => setIsEditing(true)}
                                className="w-full md:w-auto inline-flex items-center justify-center gap-3 px-12 py-4 rounded-2xl bg-gray-900 dark:bg-white text-white dark:text-black text-xs font-black uppercase tracking-widest shadow-2xl transition-transform active:scale-95"
                            >
                                <Edit3 size={18} />
                                Update Records
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default StudentDetail;
