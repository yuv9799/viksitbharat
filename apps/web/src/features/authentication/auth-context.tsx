"use client";

import {
  ApiError,
  api,
  clearAccessToken,
  getAccessToken,
  setAccessToken,
  type UserProfile,
} from "@/lib/api";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  authError: string | null;
  signIn(email: string, password: string): Promise<void>;
  signOut(): void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: Readonly<{ children: React.ReactNode }>) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  // Registered for the whole app lifetime, including sessions started after mount.
  useEffect(() => {
    const onAuthError = () => {
      clearAccessToken();
      setUser(null);
      setAuthError("Your session has expired. Please sign in again.");
    };
    window.addEventListener("auth-error", onAuthError);
    return () => window.removeEventListener("auth-error", onAuthError);
  }, []);

  useEffect(() => {
    let active = true;
    const token = getAccessToken();
    if (!token) {
      setLoading(false);
      return () => {
        active = false;
      };
    }

    api.auth
      .me()
      .then((profile) => {
        if (active) setUser(profile);
      })
      .catch((error: unknown) => {
        if (error instanceof ApiError && error.status === 401) {
          clearAccessToken();
          return;
        }
        if (active) {
          setAuthError(
            error instanceof Error
              ? error.message
              : "Unable to verify the current session.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const session = await api.auth.login(email, password);
    setAccessToken(session.access_token);
    setUser(session.user);
    setAuthError(null);
  }, []);

  const signOut = useCallback(() => {
    api.auth.logout();
    setUser(null);
    setAuthError(null);
  }, []);

  const value = useMemo(
    () => ({ user, loading, authError, signIn, signOut }),
    [user, loading, authError, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used within AuthProvider");
  return value;
}
