"use client";

import { Shield, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { SecretLeakBanner } from "@/components/SecretLeakBanner";
import {
  CARD_SURFACE_CLASS,
  EYEBROW_MONO_CLASS,
  INPUT_SURFACE_CLASS,
  pillButtonClass,
} from "@/components/ui/primitives";
import type { CreateSnippetPayload, UpdateSnippetPayload } from "@/hooks/useSnippets";
import type { Collection, Snippet } from "@/lib/api";
import {
  applyAllQuickFixes,
  applyQuickFix,
  buildFindingsFingerprint,
  scanSecrets,
  type SecretFinding,
} from "@/lib/secretScanner";
import {
  buildDuplicateTitle,
  LANGUAGES,
  MAX_SNIPPET_TITLE_LENGTH,
  parseTagInput,
} from "@/lib/snippets";
import { countTemplateTokens, parseTemplate } from "@/lib/template";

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

interface QuickInsertChip {
  label: string;
  snippet: string;
  wrapSelection: boolean;
  selectRange: readonly [number, number] | null;
}

const QUICK_INSERT_CHIPS: readonly QuickInsertChip[] = [
  { label: "+ {{var}}", snippet: "{{var}}", wrapSelection: true, selectRange: [2, 5] },
  { label: "+ {{var=default}}", snippet: "{{var=default}}", wrapSelection: false, selectRange: [2, 5] },
  { label: "+ {{env:staging|prod}}", snippet: "{{env:staging|prod}}", wrapSelection: false, selectRange: [2, 5] },
  { label: "+ {{date}}", snippet: "{{date}}", wrapSelection: false, selectRange: null },
  { label: "+ {{uuid}}", snippet: "{{uuid}}", wrapSelection: false, selectRange: null },
];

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
  const [acknowledgedFingerprint, setAcknowledgedFingerprint] = useState<string | null>(null);
  const [saveBlockedFingerprint, setSaveBlockedFingerprint] = useState<string | null>(null);
  const contentTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const secretBannerRef = useRef<HTMLElement | null>(null);
  const ackCheckboxRef = useRef<HTMLInputElement | null>(null);
  const parsedTemplate = useMemo(() => parseTemplate(content), [content]);
  const detectedTokenCount = countTemplateTokens(parsedTemplate);
  const hasForeignGitHubExpr = content.includes("${{");
  // Scan synchronously so paste + immediate Submit cannot bypass the Pre-Save gate.
  const secretFindings = useMemo(() => scanSecrets(content, notes), [content, notes]);
  const findingsFingerprint = useMemo(
    () => buildFindingsFingerprint(secretFindings),
    [secretFindings]
  );
  const isSecretAcknowledged =
    secretFindings.length > 0 && acknowledgedFingerprint === findingsFingerprint;
  const showSubmitBlockedAlert =
    secretFindings.length > 0 &&
    !isSecretAcknowledged &&
    saveBlockedFingerprint === findingsFingerprint;
  const isEditingPublic = mode === "edit" && Boolean(initialSnippet?.isPublic);

  function handleFixSingleSecret(finding: SecretFinding) {
    if (saving) return;
    if (finding.field === "content") {
      setContent((prev) => applyQuickFix(prev, finding));
    } else {
      setNotes((prev) => applyQuickFix(prev, finding));
    }
  }

  function handleFixAllSecrets() {
    if (saving) return;
    const contentFindings = secretFindings.filter((f) => f.field === "content");
    const notesFindings = secretFindings.filter((f) => f.field === "notes");
    if (contentFindings.length > 0) {
      setContent((prev) => applyAllQuickFixes(prev, contentFindings));
    }
    if (notesFindings.length > 0) {
      setNotes((prev) => applyAllQuickFixes(prev, notesFindings));
    }
    setAcknowledgedFingerprint(null);
    setSaveBlockedFingerprint(null);
  }

  function handleAcknowledgedChange(checked: boolean) {
    setAcknowledgedFingerprint(checked ? findingsFingerprint : null);
    if (checked) {
      setSaveBlockedFingerprint(null);
    }
  }

  function insertTemplateChip(chip: QuickInsertChip) {
    if (saving) return;
    const textarea = contentTextareaRef.current;
    const start = textarea?.selectionStart ?? content.length;
    const end = textarea?.selectionEnd ?? content.length;
    const selected = content.slice(start, end).trim();
    const insertion =
      chip.wrapSelection && selected.length > 0 ? `{{var=${selected}}}` : chip.snippet;

    const nextValue = content.slice(0, start) + insertion + content.slice(end);
    setContent(nextValue);

    const selectionStart = chip.selectRange ? start + chip.selectRange[0] : start + insertion.length;
    const selectionEnd = chip.selectRange ? start + chip.selectRange[1] : start + insertion.length;
    requestAnimationFrame(() => {
      const target = contentTextareaRef.current;
      if (!target) return;
      target.focus();
      if (typeof target.setSelectionRange === "function") {
        target.setSelectionRange(selectionStart, selectionEnd);
      }
    });
  }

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
    setAcknowledgedFingerprint(null);
    setSaveBlockedFingerprint(null);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;

    if (mode === "edit" && (!initialSnippet || !onUpdate)) {
      setFormError("Cannot edit snippet: missing target snippet.");
      return;
    }

    if (secretFindings.length > 0 && !isSecretAcknowledged) {
      setSaveBlockedFingerprint(findingsFingerprint);
      secretBannerRef.current?.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
      ackCheckboxRef.current?.focus();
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
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="snippet-form-content" className={`block ${EYEBROW_MONO_CLASS}`}>
                Snippet content
              </label>
              <span className="text-xs text-sky-300/90">Supports {"{{variables}}"}</span>
            </div>
            <div
              role="group"
              aria-label="Quick-insert template variable chips"
              className="flex flex-wrap items-center gap-1.5"
            >
              <span className="mr-0.5 text-xs text-body-muted">Insert:</span>
              {QUICK_INSERT_CHIPS.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  disabled={saving}
                  onClick={() => insertTemplateChip(chip)}
                  className="min-h-10 rounded-full border border-sky-400/35 bg-sky-400/10 px-2.5 py-1 font-mono text-xs text-sky-300 transition-colors hover:border-sky-400/70 hover:bg-sky-400/20 disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-0"
                >
                  {chip.label}
                </button>
              ))}
            </div>
            <textarea
              ref={contentTextareaRef}
              id="snippet-form-content"
              placeholder="Paste code or command..."
              rows={10}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              required
              disabled={saving}
              className={`w-full p-3 font-mono ${INPUT_SURFACE_CLASS}`}
            />
            {parsedTemplate.isParameterized ? (
              <div
                data-testid="template-detected-bar"
                aria-live="polite"
                className="space-y-2 rounded-lg border border-sky-400/30 bg-canvas-rail/90 px-3 py-2.5"
              >
                <div className="flex items-center gap-2 text-xs">
                  <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rounded-full bg-sky-400" />
                  <span className="font-mono uppercase tracking-[0.08em] text-ink">
                    Detected {detectedTokenCount}{" "}
                    {detectedTokenCount === 1 ? "variable" : "variables"}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {parsedTemplate.fields.map((field) => {
                    const label =
                      field.kind === "select"
                        ? `${field.name} (enum: ${field.options.join(" | ")})`
                        : field.defaultValue
                          ? `${field.name} = ${field.defaultValue}`
                          : field.name;
                    const badgeClass = field.sensitive
                      ? "border-violet-400/45 bg-violet-400/10 text-violet-300"
                      : field.kind === "select"
                        ? "border-sky-400/45 bg-sky-400/10 text-sky-300"
                        : "border-hairline bg-canvas-soft text-body";
                    return (
                      <span
                        key={field.name}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-xs ${badgeClass}`}
                      >
                        <span>{label}</span>
                        {field.sensitive && (
                          <>
                            <Shield aria-hidden="true" className="h-2.5 w-2.5" />
                            <span>Secret</span>
                          </>
                        )}
                      </span>
                    );
                  })}
                  {parsedTemplate.hasDate && (
                    <span className="rounded-full border border-emerald-400/40 bg-emerald-400/10 px-2.5 py-0.5 font-mono text-xs text-emerald-300">
                      date (system)
                    </span>
                  )}
                  {parsedTemplate.hasUuid && (
                    <span className="rounded-full border border-emerald-400/40 bg-emerald-400/10 px-2.5 py-0.5 font-mono text-xs text-emerald-300">
                      uuid (system)
                    </span>
                  )}
                  {hasForeignGitHubExpr && (
                    <span className="rounded-full border border-hairline bg-canvas-soft px-2.5 py-0.5 font-mono text-xs text-body-muted">
                      {"${{ ... }} ignored safely"}
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <p
                data-testid="template-detected-bar"
                className="rounded-lg border border-hairline bg-canvas-rail/70 px-3 py-2 text-xs text-body-muted"
              >
                Tip: Use {"{{var}}"}, {"{{var=default}}"}, {"{{env:a|b}}"}, {"{{date}}"}, or{" "}
                {"{{uuid}}"} to turn this snippet into a fillable template.
              </p>
            )}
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
          {secretFindings.length > 0 && (
            <SecretLeakBanner
              findings={secretFindings}
              isEditingPublic={isEditingPublic}
              acknowledged={isSecretAcknowledged}
              showSubmitBlockedAlert={showSubmitBlockedAlert}
              saving={saving}
              bannerRef={secretBannerRef}
              ackCheckboxRef={ackCheckboxRef}
              onFixSingle={handleFixSingleSecret}
              onFixAll={handleFixAllSecrets}
              onAcknowledgedChange={handleAcknowledgedChange}
            />
          )}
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
