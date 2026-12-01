import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import type { ReactNode } from 'react';
import type { User, Session } from '../types/auth';
import { api, getStoredToken, isTokenExpired } from '../services/api';
import { authService } from '../services/authService';
import { onSessionExpired } from '../services/apiErrorBus';

const IDLE_TIMEOUT_MS = 10 * 60 * 1000;
const ACTIVITY_EVENTS = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'pointerdown'] as const;

interface AuthContextType {
    user: User | null;
    login: (studentId: string, password: string) => Promise<User | null>;
    logout: () => void;
    refreshUser: () => Promise<void>;
    isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [user, setUser] = useState<User | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const lastActivityRef = useRef<number>(0);

    const logout = useCallback(() => {
        sessionStorage.removeItem('osas_welcomed');
        api.auth.logout();
        authService.logout();
        setUser(null);
    }, []);

    useEffect(() => {
        const initAuth = async () => {
            const storedToken = getStoredToken();
            if (storedToken && isTokenExpired(storedToken)) {
                logout();
                setIsLoading(false);
                return;
            }

            try {
                if (!storedToken) throw new Error('no-session');
                const currentUser = await api.auth.getMe();
                if (currentUser) {
                    setUser(currentUser);
                    setIsLoading(false);
                    return;
                }
            } catch {
                if (storedToken) {
                    logout();
                    setIsLoading(false);
                    return;
                }
            }

            // No backend session (offline/demo mode): fall back to the local registry session.
            const localUser = authService.getCurrentUser();
            setUser(localUser);
            setIsLoading(false);
        };
        initAuth();
    }, [logout]);

    useEffect(() => {
        return onSessionExpired(() => logout());
    }, [logout]);

    useEffect(() => {
        if (!user) return;

        let timerId = 0;
        lastActivityRef.current = Date.now();

        const resetIdleTimer = () => {
            window.clearTimeout(timerId);
            timerId = window.setTimeout(() => logout(), IDLE_TIMEOUT_MS);
        };
        const handleActivity = () => {
            lastActivityRef.current = Date.now();
            resetIdleTimer();
        };
        const handleReturn = () => {
            const storedToken = getStoredToken();
            const idleTooLong = Date.now() - lastActivityRef.current >= IDLE_TIMEOUT_MS;
            if (idleTooLong || (storedToken && isTokenExpired(storedToken))) {
                logout();
            }
        };

        const HEARTBEAT_INTERVAL_MS = 2 * 60 * 1000;
        const heartbeatTimerId = window.setInterval(() => {
            if (document.visibilityState === 'visible') {
                api.auth.heartbeat();
            }
        }, HEARTBEAT_INTERVAL_MS);

        const listeners: Array<[string, () => void]> = [];
        for (const eventName of ACTIVITY_EVENTS) {
            const handler = () => handleActivity();
            listeners.push([eventName, handler]);
            window.addEventListener(eventName, handler, { passive: true });
        }
        window.addEventListener('focus', handleReturn);
        document.addEventListener('visibilitychange', handleReturn);
        resetIdleTimer();

        return () => {
            window.clearTimeout(timerId);
            window.clearInterval(heartbeatTimerId);
            for (const [eventName, handler] of listeners) {
                window.removeEventListener(eventName, handler);
            }
            window.removeEventListener('focus', handleReturn);
            document.removeEventListener('visibilitychange', handleReturn);
        };
    }, [user, logout]);

    const login = async (studentId: string, password: string): Promise<User | null> => {
        try {
            const res = await api.auth.login(studentId, password);
            if (res && res.user) {
                setUser(res.user);
                const session: Session = { user: res.user };
                localStorage.setItem('osas_session', JSON.stringify(session));
                return res.user;
            }
        } catch (err: unknown) {
            const error = err as Error;
            const errMsg = String(error?.message || '');
            if (
                errMsg.includes('active on another device') ||
                errMsg.includes('deactivated') ||
                errMsg.includes('no online account') ||
                errMsg.includes('Invalid credentials')
            ) {
                throw error;
            }
            console.warn('Backend login failed, falling back to local registry:', err);
        }

        const localUser = authService.login(studentId, password);
        if (localUser) {
            setUser(localUser);
        }
        return localUser;
    };

    const refreshUser = useCallback(async () => {
        if (!localStorage.getItem('osas_token')) return;
        try {
            const liveUser = await api.auth.getMe();
            setUser(liveUser);
        } catch {
            // keep current session state on transient failure
        }
    }, []);

    return (
        <AuthContext.Provider value={{ user, login, logout, refreshUser, isLoading }}>
            {children}
        </AuthContext.Provider>
    );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};