import type { User } from '../types/auth';

export const USER_REGISTRY: User[] = [
    { 
        id: "usr_st_001", 
        studentId: "ST903ABC123", 
        password: "password123", 
        role: "Student", 
        profile: { 
            firstName: "Alex", 
            lastName: "Burdell",
            GTID: "903111222", 
            status: "Active",
            course: "BSIT",
            bio: "Dedicated BSIT student focused on technical community contribution.",
            organizations: ["SSG", "PADC", "SC"],
            campus: "San Jose"
        } 
    },
    { 
        id: "usr_st_002", 
        studentId: "ST903DEF456", 
        password: "password123", 
        role: "Student", 
        profile: { 
            firstName: "Mika", 
            lastName: "Santos",
            GTID: "903111333", 
            status: "Active",
            course: "BSBA-OM",
            bio: "Business administration major with interest in operations and logistics.",
            organizations: ["SSG", "OM", "SC"],
            campus: "San Jose"
        } 
    },
    { 
        id: "usr_st_003", 
        studentId: "ST903GHI789", 
        password: "password123", 
        role: "Student", 
        profile: { 
            firstName: "Noel", 
            lastName: "Garcia",
            GTID: "903111444", 
            status: "Active",
            course: "BEeD",
            bio: "Aspiring educator dedicated to primary school excellence.",
            organizations: ["SSG", "SC"],
            campus: "Sablayan"
        } 
    },
    { 
        id: "usr_st_004", 
        studentId: "ST903JKL012", 
        password: "password123", 
        role: "Student", 
        profile: { 
            firstName: "Sarah", 
            lastName: "Connor",
            GTID: "903111555", 
            status: "Dropped",
            course: "BSIT",
            bio: "Protecting the future of OMSC.",
            organizations: ["SSG"],
            campus: "Mamburao"
        } 
    },
    {
        id: "usr_org_ssg_001",
        orgId: "ORG-SSG",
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
        orgId: "ORG-PADC",
        password: "padc123",
        role: "Organization",
        profile: {
            orgName: "PADC",
            category: "BSIT",
            status: "Active"
        }
    },
    {
        id: "usr_org_om_003",
        orgId: "ORG-OM",
        password: "om123",
        role: "Organization",
        profile: {
            orgName: "OM",
            category: "BSBA-OM",
            status: "Active"
        }
    },
    {
        id: "usr_org_fm_004",
        orgId: "ORG-FM",
        password: "fm123",
        role: "Organization",
        profile: {
            orgName: "FM",
            category: "BSBA-FM",
            status: "Active"
        }
    },
    {
        id: "usr_org_beed_005",
        orgId: "ORG-BEED",
        password: "beed123",
        role: "Organization",
        profile: {
            orgName: "BEeD",
            category: "BEeD",
            status: "Active"
        }
    },
    { 
        id: "usr_adm_003", 
        adminId: "ADM555SUPV", 
        password: "password789", 
        role: "Admin", 
        profile: { 
            department: "OIT Student Life", 
            accessLevel: "Supervisory" 
        } 
    }
];
