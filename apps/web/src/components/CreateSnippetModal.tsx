"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  CARD_SURFACE_CLASS,
  INPUT_SURFACE_CLASS,
  pillButtonClass,
} from "@/components/ui/primitives";
import type { CreateSnippetPayload } from "@/hooks/useSnippets";
import type { Collection, Snippet } from "@/lib/api";
import { LANGUAGES, parseTagInput } from "@/lib/snippets";

export interface CreateSnippetModalProps {
  open: boolean;
  saving: boolean;
  collections?: Collection[];
  defaultCollectionId?: string | null;
  onClose: () => void;
  onCreate: (payload: CreateSnippetPayload) => Promise<Snippet | null>;
}

/**
 * Render the New Snippet modal with colocated form state and double-submit prevention.
 */
export function CreateSnippetModal({
  open,
  saving,
  collections,
  defaultCollectionId = null,
  onClose,
  onCreate,
}: CreateSnippetModalProps) {
  const [title, setTitle] = useState("");
  const [language, setLanguage] = useState<string>("typescript");
  const [collectionId, setCollectionId] = useState<string>(defaultCollectionId ?? "");
  const [content, setContent] = useState("");
  const [notes, setNotes] = useState("");
  const [tags, setTags] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setCollectionId(defaultCollectionId ?? "");
    }
  }, [open, defaultCollectionId]);

  const handleClose = useCallback(() => {
    if (saving) return;
    setFormError(null);
    onClose();
  }, [saving, onClose]);

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        handleClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, handleClose]);

  if (!open) {
    return null;
  }

  function resetForm() {
    setTitle("");
    setLanguage("typescript");
    setCollectionId("");
    setContent("");
    setNotes("");
    setTags("");
    setFormError(null);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;

    setFormError(null);
    try {
      const created = await onCreate({
        title,
        language,
        content,
        notes,
        tags: parseTagInput(tags),
        ...(collections !== undefined ? { collectionId: collectionId || null } : {}),
      });
      if (created) {
        resetForm();
        onClose();
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save snippet");
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-snippet-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-canvas/80 p-3 sm:p-4 animate-ds-fade-in"
    >
      <div
        className={`max-h-[90dvh] w-full max-w-lg overflow-y-auto p-4 sm:p-6 animate-ds-scale-in ${CARD_SURFACE_CLASS}`}
      >
        <h2
          id="create-snippet-title"
          className="mb-4 text-xl font-normal tracking-[-0.02em] text-ink"
        >
          New Snippet
        </h2>
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
          <input
            type="text"
            aria-label="Title"
            placeholder="Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            disabled={saving}
            className={`w-full px-3 py-2 ${INPUT_SURFACE_CLASS}`}
          />
          <div className="flex flex-col gap-3 sm:flex-row">
            <select
              aria-label="Language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              disabled={saving}
              className={`w-full px-3 py-2 sm:w-auto ${INPUT_SURFACE_CLASS}`}
            >
              {LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
            {collections !== undefined && (
              <select
                aria-label="Collection"
                value={collectionId}
                onChange={(e) => setCollectionId(e.target.value)}
                disabled={saving}
                className={`w-full px-3 py-2 sm:max-w-44 ${INPUT_SURFACE_CLASS}`}
              >
                <option value="">Uncategorized</option>
                {collections.map((col) => (
                  <option key={col.id} value={col.id}>
                    {col.name}
                  </option>
                ))}
              </select>
            )}
            <input
              type="text"
              aria-label="Tags"
              placeholder="Tags (comma-separated: docker, ops)"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              disabled={saving}
              className={`w-full px-3 py-2 sm:flex-1 ${INPUT_SURFACE_CLASS}`}
            />
          </div>
          <textarea
            aria-label="Snippet content"
            placeholder="Paste code or command..."
            rows={7}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            required
            disabled={saving}
            className={`w-full p-3 font-mono ${INPUT_SURFACE_CLASS}`}
          />
          <textarea
            aria-label="Runbook notes"
            placeholder="Runbook notes (optional)"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            disabled={saving}
            className={`w-full p-3 ${INPUT_SURFACE_CLASS}`}
          />
          {formError && (
            <p role="alert" className="text-xs text-rose-400">
              {formError}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={handleClose}
              className={pillButtonClass("outline", "min-h-10 px-4 py-2 text-sm sm:min-h-0")}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className={pillButtonClass("primary", "min-h-10 px-4 py-2 text-sm sm:min-h-0")}
            >
              {saving ? "Saving..." : "Save Snippet"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
