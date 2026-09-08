import React, { createContext, useContext, useState, useEffect } from 'react';
import type { ReactNode } from 'react';
import type { User, Session } from '../types/auth';
import { api } from '../services/api';
import { authService } from '../services/authService';

interface AuthContextType {
    user: User | null;
    login: (studentId: string, password: string) => Promise<User | null>;
    logout: () => void;
    isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [user, setUser] = useState<User | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const initAuth = async () => {
            try {
                const currentUser = await api.auth.getMe();
                if (currentUser) {
                    setUser(currentUser);
                    setIsLoading(false);
                    return;
                }
            } catch {
                // Fallback to local session
            }
            const localUser = authService.getCurrentUser();
            setUser(localUser);
            setIsLoading(false);
        };
        initAuth();
    }, []);

    const login = async (studentId: string, password: string): Promise<User | null> => {
        try {
            const res = await api.auth.login(studentId, password);
            if (res && res.user) {
                setUser(res.user);
                const session: Session = { user: res.user };
                localStorage.setItem('omscsync_session', JSON.stringify(session));
                return res.user;
            }
        } catch (err) {
            console.warn('Backend login failed, falling back to local registry:', err);
        }

        const localUser = authService.login(studentId, password);
        if (localUser) {
            setUser(localUser);
        }
        return localUser;
    };

    const logout = () => {
        sessionStorage.removeItem('omscsync_welcomed');
        api.auth.logout();
        authService.logout();
        setUser(null);
    };

    return (
        <AuthContext.Provider value={{ user, login, logout, isLoading }}>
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
