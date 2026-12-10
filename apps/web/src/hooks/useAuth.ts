"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, type User } from "@/lib/api";

export interface AuthCredentials {
  email: string;
  password: string;
  name?: string;
}

/**
 * Manage session restoration, login/registration submission, and logout state.
 */
export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const submittingRef = useRef(false);
  const loggingOutRef = useRef(false);

  useEffect(() => {
    let cancelled = false;

    api
      .me()
      .then((res) => {
        if (!cancelled) {
          setUser(res.user);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setUser(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setAuthChecked(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const authenticate = useCallback(
    async (mode: "login" | "register", credentials: AuthCredentials): Promise<boolean> => {
      if (submittingRef.current) return false;

      submittingRef.current = true;
      setSubmitting(true);
      setAuthError(null);
      try {
        const res =
          mode === "login"
            ? await api.login({ email: credentials.email, password: credentials.password })
            : await api.register({
                email: credentials.email,
                name: credentials.name ?? "",
                password: credentials.password,
              });
        setUser(res.user);
        return true;
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : "Authentication failed");
        return false;
      } finally {
        submittingRef.current = false;
        setSubmitting(false);
      }
    },
    []
  );

  const logout = useCallback(async () => {
    if (loggingOutRef.current) return;

    loggingOutRef.current = true;
    setLoggingOut(true);
    setAuthError(null);
    try {
      await api.logout();
      setUser(null);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Failed to sign out");
    } finally {
      loggingOutRef.current = false;
      setLoggingOut(false);
    }
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  return {
    user,
    authChecked,
    submitting,
    loggingOut,
    authError,
    authenticate,
    logout,
    clearAuthError,
  };
}
