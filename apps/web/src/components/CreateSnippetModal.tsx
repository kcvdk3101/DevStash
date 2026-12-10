"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { CreateSnippetPayload } from "@/hooks/useSnippets";
import type { Snippet } from "@/lib/api";
import { LANGUAGES, parseTagInput } from "@/lib/snippets";

export interface CreateSnippetModalProps {
  open: boolean;
  saving: boolean;
  onClose: () => void;
  onCreate: (payload: CreateSnippetPayload) => Promise<Snippet | null>;
}

/**
 * Render the New Snippet modal with colocated form state and double-submit prevention.
 */
export function CreateSnippetModal({ open, saving, onClose, onCreate }: CreateSnippetModalProps) {
  const [title, setTitle] = useState("");
  const [language, setLanguage] = useState<string>("typescript");
  const [content, setContent] = useState("");
  const [notes, setNotes] = useState("");
  const [tags, setTags] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
    >
      <div className="w-full max-w-lg rounded-xl border border-zinc-800 bg-[#0f1117] p-6">
        <h2 id="create-snippet-title" className="mb-4 text-lg font-semibold text-white">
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
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500 disabled:opacity-60"
          />
          <div className="flex gap-3">
            <select
              aria-label="Language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              disabled={saving}
              className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white outline-none disabled:opacity-60"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
            <input
              type="text"
              aria-label="Tags"
              placeholder="Tags (comma-separated: docker, ops)"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              disabled={saving}
              className="flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500 disabled:opacity-60"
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
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 p-3 font-mono text-sm text-white outline-none focus:border-indigo-500 disabled:opacity-60"
          />
          <textarea
            aria-label="Runbook notes"
            placeholder="Runbook notes (optional)"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            disabled={saving}
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 p-3 text-sm text-white outline-none focus:border-indigo-500 disabled:opacity-60"
          />
          {formError && (
            <p role="alert" className="text-xs text-rose-400">
              {formError}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={handleClose}
              className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-300 hover:bg-zinc-800 disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save Snippet"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
