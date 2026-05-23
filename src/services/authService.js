/**
 * @typedef {Object} UserProfile
 * @property {string} [firstName]
 * @property {string} [lastName]
 * @property {string} [orgName]
 * @property {string} [status]
 */

/**
 * @typedef {Object} User
 * @property {string} id
 * @property {string} accountId
 * @property {string} role
 * @property {UserProfile} profile
 */

/**
 * OMSC Sync Core Service Logic
 * Using JSDoc for TypeScript-like type safety.
 */
window.Core = {
    /** @type {User[]} */
    Registry: [
        { id: "usr_st_001", accountId: "ST903ABC123", password: "password123", role: "Student", profile: { firstName: "Alex", lastName: "Burdell", GTID: "903111222", status: "Active" } },
        { id: "usr_org_002", accountId: "ORG777SYNC", password: "password456", role: "Organization", profile: { orgName: "OMSC Agora", category: "Academic", status: "Active" } },
        { id: "usr_adm_003", accountId: "ADM555SUPV", password: "password789", role: "Admin", profile: { department: "OIT Student Life", accessLevel: "Supervisory" } }
    ],

    Auth: {
        /**
         * @returns {User|null}
         */
        getCurrentUser: () => {
            const raw = localStorage.getItem('omscsync_session');
            if (raw) return JSON.parse(raw).user;
            
            // Bridge recovery
            const bridge = new URLSearchParams(window.location.search).get('session');
            if (bridge) {
                const user = JSON.parse(decodeURIComponent(atob(bridge)));
                localStorage.setItem('omscsync_session', JSON.stringify({ user }));
                return user;
            }
            return null;
        },

        logout: () => {
            localStorage.removeItem('omscsync_session');
            window.location.href = './index.html';
        }
    }
};
