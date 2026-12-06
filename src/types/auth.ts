export type UserRole = "Student" | "Organization" | "Office" | "Admin" | "SuperAdmin";

export interface UserProfile {
	firstName?: string;
	lastName?: string;
	email?: string | null;
	orgName?: string;
	orgCode?: string;
	orgId?: string;
	category?: string;
	targetCourse?: string;
	orgStatus?: string;
	officeId?: string;
	officeCode?: string;
	officeName?: string;
	officeRole?: string;
	schoolId?: string;
	status?: string;
	department?: string;
	accessLevel?: string;
	course?: string;
	bio?: string;
	organizations?: string[];
	campus?: string;
	year?: string;
	yearLevel?: string;
	section?: string;
}

export interface User {
	id: string;
	studentId?: string;
	orgId?: string;
	adminId?: string;
	password?: string;
	role: UserRole;
	isHistoricalMode?: boolean;
	profile: UserProfile;
}

export interface Session {
	user: User;
}

export type SemesterTerm = "1st Semester" | "2nd Semester" | "3rd Semester (Summer)";

export interface SemesterSettings {
	id: string;
	academicYear: string; // e.g., "2025-2026"
	term: SemesterTerm;
	startDate: string;
	endDate: string;
	isActive: boolean;
}
