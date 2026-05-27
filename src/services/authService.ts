import type { User, Session } from '../types/auth';
import { USER_REGISTRY } from './mockRegistry';

class AuthService {
    private static instance: AuthService;
    private readonly SESSION_KEY = 'omscsync_session';

    private constructor() {}

    public static getInstance(): AuthService {
        if (!AuthService.instance) {
            AuthService.instance = new AuthService();
        }
        return AuthService.instance;
    }

    public login(identifier: string, password: string): User | null {
        const user = USER_REGISTRY.find(u => 
            (u.studentId === identifier || u.orgId === identifier || u.adminId === identifier) && 
            u.password === password
        );
        if (user) {
            const session: Session = { user };
            localStorage.setItem(this.SESSION_KEY, JSON.stringify(session));
            return user;
        }
        return null;
    }

    public getCurrentUser(): User | null {
        const raw = localStorage.getItem(this.SESSION_KEY);
        if (raw) {
            try {
                const session: Session = JSON.parse(raw);
                return session.user;
            } catch (e) {
                console.error('Failed to parse session', e);
                return null;
            }
        }

        // Bridge recovery (URL-based session for file:// or legacy support)
        const params = new URLSearchParams(window.location.search);
        const bridge = params.get('session');
        if (bridge) {
            try {
                const user: User = JSON.parse(decodeURIComponent(atob(bridge)));
                const session: Session = { user };
                localStorage.setItem(this.SESSION_KEY, JSON.stringify(session));
                return user;
            } catch (e) {
                console.error('Failed to parse bridge session', e);
            }
        }
        return null;
    }

    public logout(): void {
        localStorage.removeItem(this.SESSION_KEY);
    }
}

export const authService = AuthService.getInstance();
