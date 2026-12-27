"use client";

import { X } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  CARD_SURFACE_CLASS,
  EYEBROW_MONO_CLASS,
  INPUT_SURFACE_CLASS,
  pillButtonClass,
} from "@/components/ui/primitives";
import type { CreateSnippetPayload, UpdateSnippetPayload } from "@/hooks/useSnippets";
import type { Collection, Snippet } from "@/lib/api";
import {
  buildDuplicateTitle,
  LANGUAGES,
  MAX_SNIPPET_TITLE_LENGTH,
  parseTagInput,
} from "@/lib/snippets";

export type SnippetFormMode = "create" | "edit" | "duplicate";

export interface SnippetFormModalProps {
  open: boolean;
  mode?: SnippetFormMode;
  initialSnippet?: Snippet | null;
  saving: boolean;
  collections?: Collection[];
  defaultCollectionId?: string | null;
  onClose: () => void;
  onCreate?: (payload: CreateSnippetPayload) => Promise<Snippet | null>;
  onUpdate?: (id: string, payload: UpdateSnippetPayload) => Promise<Snippet | null>;
}

interface FormValues {
  title: string;
  language: string;
  collectionId: string;
  content: string;
  notes: string;
  tags: string;
}

const MODAL_COPY: Record<SnippetFormMode, { heading: string; submitLabel: string }> = {
  create: { heading: "New Snippet", submitLabel: "Save Snippet" },
  edit: { heading: "Edit Snippet", submitLabel: "Save Changes" },
  duplicate: { heading: "Duplicate Snippet", submitLabel: "Save Copy" },
};

const MAX_SNIPPET_NOTES_LENGTH = 5000;

function getInitialFormValues(
  mode: SnippetFormMode,
  initialSnippet: Snippet | null | undefined,
  defaultCollectionId: string | null
): FormValues {
  if ((mode === "edit" || mode === "duplicate") && initialSnippet) {
    return {
      title: mode === "duplicate" ? buildDuplicateTitle(initialSnippet.title) : initialSnippet.title,
      language: initialSnippet.language || "typescript",
      collectionId: initialSnippet.collectionId ?? "",
      content: initialSnippet.content,
      notes: initialSnippet.notes,
      tags: initialSnippet.tags.join(", "),
    };
  }

  return {
    title: "",
    language: "typescript",
    collectionId: defaultCollectionId ?? "",
    content: "",
    notes: "",
    tags: "",
  };
}

interface SnippetFormBodyProps {
  mode: SnippetFormMode;
  initialSnippet: Snippet | null;
  saving: boolean;
  collections?: Collection[];
  defaultCollectionId: string | null;
  onClose: () => void;
  onCreate?: (payload: CreateSnippetPayload) => Promise<Snippet | null>;
  onUpdate?: (id: string, payload: UpdateSnippetPayload) => Promise<Snippet | null>;
}

