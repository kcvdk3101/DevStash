"use client";

import { Code2, LogOut, Plus } from "lucide-react";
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
    <aside className="flex w-56 flex-col border-r border-zinc-800/80 bg-[#0f1117] p-4">
      <div className="mb-5 flex items-center gap-2">
        <Code2 className="h-5 w-5 text-indigo-400" />
        <span className="font-semibold text-white">DevStash</span>
      </div>
      <button
        type="button"
        onClick={onNewSnippet}
        className="mb-6 flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-500"
      >
        <Plus className="h-4 w-4" /> New Snippet
      </button>

      <div className="mb-5">
        <p className="mb-2 text-xs font-medium uppercase tracking-wider text-zinc-500">Languages</p>
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => onSelectLang("")}
            className={`block w-full rounded px-2 py-1 text-left text-xs ${
              langFilter === "" ? "bg-zinc-800 text-white" : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            All
          </button>
          {LANGUAGES.map((lang) => (
            <button
              key={lang}
              type="button"
              onClick={() => onSelectLang(lang)}
              className={`block w-full rounded px-2 py-1 text-left text-xs ${
                langFilter === lang ? "bg-zinc-800 text-white" : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {lang}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        <p className="mb-2 text-xs font-medium uppercase tracking-wider text-zinc-500">Tags</p>
        <div className="flex flex-wrap gap-1.5">
          {allTags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => onToggleTag(tag)}
              className={`rounded-full border px-2 py-0.5 text-xs ${
                tagFilter === tag
                  ? "border-indigo-500 bg-indigo-500/20 text-indigo-300"
                  : "border-zinc-800 text-zinc-400 hover:border-zinc-700"
              }`}
            >
              #{tag}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 border-t border-zinc-800 pt-3">
        <div className="flex items-center justify-between text-xs text-zinc-400">
          <span className="truncate">{user.name}</span>
          <button
            type="button"
            onClick={onLogout}
            disabled={loggingOut}
            title="Sign out"
            aria-label="Sign out"
            className="hover:text-white disabled:opacity-60"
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
