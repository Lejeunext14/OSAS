import { 
    CheckCircle2, 
    CalendarDays, 
    Activity
} from "lucide-react";

// Dashboard Activity
export const DASHBOARD_ACTIVITY = [
	{
		id: "act_001",
		title: "Requirements queue reviewed",
		detail: "24 student requirements were checked by registrar staff.",
		time: "Today, 9:30 AM",
		target: "/admin/students"
	},
	{
		id: "act_002",
		title: "Organization files updated",
		detail: "OMSC Agora submitted updated officer information.",
		time: "Today, 8:45 AM",
		target: "/admin/organizations"
	},
	{
		id: "act_003",
		title: "Monthly report prepared",
		detail: "Student activity and requirements status report is ready.",
		time: "Yesterday, 4:10 PM",
		target: "/admin/report"
	},
];

// Calendar Events
export const CALENDAR_EVENTS = [
    { 
        id: 1, 
        title: "General Assembly", 
        time: "09:00 AM", 
        location: "Main Auditorium", 
        type: "Mandatory",
        color: "blue" 
    },
    { 
        id: 2, 
        title: "PADC Workshop", 
        time: "01:30 PM", 
        location: "Lab 302", 
        type: "Organization",
        color: "purple" 
    },
    { 
        id: 3, 
        title: "Requirements Deadline", 
        time: "05:00 PM", 
        location: "Registrar Office", 
        type: "Administrative",
        color: "red" 
    }
];

// Requirements Tracking Records
export const REQUIREMENTS_RECORDS = [
    {
        id: "REQ-2026-001",
        student: "Alex Burdell",
        studentId: "903111222",
        course: "BSIT",
        progress: 100,
        status: "Completed",
        updated: "Today, 9:30 AM",
        userId: "usr_st_001"
    },
    {
        id: "REQ-2026-002",
        student: "Mika Santos",
        studentId: "903111333",
        course: "BSBA-OM",
        progress: 65,
        status: "In Progress",
        updated: "Yesterday, 4:10 PM",
        userId: "usr_st_002"
    },
    {
        id: "REQ-2026-003",
        student: "Noel Garcia",
        studentId: "903111444",
        course: "BEeD",
        progress: 20,
        status: "Needs Attention",
        updated: "Today, 8:45 AM",
        userId: "usr_st_003"
    },
];

// Backup History
export const BACKUP_HISTORY = [
    {
        id: "BK-20260525-001",
        timestamp: "Today, 4:00 AM",
        size: "124.5 MB",
        type: "Auto",
        status: "Success",
        checksum: "sha256:7f9a...3e1"
    },
    {
        id: "BK-20260524-001",
        timestamp: "Yesterday, 4:00 AM",
        size: "122.8 MB",
        type: "Auto",
        status: "Success",
        checksum: "sha256:4b2c...9d8"
    },
    {
        id: "BK-20260523-M01",
        timestamp: "May 23, 2:15 PM",
        size: "120.1 MB",
        type: "Manual",
        status: "Success",
        checksum: "sha256:a1b2...c3d"
    },
] as const;

// Notifications
export const MOCK_NOTIFICATIONS = [
    { id: 1, title: "Requirement Approved", time: "5m ago", desc: "Your SSG signature has been verified.", icon: CheckCircle2, color: "text-green-500" },
    { id: 2, title: "New Calendar Event", time: "1h ago", desc: "Science Club added 'Chemistry Workshop'.", icon: CalendarDays, color: "text-blue-500" },
    { id: 3, title: "System Update", time: "2h ago", desc: "Campus-wide sync completed successfully.", icon: Activity, color: "text-primary-900" },
];

// Expanded Requirement Matrix
export const ADMINISTRATIVE_REQUIREMENTS = [
    { id: "req_valid_id", name: "Validated ID" },
    { id: "req_class_slip", name: "Class Admission Slip (No Pending)" },
    { id: "req_handbook", name: "Student Handbook Confirmation" },
    { id: "req_email_receipt", name: "Email Receipt Verification" },
    { id: "req_guidance", name: "Guidance Clearance" },
    { id: "req_admission", name: "Admission Office Clearance" },
    { id: "req_medical", name: "Medical & Dental Unit Clearance" },
    { id: "req_library", name: "Librarian Verification Slip" },
    { id: "req_org_slip", name: "Orgs & Clubs Clearance Slip" }
];

export const DEPARTMENT_ORGANIZATION_MAP: Record<string, { ssg: string; local: string; club: string }> = {
    "BSIT": { ssg: "SSG", local: "PADC", club: "IT Club" },
    "BEEd": { ssg: "SSG", local: "YMO", club: "Education Club" },
    "BSOA": { ssg: "SSG", local: "OEAS", club: "Office Administration Club" },
    "BSBA-FM": { ssg: "SSG", local: "JFMS", club: "Business Club" },
    "BSBA-OM": { ssg: "SSG", local: "JOES", club: "Business Club" }
} as const;