function SnippetFormBody({
  mode,
  initialSnippet,
  saving,
  collections,
  defaultCollectionId,
  onClose,
  onCreate,
  onUpdate,
}: SnippetFormBodyProps) {
  const initialValues = getInitialFormValues(mode, initialSnippet, defaultCollectionId);
  const [title, setTitle] = useState(initialValues.title);
  const [language, setLanguage] = useState<string>(initialValues.language);
  const [collectionId, setCollectionId] = useState<string>(initialValues.collectionId);
  const [content, setContent] = useState(initialValues.content);
  const [notes, setNotes] = useState(initialValues.notes);
  const [tags, setTags] = useState(initialValues.tags);
  const [formError, setFormError] = useState<string | null>(null);

  const handleClose = useCallback(() => {
    if (saving) return;
    setFormError(null);
    onClose();
  }, [saving, onClose]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        handleClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleClose]);

  const extraLanguages: string[] = [];
  const initialLang = mode !== "create" ? initialSnippet?.language?.trim() : undefined;
  if (initialLang && !(LANGUAGES as readonly string[]).includes(initialLang)) {
    extraLanguages.push(initialLang);
  }
  if (
    language &&
    !(LANGUAGES as readonly string[]).includes(language) &&
    !extraLanguages.includes(language)
  ) {
    extraLanguages.push(language);
  }
  const languageOptions: readonly string[] =
    extraLanguages.length > 0 ? [...extraLanguages, ...LANGUAGES] : LANGUAGES;

  const { heading, submitLabel } = MODAL_COPY[mode];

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

    if (mode === "edit" && (!initialSnippet || !onUpdate)) {
      setFormError("Cannot edit snippet: missing target snippet.");
      return;
    }

    setFormError(null);
    const baseFields = {
      title,
      language,
      content,
      notes,
      tags: parseTagInput(tags),
      ...(collections !== undefined ? { collectionId: collectionId || null } : {}),
    };

    try {
      const saved =
        mode === "edit" && initialSnippet && onUpdate
          ? await onUpdate(initialSnippet.id, baseFields)
          : await onCreate?.(
              mode === "duplicate"
                ? { ...baseFields, isPublic: false, isPinned: false }
                : baseFields
            );

      if (saved) {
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
      aria-labelledby="snippet-form-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-canvas/80 p-3 sm:p-4 animate-ds-fade-in"
    >
      <div
        className={`max-h-[90dvh] w-full max-w-2xl overflow-y-auto animate-ds-scale-in ${CARD_SURFACE_CLASS}`}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-hairline bg-canvas-card px-4 py-3.5 sm:px-6 sm:py-4">
          <h2
            id="snippet-form-title"
            className="text-xl font-normal tracking-[-0.02em] text-ink"
          >
            {heading}
          </h2>
          <button
            type="button"
            aria-label="Close modal"
            disabled={saving}
            onClick={handleClose}
            className={pillButtonClass(
              "iconGhost",
              "inline-flex min-h-10 min-w-10 items-center justify-center sm:min-h-0 sm:min-w-0"
            )}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <form onSubmit={(e) => void handleSubmit(e)}>
          <div className="space-y-4 px-4 py-4 sm:px-6">
          <div className="space-y-1.5">
            <label htmlFor="snippet-form-title-input" className={`block ${EYEBROW_MONO_CLASS}`}>
              Title
            </label>
            <input
              id="snippet-form-title-input"
              type="text"
              placeholder="Title"
              maxLength={MAX_SNIPPET_TITLE_LENGTH}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              disabled={saving}
              className={`w-full px-3 py-2 ${INPUT_SURFACE_CLASS}`}
            />
          </div>
          <div
            className={
              collections !== undefined
                ? "grid grid-cols-1 gap-3 sm:grid-cols-2"
                : "grid grid-cols-1 gap-3"
            }
          >
            <div className="space-y-1.5">
              <label htmlFor="snippet-form-language" className={`block ${EYEBROW_MONO_CLASS}`}>
                Language
              </label>
              <select
                id="snippet-form-language"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                disabled={saving}
                className={`w-full px-3 py-2 ${INPUT_SURFACE_CLASS}`}
              >
                {languageOptions.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>
            {collections !== undefined && (
              <div className="space-y-1.5">
                <label htmlFor="snippet-form-collection" className={`block ${EYEBROW_MONO_CLASS}`}>
                  Collection
                </label>
                <select
                  id="snippet-form-collection"
                  value={collectionId}
                  onChange={(e) => setCollectionId(e.target.value)}
                  disabled={saving}
                  className={`w-full px-3 py-2 ${INPUT_SURFACE_CLASS}`}
                >
                  <option value="">Uncategorized</option>
                  {collections.map((col) => (
                    <option key={col.id} value={col.id}>
                      {col.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <div className="space-y-1.5">
            <label htmlFor="snippet-form-tags" className={`block ${EYEBROW_MONO_CLASS}`}>
              Tags
            </label>
            <input
              id="snippet-form-tags"
              type="text"
              placeholder="Tags (comma-separated: docker, ops)"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              disabled={saving}
              className={`w-full px-3 py-2 ${INPUT_SURFACE_CLASS}`}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="snippet-form-content" className={`block ${EYEBROW_MONO_CLASS}`}>
              Snippet content
            </label>
            <textarea
              id="snippet-form-content"
              placeholder="Paste code or command..."
              rows={10}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              required
              disabled={saving}
              className={`w-full p-3 font-mono ${INPUT_SURFACE_CLASS}`}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="snippet-form-notes" className={`block ${EYEBROW_MONO_CLASS}`}>
              Runbook Notes
            </label>
            <textarea
              id="snippet-form-notes"
              placeholder="Runbook notes (optional)"
              rows={3}
              maxLength={MAX_SNIPPET_NOTES_LENGTH}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              disabled={saving}
              className={`w-full p-3 ${INPUT_SURFACE_CLASS}`}
            />
          </div>
          {formError && (
            <p role="alert" className="text-xs text-rose-400">
              {formError}
            </p>
          )}
          </div>
          <div className="sticky bottom-0 z-10 flex flex-wrap justify-end gap-2 border-t border-hairline bg-canvas-card px-4 py-3 sm:px-6 sm:py-4">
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
              {saving ? "Saving..." : submitLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/**
 * Render the generalized snippet form modal supporting Create, Edit, and Duplicate workflows
 * using a keyed inner form body so state resets cleanly without render-time ref mutations.
 */
export function SnippetFormModal({
  open,
  mode = "create",
  initialSnippet = null,
  saving,
  collections,
  defaultCollectionId = null,
  onClose,
  onCreate,
  onUpdate,
}: SnippetFormModalProps) {
  if (!open) {
    return null;
  }

  const formInstanceKey = `${mode}:${initialSnippet?.id ?? "new"}:${initialSnippet?.updatedAt ?? ""}:${mode === "create" ? (defaultCollectionId ?? "") : ""}`;

  return (
    <SnippetFormBody
      key={formInstanceKey}
      mode={mode}
      initialSnippet={initialSnippet}
      saving={saving}
      collections={collections}
      defaultCollectionId={defaultCollectionId}
      onClose={onClose}
      onCreate={onCreate}
      onUpdate={onUpdate}
    />
  );
}
