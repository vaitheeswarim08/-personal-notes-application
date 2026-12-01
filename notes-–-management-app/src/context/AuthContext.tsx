import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { api, registerUnauthorizedHandler, setAuthToken } from '../api/axios';
import type { User } from '../types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (name: string, email: string, password: string) => Promise<void>;
  loginDemo: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const LOGOUT_FLAG = 'notes_explicit_logout';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const handleUnauthorized = useCallback(() => {
    setAuthToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(handleUnauthorized);
  }, [handleUnauthorized]);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      try {
        const res = await api.get<{ user: User; token: string }>('/auth/me');
        if (active) {
          setAuthToken(res.data.token);
          setUser(res.data.user);
        }
      } catch {
        const wasLoggedOut = sessionStorage.getItem(LOGOUT_FLAG) === '1';
        if (!wasLoggedOut) {
          try {
            const demoRes = await api.post<{ token: string; user: User }>('/auth/demo');
            if (active) {
              setAuthToken(demoRes.data.token);
              setUser(demoRes.data.user);
              return;
            }
          } catch {
            // Fall through to unauthenticated state
          }
        }
        if (active) {
          setAuthToken(null);
          setUser(null);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }
    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    sessionStorage.removeItem(LOGOUT_FLAG);
    const res = await api.post<{ token: string; user: User }>('/auth/login', {
      email,
      password,
    });
    setAuthToken(res.data.token);
    setUser(res.data.user);
  }, []);

  const signup = useCallback(async (name: string, email: string, password: string) => {
    sessionStorage.removeItem(LOGOUT_FLAG);
    const res = await api.post<{ token: string; user: User }>('/auth/signup', {
      name,
      email,
      password,
    });
    setAuthToken(res.data.token);
    setUser(res.data.user);
  }, []);

  const loginDemo = useCallback(async () => {
    sessionStorage.removeItem(LOGOUT_FLAG);
    const res = await api.post<{ token: string; user: User }>('/auth/demo');
    setAuthToken(res.data.token);
    setUser(res.data.user);
  }, []);

  const logout = useCallback(async () => {
    sessionStorage.setItem(LOGOUT_FLAG, '1');
    try {
      await api.post('/auth/logout');
    } catch {
      // Ignore network errors during logout
    } finally {
      setAuthToken(null);
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, signup, loginDemo, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
