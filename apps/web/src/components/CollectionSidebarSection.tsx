"use client";

import { Check, Folder, FolderPlus, Pencil, Trash2, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import {
  ERROR_ALERT_CLASS,
  EYEBROW_MONO_CLASS,
  INPUT_SURFACE_CLASS,
  pillButtonClass,
} from "@/components/ui/primitives";
import type { Collection } from "@/lib/api";

export interface CollectionSidebarSectionProps {
  collections: Collection[];
  selectedCollectionId: string;
  loading: boolean;
  error: string | null;
  actionError: string | null;
  creating: boolean;
  renamingId: string | null;
  deletingId: string | null;
  onSelectCollection: (id: string) => void;
  onRetry: () => void;
  onClearActionError?: () => void;
  onCreateCollection: (name: string) => Promise<Collection | null>;
  onRenameCollection: (id: string, name: string) => Promise<Collection | null>;
  onDeleteCollection: (id: string) => Promise<boolean>;
}

/**
 * Focused sidebar section for filtering, creating, renaming, and deleting collections.
 */
export function CollectionSidebarSection({
  collections,
  selectedCollectionId,
  loading,
  error,
  actionError,
  creating,
  renamingId,
  deletingId,
  onSelectCollection,
  onRetry,
  onClearActionError,
  onCreateCollection,
  onRenameCollection,
  onDeleteCollection,
}: CollectionSidebarSectionProps) {
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const isMutationBusy = Boolean(renamingId || deletingId);

  async function handleCreateSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed || creating) return;
    const created = await onCreateCollection(trimmed);
    if (created) {
      setNewName("");
      setCreateOpen(false);
    }
  }

  async function handleRenameSubmit(e: FormEvent<HTMLFormElement>, id: string) {
    e.preventDefault();
    const trimmed = editingName.trim();
    if (!trimmed || renamingId === id) return;
    const updated = await onRenameCollection(id, trimmed);
    if (updated) {
      setEditingId(null);
      setEditingName("");
    }
  }

  return (
    <div className="mb-5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className={EYEBROW_MONO_CLASS}>Collections</p>
        <button
          type="button"
          aria-label="New collection"
          title="New collection"
          disabled={creating}
          onClick={() => {
            setCreateOpen((prev) => !prev);
            setNewName("");
            onClearActionError?.();
          }}
          className={pillButtonClass("iconGhost", "p-1")}
        >
          {createOpen ? <X className="h-3.5 w-3.5" /> : <FolderPlus className="h-3.5 w-3.5" />}
        </button>
      </div>

      {createOpen && (
        <form onSubmit={(e) => void handleCreateSubmit(e)} className="mb-2 flex items-center gap-1.5">
          <input
            type="text"
            aria-label="New collection name"
            placeholder="Folder name..."
            maxLength={60}
            value={newName}
            disabled={creating}
            onChange={(e) => setNewName(e.target.value)}
            className={`min-w-0 flex-1 px-2.5 py-1 text-xs ${INPUT_SURFACE_CLASS}`}
          />
          <button
            type="submit"
            aria-label="Save collection"
            disabled={creating || !newName.trim()}
            className={pillButtonClass("iconOutline", "shrink-0 p-1")}
          >
            <Check className="h-3.5 w-3.5" />
          </button>
        </form>
      )}

      {actionError && (
        <p role="alert" className={`mb-2 px-2.5 py-1.5 text-xs ${ERROR_ALERT_CLASS}`}>
          {actionError}
        </p>
      )}

      <div className="space-y-1">
        <button
          type="button"
          onClick={() => onSelectCollection("")}
          className={`block w-full rounded-full border px-3 py-1 text-left text-xs transition-all duration-150 ${
            selectedCollectionId === ""
              ? "border-pill-border bg-canvas-soft text-ink"
              : "border-transparent text-body-muted hover:border-hairline hover:bg-canvas-soft hover:text-ink"
          }`}
        >
          All
        </button>
        <button
          type="button"
          onClick={() => onSelectCollection("uncategorized")}
          className={`block w-full rounded-full border px-3 py-1 text-left text-xs transition-all duration-150 ${
            selectedCollectionId === "uncategorized"
              ? "border-pill-border bg-canvas-soft text-ink"
              : "border-transparent text-body-muted hover:border-hairline hover:bg-canvas-soft hover:text-ink"
          }`}
        >
          Uncategorized
        </button>

        {loading ? (
          <div role="status" aria-live="polite" className="space-y-1.5 pt-1">
            <div className="h-6 animate-pulse rounded-full bg-canvas-soft" />
            <div className="h-6 animate-pulse rounded-full bg-canvas-soft" />
          </div>
        ) : error ? (
          <div role="alert" className={`mt-1 p-2 text-xs ${ERROR_ALERT_CLASS}`}>
            <p className="text-rose-300">{error}</p>
            <button
              type="button"
              onClick={onRetry}
              className={pillButtonClass("dangerOutline", "mt-2 px-2.5 py-1")}
            >
              Retry
            </button>
          </div>
        ) : collections.length === 0 ? (
          <p className="px-3 py-1 text-xs text-body-muted">No collections yet.</p>
        ) : (
          collections.map((col) => {
            const isSelected = selectedCollectionId === col.id;
            const isBusy = isMutationBusy;

            if (editingId === col.id) {
              return (
                <form
                  key={col.id}
                  onSubmit={(e) => void handleRenameSubmit(e, col.id)}
                  className="flex items-center gap-1 px-1 py-0.5"
                >
                  <input
                    type="text"
                    aria-label={`Rename ${col.name} input`}
                    maxLength={60}
                    value={editingName}
                    disabled={isBusy}
                    onChange={(e) => setEditingName(e.target.value)}
                    className={`min-w-0 flex-1 px-2 py-1 text-xs ${INPUT_SURFACE_CLASS}`}
                  />
                  <button
                    type="submit"
                    aria-label={`Save ${col.name}`}
                    disabled={isBusy || !editingName.trim()}
                    className={pillButtonClass("iconOutline", "shrink-0 p-1")}
                  >
                    <Check className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Cancel rename ${col.name}`}
                    disabled={isBusy}
                    onClick={() => {
                      setEditingId(null);
                      setEditingName("");
                      onClearActionError?.();
                    }}
                    className={pillButtonClass("iconGhost", "shrink-0 p-1")}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </form>
              );
            }

            return (
              <div
                key={col.id}
                className={`group relative flex items-center justify-between gap-1 rounded-full border px-2 py-1 transition-all duration-150 ${
                  isSelected
                    ? "border-pill-border bg-canvas-soft text-ink"
                    : "border-transparent text-body-muted hover:border-hairline hover:bg-canvas-soft hover:text-ink"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectCollection(col.id)}
                  className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-xs"
                >
                  <Folder aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{col.name}</span>{" "}
                  <span className="ml-auto shrink-0 font-mono text-[11px] tabular-nums text-body-muted transition-opacity lg:group-hover:opacity-0 lg:group-focus-within:opacity-0">
                    {col.snippetCount}
                  </span>
                </button>
                <div className="flex shrink-0 items-center gap-0.5 transition-opacity lg:pointer-events-none lg:absolute lg:right-2 lg:top-1/2 lg:-translate-y-1/2 lg:rounded-full lg:bg-canvas-soft lg:pl-1 lg:opacity-0 lg:group-hover:pointer-events-auto lg:group-hover:opacity-100 lg:group-focus-within:pointer-events-auto lg:group-focus-within:opacity-100">
                  <button
                    type="button"
                    aria-label={`Rename ${col.name}`}
                    title={`Rename ${col.name}`}
                    disabled={isBusy}
                    onClick={() => {
                      setEditingId(col.id);
                      setEditingName(col.name);
                    }}
                    className="rounded-full p-0.5 text-body-muted transition-colors hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${col.name}`}
                    title={`Delete ${col.name}`}
                    disabled={isBusy}
                    onClick={() => void onDeleteCollection(col.id)}
                    className="rounded-full p-0.5 text-body-muted transition-colors hover:text-rose-300 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
