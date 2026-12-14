"use client";

import { notifyManager, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { api, type User } from "@/lib/api";
import { authKeys } from "@/lib/queryKeys";

export interface AuthCredentials {
  email: string;
  password: string;
  name?: string;
}

/**
 * Manage session restoration, login/registration submission, and logout state via TanStack Query.
 */
export function useAuth() {
  const queryClient = useQueryClient();
  const [authError, setAuthError] = useState<string | null>(null);

  const meQuery = useQuery({
    queryKey: authKeys.me(),
    queryFn: ({ signal }) => api.me({ signal }).then((res) => res.user),
    retry: false,
    staleTime: 30_000,
  });

  const authMutation = useMutation({
    mutationFn: ({
      mode,
      credentials,
    }: {
      mode: "login" | "register";
      credentials: AuthCredentials;
    }) =>
      mode === "login"
        ? api.login({ email: credentials.email, password: credentials.password })
        : api.register({
            email: credentials.email,
            name: credentials.name ?? "",
            password: credentials.password,
          }),
    onSuccess: (res) => {
      queryClient.setQueryData<User | null>(authKeys.me(), res.user);
    },
  });

  const logoutMutation = useMutation({
    mutationFn: () => api.logout(),
    onSuccess: async () => {
      await queryClient.cancelQueries();
      notifyManager.batch(() => {
        queryClient.clear();
        queryClient.setQueryData<User | null>(authKeys.me(), null);
      });
    },
  });

  const authenticate = useCallback(
    async (mode: "login" | "register", credentials: AuthCredentials): Promise<boolean> => {
      if (authMutation.isPending) return false;

      setAuthError(null);
      try {
        await authMutation.mutateAsync({ mode, credentials });
        return true;
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : "Authentication failed");
        return false;
      }
    },
    [authMutation]
  );

  const logout = useCallback(async () => {
    if (logoutMutation.isPending) return;

    setAuthError(null);
    try {
      await logoutMutation.mutateAsync();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Failed to sign out");
    }
  }, [logoutMutation]);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const user = meQuery.isError ? null : (meQuery.data ?? null);
  const authChecked = !meQuery.isPending;

  return {
    user,
    authChecked,
    submitting: authMutation.isPending,
    loggingOut: logoutMutation.isPending,
    authError,
    authenticate,
    logout,
    clearAuthError,
  };
}
