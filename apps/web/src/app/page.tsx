"use client";

import { useState } from "react";
import { AuthForm } from "@/components/AuthForm";
import { CommandPalette } from "@/components/CommandPalette";
import { CreateSnippetModal } from "@/components/CreateSnippetModal";
import { SnippetList } from "@/components/SnippetList";
import { SnippetPreview } from "@/components/SnippetPreview";
import { SnippetSidebar } from "@/components/SnippetSidebar";
import { useAuth } from "@/hooks/useAuth";
import { useCollections } from "@/hooks/useCollections";
import { useSnippets } from "@/hooks/useSnippets";

export default function HomePage() {
  const auth = useAuth();
  const enabled = Boolean(auth.user);
  const snippets = useSnippets(enabled);
  const collections = useCollections(enabled);
  const [modalOpen, setModalOpen] = useState(false);

  async function handleDeleteCollection(id: string): Promise<boolean> {
    const ok = await collections.deleteCollection(id);
    if (ok) {
      snippets.clearDeletedCollection(id);
      snippets.setCollectionFilter((prev) => (prev === id ? "" : prev));
    }
    return ok;
  }

  const defaultCreateCollectionId =
    snippets.collectionFilter && snippets.collectionFilter !== "uncategorized"
      ? snippets.collectionFilter
      : null;

  if (!auth.authChecked) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-canvas font-mono text-xs uppercase tracking-[0.1em] text-body-muted">
        Restoring DevStash session...
      </main>
    );
  }

  if (!auth.user) {
    return (
      <AuthForm
        submitting={auth.submitting}
        error={auth.authError}
        onSubmit={auth.authenticate}
        onClearError={auth.clearAuthError}
      />
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-canvas text-body">
      <SnippetSidebar
        user={auth.user}
        langFilter={snippets.langFilter}
        tagFilter={snippets.tagFilter}
        allTags={snippets.allTags}
        loggingOut={auth.loggingOut}
        logoutError={auth.authError}
        onNewSnippet={() => setModalOpen(true)}
        onSelectLang={snippets.setLangFilter}
        onToggleTag={(tag) => snippets.setTagFilter((prev) => (prev === tag ? "" : tag))}
        onLogout={() => void auth.logout()}
        collections={collections.collections}
        collectionFilter={snippets.collectionFilter}
        collectionsLoading={collections.loading}
        collectionsError={collections.error}
        collectionActionError={collections.actionError}
        creatingCollection={collections.creating}
        renamingCollectionId={collections.renamingId}
        deletingCollectionId={collections.deletingId}
        onSelectCollection={snippets.setCollectionFilter}
        onRetryCollections={() => void collections.retry()}
        onClearCollectionActionError={collections.clearActionError}
        onCreateCollection={collections.createCollection}
        onRenameCollection={collections.renameCollection}
        onDeleteCollection={handleDeleteCollection}
      />

      <SnippetList
        snippets={snippets.snippets}
        total={snippets.total}
        selectedId={snippets.selectedId}
        query={snippets.query}
        loading={snippets.loading}
        isFiltering={snippets.isFiltering}
        error={snippets.listError}
        hasActiveFilters={snippets.hasActiveFilters}
        hasMore={snippets.hasMore}
        loadingMore={snippets.loadingMore}
        loadMoreError={snippets.loadMoreError}
        onQueryChange={snippets.setQuery}
        onSelect={snippets.selectSnippet}
        onRetry={() => void snippets.retry()}
        onLoadMore={() => void snippets.loadMore()}
        onClearFilters={snippets.clearFilters}
        onNewSnippet={() => setModalOpen(true)}
      />

      <SnippetPreview
        key={snippets.selected?.id ?? "empty"}
        snippet={snippets.selected}
        pinningId={snippets.pinningId}
        sharingId={snippets.sharingId}
        deletingId={snippets.deletingId}
        actionError={snippets.actionError}
        onTogglePin={(snippet) => void snippets.togglePin(snippet)}
        onToggleShare={(snippet) => void snippets.toggleShare(snippet)}
        onDelete={(id) => void snippets.deleteSnippet(id)}
        collections={collections.collections}
        movingCollectionId={snippets.movingCollectionId}
        onChangeCollection={(snippet, colId) => void snippets.moveSnippetCollection(snippet, colId)}
      />

      <CreateSnippetModal
        open={modalOpen}
        saving={snippets.creating}
        collections={collections.collections}
        defaultCollectionId={defaultCreateCollectionId}
        onClose={() => setModalOpen(false)}
        onCreate={snippets.createSnippet}
      />

      <CommandPalette
        enabled={enabled && !modalOpen}
        onSelectSnippet={snippets.selectSnippetItem}
      />
    </div>
  );
}
