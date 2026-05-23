import type { User } from '../types/auth';

export const USER_REGISTRY: User[] = [
    { 
        id: "usr_st_001", 
        accountId: "ST903ABC123", 
        password: "password123", 
        role: "Student", 
        profile: { 
            firstName: "Alex", 
            lastName: "Burdell", 
            GTID: "903111222", 
            status: "Active" 
        } 
    },
    { 
        id: "usr_org_002", 
        accountId: "ORG777SYNC", 
        password: "password456", 
        role: "Organization", 
        profile: { 
            orgName: "OMSC Agora", 
            category: "Academic", 
            status: "Active" 
        } 
    },
    { 
        id: "usr_adm_003", 
        accountId: "ADM555SUPV", 
        password: "password789", 
        role: "Admin", 
        profile: { 
            department: "OIT Student Life", 
            accessLevel: "Supervisory" 
        } 
    }
];
