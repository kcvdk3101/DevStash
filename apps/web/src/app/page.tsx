"use client";

import { AuthForm } from "@/components/AuthForm";
import { CommandPalette } from "@/components/CommandPalette";
import { SnippetFormModal } from "@/components/SnippetFormModal";
import { MobileTopBar } from "@/components/MobileTopBar";
import { SnippetList } from "@/components/SnippetList";
import { SnippetPreview } from "@/components/SnippetPreview";
import { SnippetSidebar } from "@/components/SnippetSidebar";
import { useAuth } from "@/hooks/useAuth";
import { useCollections } from "@/hooks/useCollections";
import { useDashboardLayout } from "@/hooks/useDashboardLayout";
import { useSnippets } from "@/hooks/useSnippets";

export default function HomePage() {
  const auth = useAuth();
  const enabled = Boolean(auth.user);
  const snippets = useSnippets(enabled);
  const collections = useCollections(enabled);
  const layout = useDashboardLayout(enabled);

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
  const activeModalSnippet =
    layout.modalState && layout.modalState.mode !== "create" ? layout.modalState.snippet : null;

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
    <div className="flex h-dvh flex-col overflow-hidden bg-canvas text-body lg:flex-row">
      <MobileTopBar
        sidebarOpen={layout.sidebarOpen}
        onOpenSidebar={layout.openSidebar}
        onNewSnippet={layout.openNewSnippet}
      />
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {layout.sidebarOpen && (
          <div
            aria-hidden="true"
            data-testid="sidebar-backdrop"
            onClick={layout.closeSidebar}
            className="fixed inset-0 z-30 bg-canvas/75 backdrop-blur-[1px] lg:hidden"
          />
        )}
        <SnippetSidebar
          user={auth.user}
          langFilter={snippets.langFilter}
          tagFilter={snippets.tagFilter}
          allTags={snippets.allTags}
          loggingOut={auth.loggingOut}
          logoutError={auth.authError}
          mobileOpen={layout.sidebarOpen}
          onCloseMobile={layout.closeSidebar}
          onNewSnippet={layout.openNewSnippet}
          onSelectLang={(lang) => { snippets.setLangFilter(lang); layout.onFilterSelected(); }}
          onToggleTag={(tag) => { snippets.setTagFilter((prev) => (prev === tag ? "" : tag)); layout.onFilterSelected(); }}
          onLogout={() => void auth.logout()}
          collections={collections.collections}
          collectionFilter={snippets.collectionFilter}
          collectionsLoading={collections.loading}
          collectionsError={collections.error}
          collectionActionError={collections.actionError}
          creatingCollection={collections.creating}
          renamingCollectionId={collections.renamingId}
          deletingCollectionId={collections.deletingId}
          onSelectCollection={(id) => { snippets.setCollectionFilter(id); layout.onFilterSelected(); }}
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
          className={layout.mobileView === "preview" ? "hidden md:flex" : "w-full flex-1 md:flex-none"}
          onQueryChange={snippets.setQuery}
          onSelect={(id) => { snippets.selectSnippet(id); layout.showPreview(); }}
          onRetry={() => void snippets.retry()}
          onLoadMore={() => void snippets.loadMore()}
          onClearFilters={snippets.clearFilters}
          onNewSnippet={layout.openNewSnippet}
        />
        <SnippetPreview
          key={snippets.selected?.id ?? "empty"}
          snippet={snippets.selected}
          pinningId={snippets.pinningId}
          sharingId={snippets.sharingId}
          deletingId={snippets.deletingId}
          updatingId={snippets.updatingId}
          duplicating={layout.modalState?.mode === "duplicate" && snippets.creating}
          actionError={snippets.actionError}
          className={layout.mobileView === "list" ? "hidden md:block" : "block"}
          onBack={layout.showList}
          onEdit={layout.openEditSnippet}
          onDuplicate={layout.openDuplicateSnippet}
          onTogglePin={(snippet) => void snippets.togglePin(snippet)}
          onToggleShare={(snippet) => void snippets.toggleShare(snippet)}
          onDelete={(id) => void snippets.deleteSnippet(id).then((ok) => { if (ok) layout.showList(); })}
          collections={collections.collections}
          movingCollectionId={snippets.movingCollectionId}
          onChangeCollection={(snippet, colId) => void snippets.moveSnippetCollection(snippet, colId)}
        />
      </div>
      <SnippetFormModal
        open={layout.modalOpen}
        mode={layout.modalState?.mode ?? "create"}
        initialSnippet={activeModalSnippet}
        saving={snippets.creating || snippets.updating}
        collections={collections.collections}
        defaultCollectionId={defaultCreateCollectionId}
        onClose={layout.closeModal}
        onCreate={async (payload) => {
          const created = await snippets.createSnippet(payload);
          if (created) layout.onSnippetCreated();
          return created;
        }}
        onUpdate={async (id, payload) => {
          const updated = await snippets.updateSnippet(id, payload);
          if (updated) layout.onSnippetCreated();
          return updated;
        }}
      />
      <CommandPalette
        enabled={enabled && !layout.modalOpen}
        onSelectSnippet={(snippet) => { snippets.selectSnippetItem(snippet); layout.showPreview(); }}
      />
    </div>
  );
}
