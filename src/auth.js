/**
 * OMSC Sync — Global Auth & Registry
 * Consolidated into a global script to bypass file:// protocol CORS issues.
 */

window.USER_REGISTRY = {
  users: [
    {
      id: "usr_st_001",
      accountId: "ST903ABC123",
      password: "password123",
      role: "Student",
      profile: { firstName: "Alex", lastName: "Burdell", GTID: "903111222", status: "Active" }
    },
    {
      id: "usr_st_002",
      accountId: "ST456XYZ789",
      password: "password123",
      role: "Student",
      profile: { firstName: "Maria", lastName: "Santos", GTID: "903333444", status: "Active" }
    },
    {
      id: "usr_st_003",
      accountId: "ST789QWE456",
      password: "password123",
      role: "Student",
      profile: { firstName: "Juan", lastName: "Dela Cruz", GTID: "903555666", status: "Suspended" }
    },
    {
      id: "usr_st_004",
      accountId: "ST123RTY098",
      password: "password123",
      role: "Student",
      profile: { firstName: "Elena", lastName: "Reyes", GTID: "903777888", status: "Pending" }
    },
    {
      id: "usr_st_005",
      accountId: "ST000LMN111",
      password: "password123",
      role: "Student",
      profile: { firstName: "Sammie", lastName: "Davis", GTID: "903999000", status: "Active" }
    },
    {
      id: "usr_org_002",
      accountId: "ORG777SYNC",
      password: "password456",
      role: "Organization",
      profile: { orgName: "OMSC Agora", category: "Academic", status: "Active" }
    },
    {
      id: "usr_org_004",
      accountId: "ORG111CODE",
      password: "password456",
      role: "Organization",
      profile: { orgName: "Code Masters", category: "Technical", status: "Pending" }
    },
    {
      id: "usr_org_005",
      accountId: "ORG222ARTS",
      password: "password456",
      role: "Organization",
      profile: { orgName: "Creative Hub", category: "Arts", status: "Active" }
    },
    {
      id: "usr_org_006",
      accountId: "ORG333SPRT",
      password: "password456",
      role: "Organization",
      profile: { orgName: "Varsity Alliance", category: "Sports", status: "Suspended" }
    },
    {
      id: "usr_adm_003",
      accountId: "ADM555SUPV",
      password: "password789",
      role: "Admin",
      profile: { department: "OIT Student Life", accessLevel: "Supervisory" }
    }
  ],
  
  permissions: {
    Student: ["read:events", "write:profile"],
    Organization: ["read:events", "write:own_events", "read:org_analytics"],
    Admin: ["read:events", "write:all_events", "read:all_users", "write:flag_user"],
    SuperAdmin: ["root:access", "system:write", "db:migrate"]
  }
};

window.AuthEngine = {
  login: (accountId, password) => {
    console.log('AuthEngine.login called for:', accountId);
    const user = window.USER_REGISTRY.users.find(u => u.accountId === accountId && u.password === password);
    if (user) {
      const session = {
        token: `mock_jwt_${btoa(user.id)}`,
        user: { id: user.id, accountId: user.accountId, role: user.role, profile: user.profile },
        timestamp: new Date().toISOString()
      };
      try {
        localStorage.setItem('omscsync_session', JSON.stringify(session));
        console.log('Session successfully saved to localStorage:', session.user.role);
      } catch (e) {
        console.error('Failed to save to localStorage. Are you in Private Browsing?', e);
      }
      return user;
    }
    return null;
  },

  getCurrentUser: () => {
    // 1. Try Local Storage
    const raw = localStorage.getItem('omscsync_session');
    if (raw) {
      try {
        console.log('Session retrieved from LocalStorage');
        return JSON.parse(raw);
      } catch (e) { console.error(e); }
    }

    // 2. Fallback: Try URL Parameters (Crucial for file:// protocol)
    const urlParams = new URLSearchParams(window.location.search);
    const sessionData = urlParams.get('session');
    if (sessionData) {
      try {
        const decoded = JSON.parse(decodeURIComponent(atob(sessionData)));
        console.log('Session recovered from URL bridge');
        // Persist it locally so it stays after refresh
        localStorage.setItem('omscsync_session', JSON.stringify({ user: decoded }));
        return { user: decoded };
      } catch (e) { console.error('URL session recovery failed', e); }
    }

    return null;
  },

  logout: () => {
    localStorage.removeItem('omscsync_session');
    // Clear URL params on logout
    window.location.href = './index.html';
  },

  hasPermission: (permission) => {
    const session = window.AuthEngine.getCurrentUser();
    if (!session) return false;
    const rolePermissions = window.USER_REGISTRY.permissions[session.user.role] || [];
    return rolePermissions.includes(permission);
  }
};
