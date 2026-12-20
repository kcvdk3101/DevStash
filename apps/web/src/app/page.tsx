"use client";

import { useState } from "react";
import { AuthForm } from "@/components/AuthForm";
import { CommandPalette } from "@/components/CommandPalette";
import { CreateSnippetModal } from "@/components/CreateSnippetModal";
import { SnippetList } from "@/components/SnippetList";
import { SnippetPreview } from "@/components/SnippetPreview";
import { SnippetSidebar } from "@/components/SnippetSidebar";
import { useAuth } from "@/hooks/useAuth";
import { useSnippets } from "@/hooks/useSnippets";

export default function HomePage() {
  const {
    user,
    authChecked,
    submitting,
    loggingOut,
    authError,
    authenticate,
    logout,
    clearAuthError,
  } = useAuth();
  const {
    snippets,
    total,
    selected,
    selectedId,
    selectSnippet,
    selectSnippetItem,
    query,
    setQuery,
    langFilter,
    setLangFilter,
    tagFilter,
    setTagFilter,
    hasActiveFilters,
    clearFilters,
    allTags,
    loading,
    isFiltering,
    listError,
    hasMore,
    loadingMore,
    loadMoreError,
    creating,
    pinningId,
    sharingId,
    deletingId,
    actionError,
    retry,
    loadMore,
    createSnippet,
    togglePin,
    toggleShare,
    deleteSnippet,
  } = useSnippets(Boolean(user));
  const [modalOpen, setModalOpen] = useState(false);

  if (!authChecked) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-canvas font-mono text-xs uppercase tracking-[0.1em] text-body-muted">
        Restoring DevStash session...
      </main>
    );
  }

  if (!user) {
    return (
      <AuthForm
        submitting={submitting}
        error={authError}
        onSubmit={authenticate}
        onClearError={clearAuthError}
      />
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-canvas text-body">
      <SnippetSidebar
        user={user}
        langFilter={langFilter}
        tagFilter={tagFilter}
        allTags={allTags}
        loggingOut={loggingOut}
        logoutError={authError}
        onNewSnippet={() => setModalOpen(true)}
        onSelectLang={setLangFilter}
        onToggleTag={(tag) => setTagFilter((prev) => (prev === tag ? "" : tag))}
        onLogout={() => void logout()}
      />

      <SnippetList
        snippets={snippets}
        total={total}
        selectedId={selectedId}
        query={query}
        loading={loading}
        isFiltering={isFiltering}
        error={listError}
        hasActiveFilters={hasActiveFilters}
        hasMore={hasMore}
        loadingMore={loadingMore}
        loadMoreError={loadMoreError}
        onQueryChange={setQuery}
        onSelect={selectSnippet}
        onRetry={() => void retry()}
        onLoadMore={() => void loadMore()}
        onClearFilters={clearFilters}
        onNewSnippet={() => setModalOpen(true)}
      />

      <SnippetPreview
        key={selected?.id ?? "empty"}
        snippet={selected}
        pinningId={pinningId}
        sharingId={sharingId}
        deletingId={deletingId}
        actionError={actionError}
        onTogglePin={(snippet) => void togglePin(snippet)}
        onToggleShare={(snippet) => void toggleShare(snippet)}
        onDelete={(id) => void deleteSnippet(id)}
      />

      <CreateSnippetModal
        open={modalOpen}
        saving={creating}
        onClose={() => setModalOpen(false)}
        onCreate={createSnippet}
      />

      <CommandPalette
        enabled={Boolean(user) && !modalOpen}
        onSelectSnippet={selectSnippetItem}
      />
    </div>
  );
}
