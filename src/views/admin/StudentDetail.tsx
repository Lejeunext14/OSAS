import React, { useState, useEffect } from "react";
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
    AlertCircle,
    Clock,
    Activity
} from "lucide-react";
import { USER_REGISTRY } from "../../services/mockRegistry";
import { Button, Card, Badge, TextInput, Select } from "flowbite-react";

interface Requirement {
    id: string;
    name: string;
    cleared: boolean;
}

const StudentDetail: React.FC = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    
    const [isEditing, setIsEditing] = useState(false);
    const [student, setStudent] = useState<any>(null);
    const [formData, setFormData] = useState<any>({});
    const [requirements, setRequirements] = useState<Requirement[]>([]);

    useEffect(() => {
        const foundStudent = USER_REGISTRY.find(u => u.id === id);
        if (foundStudent) {
            setStudent(foundStudent);
            setFormData({
                firstName: foundStudent.profile.firstName || "",
                lastName: foundStudent.profile.lastName || "",
                email: `${foundStudent.profile.firstName?.toLowerCase()}.${foundStudent.profile.lastName?.toLowerCase()}@omsc.edu.ph`, // Mock email
                phone: "0912 345 6789", // Mock phone
                schoolId: foundStudent.profile.schoolId || "",
                course: foundStudent.profile.course || "",
                status: foundStudent.profile.status || "Active",
                enrollmentDate: "August 15, 2024" // Mock date
            });

            // Mock requirements based on StudentRequirementsChecklist logic
            const reqs: Requirement[] = [
                { id: "ssg", name: "SSG (Student Government)", cleared: true },
            ];
            const program = foundStudent.profile.course?.toUpperCase();
            if (program === "BSIT") {
                reqs.push({ id: "padc", name: "PADC (IT Organization)", cleared: true });
            } else if (program === "BSBA-OM") {
                reqs.push({ id: "om", name: "OM (Operations Management)", cleared: false });
            }
            reqs.push({ id: "violation", name: "Student Violation Records", cleared: true });
            reqs.push({ id: "lsc", name: "LSC (Library Student Council)", cleared: false });
            reqs.push({ id: "library", name: "Library Slip", cleared: false });
            reqs.push({ id: "requirements", name: "Student Requirements", cleared: false });
            
            setRequirements(reqs);
        }
    }, [id]);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const toggleRequirement = (reqId: string) => {
        if (!isEditing) return;
        setRequirements(prev => prev.map(req => 
            req.id === reqId ? { ...req, cleared: !req.cleared } : req
        ));
    };

    const handleSave = () => {
        // In a real app, this would call an API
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
                <h1 className="text-2xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Student Dossier</h1>
            </div>

            {/* Profile Hero Section */}
            <div className="relative group overflow-hidden bg-white dark:bg-gray-900 rounded-[2rem] shadow-sm border border-gray-100 dark:border-gray-800 p-8 md:p-12">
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
                                <span className="h-1 w-1 rounded-full bg-gray-300 dark:bg-gray-600" />
                                <span className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
                                    ID: {formData.schoolId}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
                {/* Information Grid */}
                <div className="lg:col-span-2 space-y-8">
                    <Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-6 rounded-[2rem]">
                        <div className="flex items-center gap-3 mb-8">
                            <div className="p-2 rounded-xl bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
                                <IdCard size={20} />
                            </div>
                            <h3 className="text-lg font-black text-gray-900 dark:text-white uppercase tracking-tight">Official Information</h3>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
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

                    {/* Additional Notes / Bio Placeholder */}
                    <Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-6 rounded-[2rem]">
                        <div className="flex items-center gap-3 mb-6">
                            <div className="p-2 rounded-xl bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
                                <AlertCircle size={20} />
                            </div>
                            <h3 className="text-lg font-black text-gray-900 dark:text-white uppercase tracking-tight">Academic Profile</h3>
                        </div>
                        <p className="text-gray-600 dark:text-gray-400 leading-relaxed font-medium text-left">
                            {student.profile.bio || "No biological information provided for this student. Academic performance and requirements tracking are the primary focus of this dossier."}
                        </p>
                    </Card>
                </div>

                {/* Requirements Sidebar */}
                <div className="space-y-8">
                    <Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-6 rounded-[2rem]">
                        <div className="flex items-center justify-between mb-8">
                            <div className="flex items-center gap-3">
                                <div className="p-2 rounded-xl bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
                                    <CheckCircle2 size={20} />
                                </div>
                                <h3 className="text-lg font-black text-gray-900 dark:text-white uppercase tracking-tight">Clearance</h3>
                            </div>
                            <div className="h-10 w-10 rounded-full border-4 border-primary-50 dark:border-primary-900/20 border-t-primary-900 dark:border-t-primary-400 flex items-center justify-center">
                                <span className="text-[10px] font-black text-primary-900 dark:text-primary-400">
                                    {requirements.length > 0 ? Math.round((requirements.filter(r => r.cleared).length / requirements.length) * 100) : 0}%
                                </span>
                            </div>
                        </div>

                        <div className="space-y-5">
                            {requirements.map((req) => (
                                <div key={req.id} className="flex items-center justify-between group p-3 rounded-2xl hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors border border-transparent hover:border-gray-100 dark:hover:border-gray-700">
                                    <div className="flex items-center gap-3 text-left">
                                        <div className={`p-1.5 rounded-lg ${req.cleared ? 'text-green-500 bg-green-50 dark:bg-green-500/10' : 'text-gray-400 bg-gray-50 dark:bg-gray-800'}`}>
                                            {req.cleared ? <CheckCircle2 size={16} /> : <Clock size={16} />}
                                        </div>
                                        <span className={`text-[11px] font-bold uppercase tracking-widest ${req.cleared ? 'text-gray-900 dark:text-white' : 'text-gray-400 dark:text-gray-500'}`}>
                                            {req.name}
                                        </span>
                                    </div>
                                    <CustomSwitch 
                                        checked={req.cleared} 
                                        onChange={() => toggleRequirement(req.id)} 
                                    />
                                </div>
                            ))}
                        </div>
                    </Card>
                </div>
            </div>

            {/* Sticky Footer Actions */}
            <div className="fixed bottom-0 left-0 right-0 z-40 bg-white/80 dark:bg-gray-950/80 backdrop-blur-xl border-t border-gray-100 dark:border-gray-800 p-6 flex justify-center translate-y-0 animate-in slide-in-from-bottom-full duration-500">
                <div className="w-full max-w-5xl flex justify-between items-center px-4">
                    <div className="hidden md:block text-left">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Dossier Management Mode</p>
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
