import type { User } from '../types/auth';

export const USER_REGISTRY: User[] = [
    { 
        id: "usr_st_001", 
        studentId: "903111222", 
        password: "password123", 
        role: "Student", 
        profile: { 
            firstName: "Alex", 
            lastName: "Burdell",
            schoolId: "903111222", 
            status: "Active",
            course: "BSIT",
            department: "College of Computer Studies",
            bio: "Dedicated BSIT student focused on technical community contribution.",
            organizations: ["SSG", "PADC", "SC"],
            campus: "San Jose",
            year: "3rd Year",
            section: "A"
        } 
    },
    { 
        id: "usr_st_002", 
        studentId: "903111333", 
        password: "password123", 
        role: "Student", 
        profile: { 
            firstName: "Mika", 
            lastName: "Santos",
            schoolId: "903111333", 
            status: "Active",
            course: "BSBA-OM",
            department: "College of Business Administration",
            bio: "Business administration major with interest in operations and logistics.",
            organizations: ["SSG", "OM", "SC"],
            campus: "San Jose",
            year: "2nd Year",
            section: "B"
        } 
    },
    { 
        id: "usr_st_003", 
        studentId: "903111444", 
        password: "password123", 
        role: "Student", 
        profile: { 
            firstName: "Noel", 
            lastName: "Garcia",
            schoolId: "903111444", 
            status: "Active",
            course: "BEeD",
            department: "College of Education",
            bio: "Aspiring educator dedicated to primary school excellence.",
            organizations: ["SSG", "SC"],
            campus: "Sablayan",
            year: "4th Year",
            section: "A"
        } 
    },
    { 
        id: "usr_st_004", 
        studentId: "903111555", 
        password: "password123", 
        role: "Student", 
        profile: { 
            firstName: "Sarah", 
            lastName: "Connor",
            schoolId: "903111555", 
            status: "Dropped",
            course: "BSIT",
            department: "College of Computer Studies",
            bio: "Protecting the future of OMSC.",
            organizations: ["SSG"],
            campus: "Mamburao",
            year: "1st Year",
            section: "C"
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
