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
        id: "usr_org_ssg_001",
        accountId: "ORG-SSG",
        password: "ssg123",
        role: "Organization",
        profile: {
            orgName: "SSG",
            category: "Student Government",
            status: "Active"
        }
    },
    {
        id: "usr_org_padc_002",
        accountId: "ORG-PADC",
        password: "padc123",
        role: "Organization",
        profile: {
            orgName: "PADC",
            category: "Student Organization",
            status: "Active"
        }
    },
    {
        id: "usr_org_om_003",
        accountId: "ORG-OM",
        password: "om123",
        role: "Organization",
        profile: {
            orgName: "OM",
            category: "Student Organization",
            status: "Active"
        }
    },
    {
        id: "usr_org_fm_004",
        accountId: "ORG-FM",
        password: "fm123",
        role: "Organization",
        profile: {
            orgName: "FM",
            category: "Student Organization",
            status: "Active"
        }
    },
    {
        id: "usr_org_beed_005",
        accountId: "ORG-BEED",
        password: "beed123",
        role: "Organization",
        profile: {
            orgName: "BEeD",
            category: "Academic Program Organization",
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
