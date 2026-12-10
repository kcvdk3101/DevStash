"use client";

import { Code2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { AuthCredentials } from "@/hooks/useAuth";

export interface AuthFormProps {
  submitting: boolean;
  error: string | null;
  onSubmit: (mode: "login" | "register", credentials: AuthCredentials) => Promise<boolean>;
  onClearError: () => void;
}

/**
 * Render the sign-in / registration form with colocated input state and pending submit guard.
 */
export function AuthForm({ submitting, error, onSubmit, onClearError }: AuthFormProps) {
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    await onSubmit(authMode, { email, name, password });
  }

  function handleToggleMode() {
    setAuthMode((prev) => (prev === "login" ? "register" : "login"));
    onClearError();
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-xl border border-zinc-800 bg-[#0f1117] p-6 shadow-2xl">
        <div className="mb-6 flex items-center gap-2">
          <Code2 className="h-6 w-6 text-indigo-400" />
          <h1 className="text-xl font-semibold text-white">DevStash</h1>
        </div>
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {authMode === "register" && (
            <input
              type="text"
              aria-label="Name"
              placeholder="Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              disabled={submitting}
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500 disabled:opacity-60"
            />
          )}
          <input
            type="email"
            aria-label="Email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            disabled={submitting}
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500 disabled:opacity-60"
          />
          <input
            type="password"
            aria-label="Password"
            placeholder="Password (min 8 chars)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            disabled={submitting}
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500 disabled:opacity-60"
          />
          {error && (
            <p role="alert" className="text-xs text-rose-400">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-indigo-600 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-60"
          >
            {submitting
              ? authMode === "login"
                ? "Signing in..."
                : "Creating account..."
              : authMode === "login"
                ? "Sign In"
                : "Create Account"}
          </button>
        </form>
        <button
          type="button"
          disabled={submitting}
          onClick={handleToggleMode}
          className="mt-4 w-full text-center text-xs text-zinc-400 hover:text-zinc-200 disabled:opacity-60"
        >
          {authMode === "login"
            ? "Need an account? Register"
            : "Already have an account? Sign in"}
        </button>
      </div>
    </main>
  );
}
