import type { AuthSessionResponse, AuthUserDto, AuthWorkspaceDto } from '@tavlo/shared';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { apiRequest } from '../../lib/api';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

export interface AuthContextValue {
  status: AuthStatus;
  user: AuthUserDto | null;
  workspace: AuthWorkspaceDto | null;
  login: (input: { email: string; password: string }) => Promise<AuthSessionResponse>;
  register: (input: {
    email: string;
    password: string;
    displayName?: string;
  }) => Promise<AuthSessionResponse>;
  logout: () => Promise<void>;
  refreshAuth: () => Promise<void>;
  setUser: (user: AuthUserDto) => void;
  setWorkspace: (workspace: AuthWorkspaceDto) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<AuthUserDto | null>(null);
  const [workspace, setWorkspace] = useState<AuthWorkspaceDto | null>(null);

  const refreshAuth = useCallback(async () => {
    try {
      const data = await apiRequest<AuthSessionResponse>('/api/v1/auth/me');
      setUser(data.user);
      setWorkspace(data.workspace);
      setStatus('authenticated');
    } catch {
      setUser(null);
      setWorkspace(null);
      setStatus('unauthenticated');
    }
  }, []);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  const login = useCallback(async (input: { email: string; password: string }) => {
    const data = await apiRequest<AuthSessionResponse>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    setUser(data.user);
    setWorkspace(data.workspace);
    setStatus('authenticated');
    return data;
  }, []);

  const register = useCallback(
    async (input: { email: string; password: string; displayName?: string }) => {
      const data = await apiRequest<AuthSessionResponse>('/api/v1/auth/register', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      setUser(data.user);
      setWorkspace(data.workspace);
      setStatus('authenticated');
      return data;
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await apiRequest<void>('/api/v1/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
      setWorkspace(null);
      setStatus('unauthenticated');
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        status,
        user,
        workspace,
        login,
        register,
        logout,
        refreshAuth,
        setUser,
        setWorkspace,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useOptionalAuth(): AuthContextValue | null {
  return useContext(AuthContext);
}
