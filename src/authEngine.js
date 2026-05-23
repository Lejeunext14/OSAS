import { USER_REGISTRY } from './mockRegistry.js';

/**
 * AuthEngine
 * Handles login logic and session management using localStorage.
 */
export const AuthEngine = {
  /**
   * Authenticate a user against the mock registry.
   * @param {string} accountId 
   * @param {string} password 
   * @returns {Object|null} The user object or null if failed.
   */
  login: (accountId, password) => {
    const user = USER_REGISTRY.users.find(u => u.accountId === accountId && u.password === password);
    
    if (user) {
      // Simulate JWT and role storage
      const session = {
        token: `mock_jwt_${btoa(user.id)}`,
        user: {
          id: user.id,
          accountId: user.accountId,
          role: user.role,
          profile: user.profile
        },
        timestamp: new Date().toISOString()
      };
      
      localStorage.setItem('omscsync_session', JSON.stringify(session));
      return user;
    }
    
    return null;
  },

  /**
   * Get the current authenticated user session.
   */
  getCurrentUser: () => {
    const session = localStorage.getItem('omscsync_session');
    return session ? JSON.parse(session) : null;
  },

  /**
   * Logout and clear session.
   */
  logout: () => {
    localStorage.removeItem('omscsync_session');
    window.location.reload();
  },

  /**
   * Check if user has specific permission.
   * @param {string} permission 
   */
  hasPermission: (permission) => {
    const session = AuthEngine.getCurrentUser();
    if (!session) return false;
    
    const rolePermissions = USER_REGISTRY.permissions[session.user.role] || [];
    return rolePermissions.includes(permission);
  },

  /**
   * STRICT SECURITY BOUNDARY: SuperAdmin check.
   */
  isSuperAdmin: () => {
    const session = AuthEngine.getCurrentUser();
    return session?.user?.role === 'SuperAdmin';
  }
};
