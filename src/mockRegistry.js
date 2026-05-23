/**
 * USER_REGISTRY
 * Mock database schema representing the OMSCSync user base.
 * This structure is designed to be easily swappable with a production API.
 */
export const USER_REGISTRY = {
  users: [
    {
      id: "usr_st_001",
      accountId: "ST903ABC123", // Alphanumeric identifier
      password: "password123",
      role: "Student",
      profile: { firstName: "Alex", lastName: "Burdell", GTID: "903xxxxxx" }
    },
    {
      id: "usr_org_002",
      accountId: "ORG777SYNC", // Alphanumeric identifier
      password: "password456",
      role: "Organization",
      profile: { orgName: "OMSCS Agora", category: "Academic" }
    },
    {
      id: "usr_adm_003",
      accountId: "ADM555SUPV", // Alphanumeric identifier
      password: "password789",
      role: "Admin",
      profile: { department: "OIT Student Life", accessLevel: "Supervisory" }
    }
  ],
  
  // Scoped permissions lookup to simulate RBAC middleware logic
  permissions: {
    Student: ["read:events", "write:profile"],
    Organization: ["read:events", "write:own_events", "read:org_analytics"],
    Admin: ["read:events", "write:all_events", "read:all_users", "write:flag_user"],
    SuperAdmin: ["root:access", "system:write", "db:migrate"] // Reserved for future use
  }
};
