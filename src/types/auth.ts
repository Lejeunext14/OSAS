export type UserRole = 'Student' | 'Organization' | 'Admin' | 'SuperAdmin';

export interface UserProfile {
    firstName?: string;
    lastName?: string;
    orgName?: string;
    category?: string;
    GTID?: string;
    status?: string;
    department?: string;
    accessLevel?: string;
}

export interface User {
    id: string;
    accountId: string;
    password?: string;
    role: UserRole;
    profile: UserProfile;
}

export interface Session {
    user: User;
}
