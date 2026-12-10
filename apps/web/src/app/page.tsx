"use client";

import { useState } from "react";
import { AuthForm } from "@/components/AuthForm";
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
    selected,
    selectedId,
    selectSnippet,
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
    listError,
    creating,
    pinningId,
    sharingId,
    deletingId,
    actionError,
    retry,
    createSnippet,
    togglePin,
    toggleShare,
    deleteSnippet,
  } = useSnippets(Boolean(user));
  const [modalOpen, setModalOpen] = useState(false);

  if (!authChecked) {
    return (
      <main className="flex min-h-screen items-center justify-center text-sm text-zinc-400">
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
    <div className="flex h-screen overflow-hidden bg-[#0b0d12] text-zinc-200">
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
        selectedId={selectedId}
        query={query}
        loading={loading}
        error={listError}
        hasActiveFilters={hasActiveFilters}
        onQueryChange={setQuery}
        onSelect={selectSnippet}
        onRetry={() => void retry()}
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
    </div>
  );
}
