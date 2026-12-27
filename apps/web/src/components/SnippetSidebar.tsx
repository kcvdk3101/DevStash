"use client";

import { Code2, LogOut, Plus, X } from "lucide-react";
import { useState } from "react";
import { CollectionSidebarSection } from "@/components/CollectionSidebarSection";
import { EYEBROW_MONO_CLASS, pillButtonClass } from "@/components/ui/primitives";
import type { Collection, User } from "@/lib/api";
import { LANGUAGES } from "@/lib/snippets";
import { getTechColor } from "@/lib/techColors";

const LANGUAGES_COLLAPSED_LIMIT = 8;
const TAGS_COLLAPSED_LIMIT = 10;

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
  collections?: Collection[];
  collectionFilter?: string;
  collectionsLoading?: boolean;
  collectionsError?: string | null;
  collectionActionError?: string | null;
  creatingCollection?: boolean;
  renamingCollectionId?: string | null;
  deletingCollectionId?: string | null;
  onSelectCollection?: (id: string) => void;
  onRetryCollections?: () => void;
  onClearCollectionActionError?: () => void;
  onCreateCollection?: (name: string) => Promise<Collection | null>;
  onRenameCollection?: (id: string, name: string) => Promise<Collection | null>;
  onDeleteCollection?: (id: string) => Promise<boolean>;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

/**
 * Render the dashboard sidebar with New Snippet CTA, collections, language/tag filters, and user session footer.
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
  collections = [],
  collectionFilter = "",
  collectionsLoading = false,
  collectionsError = null,
  collectionActionError = null,
  creatingCollection = false,
  renamingCollectionId = null,
  deletingCollectionId = null,
  onSelectCollection,
  onRetryCollections,
  onClearCollectionActionError,
  onCreateCollection,
  onRenameCollection,
  onDeleteCollection,
  mobileOpen = false,
  onCloseMobile,
}: SnippetSidebarProps) {
  const [showAllLanguages, setShowAllLanguages] = useState(false);
  const [showAllTags, setShowAllTags] = useState(false);

  const collapsedLanguages: readonly string[] = LANGUAGES.slice(0, LANGUAGES_COLLAPSED_LIMIT);
  const visibleLanguages: readonly string[] =
    showAllLanguages || LANGUAGES.length <= LANGUAGES_COLLAPSED_LIMIT
      ? LANGUAGES
      : langFilter &&
          (LANGUAGES as readonly string[]).includes(langFilter) &&
          !collapsedLanguages.includes(langFilter)
        ? [...collapsedLanguages, langFilter]
        : collapsedLanguages;

  const collapsedTags = allTags.slice(0, TAGS_COLLAPSED_LIMIT);
  const visibleTags =
    showAllTags || allTags.length <= TAGS_COLLAPSED_LIMIT
      ? allTags
      : tagFilter && allTags.includes(tagFilter) && !collapsedTags.includes(tagFilter)
        ? [...collapsedTags, tagFilter]
        : collapsedTags;

  return (
    <aside
      id="dashboard-sidebar"
      aria-label="Workspace navigation"
      className={`fixed inset-y-0 left-0 z-40 flex h-full w-64 max-w-[85vw] shrink-0 flex-col border-r border-hairline bg-canvas p-4 transition-transform duration-200 ease-out lg:static lg:z-auto lg:w-56 lg:max-w-none lg:translate-x-0 ${
        mobileOpen ? "translate-x-0" : "-translate-x-full"
      }`}
    >
      <div className="mb-5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Code2 className="h-5 w-5 text-ink" />
          <span className="text-base font-normal tracking-[-0.02em] text-ink">DevStash</span>
        </div>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className={pillButtonClass("iconGhost", "lg:hidden")}
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      <div className="mb-5">
        <button
          type="button"
          onClick={onNewSnippet}
          className={pillButtonClass(
            "primary",
            "flex w-full items-center justify-center gap-1.5 px-3 py-2 text-sm"
          )}
        >
          <Plus className="h-4 w-4" /> New Snippet
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {onSelectCollection && (
          <CollectionSidebarSection
            collections={collections}
            selectedCollectionId={collectionFilter}
            loading={collectionsLoading}
            error={collectionsError}
            actionError={collectionActionError}
            creating={creatingCollection}
            renamingId={renamingCollectionId}
            deletingId={deletingCollectionId}
            onSelectCollection={onSelectCollection}
            onRetry={onRetryCollections ?? (() => {})}
            onClearActionError={onClearCollectionActionError}
            onCreateCollection={onCreateCollection ?? (async () => null)}
            onRenameCollection={onRenameCollection ?? (async () => null)}
            onDeleteCollection={onDeleteCollection ?? (async () => false)}
          />
        )}

        <div className="mb-5">
          <p className={`mb-2 ${EYEBROW_MONO_CLASS}`}>Languages</p>
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => onSelectLang("")}
              className={`flex min-h-10 w-full items-center rounded-full border px-3 py-1 text-left text-xs transition-all duration-150 sm:min-h-0 ${
                langFilter === ""
                  ? "border-pill-border bg-canvas-soft text-ink"
                  : "border-transparent text-body-muted hover:border-hairline hover:bg-canvas-soft hover:text-ink"
              }`}
            >
              All
            </button>
            {visibleLanguages.map((lang) => {
              const tech = getTechColor(lang);
              return (
                <button
                  key={lang}
                  type="button"
                  onClick={() => onSelectLang(lang)}
                  className={`flex min-h-10 w-full items-center gap-2 rounded-full border px-3 py-1 text-left text-xs transition-all duration-150 sm:min-h-0 ${
                    langFilter === lang
                      ? tech.activeBadge
                      : "border-transparent text-body-muted hover:border-hairline hover:bg-canvas-soft hover:text-ink"
                  }`}
                >
                  <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${tech.dot}`} />
                  <span>{lang}</span>
                </button>
              );
            })}
          </div>
          {LANGUAGES.length > LANGUAGES_COLLAPSED_LIMIT && (
            <button
              type="button"
              onClick={() => setShowAllLanguages((prev) => !prev)}
              className="mt-1 inline-flex min-h-10 items-center font-mono text-[11px] uppercase tracking-[0.08em] text-body-muted transition-colors hover:text-ink sm:mt-2 sm:min-h-0"
            >
              {showAllLanguages ? "Show less" : `Show all (${LANGUAGES.length})`}
            </button>
          )}
        </div>

        <div>
          <p className={`mb-2 ${EYEBROW_MONO_CLASS}`}>Tags</p>
          <div className="flex flex-wrap gap-1.5">
            {visibleTags.map((tag) => {
              const tech = getTechColor(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => onToggleTag(tag)}
                  className={`rounded-full border px-2.5 py-0.5 font-mono text-xs transition-all duration-150 active:scale-[0.97] ${
                    tagFilter === tag
                      ? tech.activeBadge
                      : "border-hairline bg-canvas-soft/50 text-body-muted hover:border-border-hover hover:bg-canvas-soft hover:text-ink"
                  }`}
                >
                  #{tag}
                </button>
              );
            })}
          </div>
          {allTags.length > TAGS_COLLAPSED_LIMIT && (
            <button
              type="button"
              onClick={() => setShowAllTags((prev) => !prev)}
              className="mt-1 inline-flex min-h-10 items-center font-mono text-[11px] uppercase tracking-[0.08em] text-body-muted transition-colors hover:text-ink sm:mt-2 sm:min-h-0"
            >
              {showAllTags ? "Show less" : `Show all (${allTags.length})`}
            </button>
          )}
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
