"use client";

import { Code2, LogOut, Plus } from "lucide-react";
import { EYEBROW_MONO_CLASS, pillButtonClass } from "@/components/ui/primitives";
import type { User } from "@/lib/api";
import { LANGUAGES } from "@/lib/snippets";

export interface SnippetSidebarProps {
  user: User;
  langFilter: string;
  tagFilter: string;
  allTags: string[];
  loggingOut: boolean;
  logoutError: string | null;
  onNewSnippet: () => void;
  onSelectLang: (lang: string) => void;
  onToggleTag: (tag: string) => void;
  onLogout: () => void;
}

/**
 * Render the dashboard sidebar with New Snippet CTA, language/tag filters, and user session footer.
 */
export function SnippetSidebar({
  user,
  langFilter,
  tagFilter,
  allTags,
  loggingOut,
  logoutError,
  onNewSnippet,
  onSelectLang,
  onToggleTag,
  onLogout,
}: SnippetSidebarProps) {
  return (
    <aside className="flex w-56 flex-col border-r border-hairline bg-canvas p-4">
      <div className="mb-5 flex items-center gap-2">
        <Code2 className="h-5 w-5 text-ink" />
        <span className="text-base font-normal tracking-[-0.02em] text-ink">DevStash</span>
      </div>
      <button
        type="button"
        onClick={onNewSnippet}
        className={pillButtonClass(
          "primary",
          "mb-6 flex w-full items-center justify-center gap-1.5 px-3 py-2 text-sm"
        )}
      >
        <Plus className="h-4 w-4" /> New Snippet
      </button>

      <div className="mb-5">
        <p className={`mb-2 ${EYEBROW_MONO_CLASS}`}>Languages</p>
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => onSelectLang("")}
            className={`block w-full rounded-full border px-3 py-1 text-left text-xs transition-colors ${
              langFilter === ""
                ? "border-pill-border bg-canvas-soft text-ink"
                : "border-transparent text-body-muted hover:bg-canvas-soft hover:text-ink"
            }`}
          >
            All
          </button>
          {LANGUAGES.map((lang) => (
            <button
              key={lang}
              type="button"
              onClick={() => onSelectLang(lang)}
              className={`block w-full rounded-full border px-3 py-1 text-left text-xs transition-colors ${
                langFilter === lang
                  ? "border-pill-border bg-canvas-soft text-ink"
                  : "border-transparent text-body-muted hover:bg-canvas-soft hover:text-ink"
              }`}
            >
              {lang}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        <p className={`mb-2 ${EYEBROW_MONO_CLASS}`}>Tags</p>
        <div className="flex flex-wrap gap-1.5">
          {allTags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => onToggleTag(tag)}
              className={`rounded-full border px-2.5 py-0.5 font-mono text-xs transition-colors ${
                tagFilter === tag
                  ? "border-ink bg-canvas-mid text-ink"
                  : "border-hairline text-body-muted hover:border-pill-border hover:text-ink"
              }`}
            >
              #{tag}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 border-t border-hairline pt-3">
        <div className="flex items-center justify-between text-xs text-body-muted">
          <span className="truncate">{user.name}</span>
          <button
            type="button"
            onClick={onLogout}
            disabled={loggingOut}
            title="Sign out"
            aria-label="Sign out"
            className={pillButtonClass("iconGhost")}
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
        {logoutError && (
          <p role="alert" className="mt-2 text-xs text-rose-400">
            {logoutError}
          </p>
        )}
      </div>
    </aside>
  );
}
