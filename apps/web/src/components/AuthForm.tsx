"use client";

import { Code2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import {
  CARD_SURFACE_CLASS,
  INPUT_SURFACE_CLASS,
  pillButtonClass,
} from "@/components/ui/primitives";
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
    <main className="flex min-h-screen items-center justify-center bg-canvas p-4">
      <div
        className={`w-full max-w-sm p-5 transition-colors hover:border-border-hover animate-ds-scale-in sm:p-6 ${CARD_SURFACE_CLASS}`}
      >
        <div className="mb-6 flex items-center gap-2">
          <Code2 className="h-5 w-5 text-ink" />
          <h1 className="text-2xl font-normal tracking-[-0.025em] text-ink">DevStash</h1>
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
              className={`w-full px-3 py-2.5 ${INPUT_SURFACE_CLASS}`}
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
            className={`w-full px-3 py-2.5 ${INPUT_SURFACE_CLASS}`}
          />
          <input
            type="password"
            aria-label="Password"
            placeholder="Password (min 8 chars)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            disabled={submitting}
            className={`w-full px-3 py-2.5 ${INPUT_SURFACE_CLASS}`}
          />
          {error && (
            <p role="alert" className="text-xs text-rose-400">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={submitting}
            className={pillButtonClass("primary", "min-h-11 w-full px-4 py-2 text-sm md:min-h-0")}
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
          className={pillButtonClass(
            "outlineMuted",
            "mt-3 min-h-11 w-full px-3 py-2 text-xs md:min-h-0"
          )}
        >
          {authMode === "login"
            ? "Need an account? Register"
            : "Already have an account? Sign in"}
        </button>
      </div>
    </main>
  );
}
