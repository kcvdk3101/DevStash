"use client";

import { ArrowLeft, Check, Code2, Copy, CopyPlus, Folder, Pencil, Share2, Trash2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { PinIcon } from "@/components/icons";
import { PreShareGuardDialog } from "@/components/PreShareGuardDialog";
import { TemplateFillBar } from "@/components/TemplateFillBar";
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockTitle,
} from "@/components/ui/CodeBlock";
import {
  CARD_SURFACE_CLASS,
  ERROR_ALERT_CLASS,
  EYEBROW_MONO_CLASS,
  pillButtonClass,
} from "@/components/ui/primitives";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { useSnippetTemplate } from "@/hooks/useSnippetTemplate";
import type { Collection, Snippet } from "@/lib/api";
import { scanSecrets, type SecretFinding } from "@/lib/secretScanner";
import { getTechColor } from "@/lib/techColors";

export interface SnippetPreviewProps {
  snippet: Snippet | null;
  pinningId: string | null;
  sharingId: string | null;
  deletingId: string | null;
  updatingId?: string | null;
  duplicating?: boolean;
  actionError: string | null;
  onEdit?: (snippet: Snippet) => void;
  onDuplicate?: (snippet: Snippet) => void;
  onTogglePin: (snippet: Snippet) => void;
  onToggleShare: (snippet: Snippet) => void;
  onDelete: (id: string) => void;
  collections?: Collection[];
  movingCollectionId?: string | null;
  onChangeCollection?: (snippet: Snippet, collectionId: string | null) => void;
  className?: string;
  onBack?: () => void;
}

/**
 * Render the selected snippet detail pane with pending-guarded actions and safe clipboard copy.
 */
export function SnippetPreview({
  snippet,
  pinningId,
  sharingId,
  deletingId,
  updatingId = null,
  duplicating = false,
  actionError,
  onEdit,
  onDuplicate,
  onTogglePin,
  onToggleShare,
  onDelete,
  collections = [],
  movingCollectionId = null,
  onChangeCollection,
  className = "",
  onBack,
}: SnippetPreviewProps) {
  const [copyError, setCopyError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [preShareGuard, setPreShareGuard] = useState<{
    snippetId: string;
    findings: readonly SecretFinding[];
  } | null>(null);
  const isDeleting = Boolean(snippet && deletingId === snippet.id);
  const template = useSnippetTemplate(snippet?.content ?? "", snippet?.id ?? "");
  const activePreShareGuard =
    snippet && preShareGuard && preShareGuard.snippetId === snippet.id ? preShareGuard : null;
  const activeSnippetId = snippet?.id;

  useEffect(() => {
    setPreShareGuard(null);
  }, [activeSnippetId]);

  const handleClosePreShareGuard = useCallback(() => {
    setPreShareGuard(null);
  }, []);

  function handleShareButtonClick() {
    if (!snippet) return;
    setConfirmingDelete(false);
    if (snippet.isPublic) {
      onToggleShare(snippet);
      return;
    }
    const findings = scanSecrets(snippet.content, snippet.notes);
    if (findings.length === 0) {
      onToggleShare(snippet);
      return;
    }
    setPreShareGuard({ snippetId: snippet.id, findings });
  }

  useEffect(() => {
    if (!confirmingDelete || isDeleting) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setConfirmingDelete(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [confirmingDelete, isDeleting]);
  const {
    copied: copiedShareLink,
    copyError: shareCopyError,
    copy: copyShareLink,
    reset: resetShareCopy,
  } = useCopyToClipboard("Failed to copy share link.");

  const handleCodeCopyError = useCallback(
    (message: string | null) => {
      setCopyError(message);
      if (message) {
        resetShareCopy();
      }
    },
    [resetShareCopy]
  );

  const backButton = onBack ? (
    <button
      type="button"
      onClick={onBack}
      className="mb-3 inline-flex min-h-10 items-center gap-1.5 rounded-full border border-hairline bg-canvas-soft px-3 py-1.5 font-mono text-xs uppercase tracking-[0.08em] text-body transition-colors hover:border-border-hover hover:text-ink md:hidden"
    >
      <ArrowLeft className="h-3.5 w-3.5" />
      Back to list
    </button>
  ) : null;

  if (!snippet) {
    return (
      <main className={`min-w-0 flex-1 overflow-y-auto p-4 sm:p-6 ${className}`}>
        {backButton}
        <div className="flex h-full items-center justify-center">
          <div className={`max-w-sm p-6 text-center ${CARD_SURFACE_CLASS}`}>
            <Code2 aria-hidden="true" className="mx-auto mb-3 h-5 w-5 text-body-muted" />
            <p className="text-sm text-body">
              Select a snippet or create a new one to get started.
            </p>
            <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.08em] text-body-muted">
              Press ⌘K / Ctrl+K to search
            </p>
          </div>
        </div>
      </main>
    );
  }

  const isPinning = pinningId === snippet.id;
  const isSharing = sharingId === snippet.id;
  const isUpdating = updatingId === snippet.id;
  const isMovingCollection = movingCollectionId === snippet.id;
  const isSnippetBusy = isDeleting || isUpdating;
  const displayedCode = template.isParameterized ? template.previewContent : snippet.content;
  const lineCount = displayedCode.split("\n").length;
  const hasMetadata = Boolean(onChangeCollection) || snippet.tags.length > 0;
  const displayedCopyError = copyError || shareCopyError;
  const encodedShareId = snippet.shareId ? encodeURIComponent(snippet.shareId) : null;

  return (
    <main className={`min-w-0 flex-1 overflow-y-auto p-4 sm:p-6 ${className}`}>
      {backButton}
      <div className="@container mx-auto max-w-4xl animate-ds-fade-slide-up">
        <div className="mb-4 flex flex-col gap-3 @[42rem]:flex-row @[42rem]:items-start @[42rem]:justify-between @[42rem]:gap-4">
          <div className="min-w-0 flex-1">
            <h1 className="break-words text-xl font-normal tracking-[-0.025em] text-ink sm:text-2xl">
              {snippet.title}
            </h1>
            {hasMetadata && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {onChangeCollection && (
                  <div className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-hairline bg-canvas-soft px-2.5 py-0.5 transition-colors hover:border-border-hover focus-within:border-sky-400/70 sm:min-h-0">
                    <Folder aria-hidden="true" className="h-3 w-3 shrink-0 text-body-muted" />
                    <select
                      aria-label="Snippet collection"
                      value={snippet.collectionId ?? ""}
                      disabled={isMovingCollection || isSnippetBusy}
                      onChange={(e) => onChangeCollection(snippet, e.target.value || null)}
                      className="bg-canvas-soft text-xs text-body outline-none disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <option value="" className="bg-canvas-card text-ink">
                        Uncategorized
                      </option>
                      {collections.map((col) => (
                        <option key={col.id} value={col.id} className="bg-canvas-card text-ink">
                          {col.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                {snippet.tags.map((tag) => (
                  <span
                    key={tag}
                    className={`rounded-full border px-2.5 py-0.5 font-mono text-xs ${getTechColor(tag).badge}`}
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {onEdit && (
              <button
                type="button"
                disabled={isSnippetBusy || duplicating}
                onClick={() => {
                  setConfirmingDelete(false);
                  onEdit(snippet);
                }}
                className={pillButtonClass("outlineSm", "flex min-h-10 items-center gap-1.5 sm:min-h-0")}
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </button>
            )}
            {onDuplicate && (
              <button
                type="button"
                disabled={isSnippetBusy || duplicating}
                onClick={() => {
                  setConfirmingDelete(false);
                  onDuplicate(snippet);
                }}
                className={pillButtonClass("outlineSm", "flex min-h-10 items-center gap-1.5 sm:min-h-0")}
              >
                <CopyPlus className="h-3.5 w-3.5" />
                Duplicate
              </button>
            )}
            <button
              type="button"
              disabled={isPinning || isSnippetBusy}
              onClick={() => onTogglePin(snippet)}
              className={pillButtonClass(
                snippet.isPinned ? "sunsetActive" : "pinIdle",
                "flex min-h-10 items-center gap-1.5 sm:min-h-0"
              )}
            >
              <PinIcon className="h-3.5 w-3.5" />
              {snippet.isPinned ? "Pinned" : "Pin"}
            </button>
            <button
              type="button"
              disabled={isSharing || isSnippetBusy}
              onClick={handleShareButtonClick}
              className={pillButtonClass(
                snippet.isPublic ? "publicPill" : "privatePill",
                "flex min-h-10 items-center gap-1.5 sm:min-h-0"
              )}
            >
              {snippet.isPublic ? (
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              ) : (
                <Share2 className="h-3.5 w-3.5" />
              )}
              {snippet.isPublic ? "Public" : "Private"}
            </button>
            {confirmingDelete ? (
              <div
                role="group"
                aria-label="Confirm delete snippet"
                className="flex items-center gap-1.5"
              >
                <button
                  type="button"
                  disabled={isSnippetBusy}
                  onClick={() => {
                    setConfirmingDelete(false);
                    onDelete(snippet.id);
                  }}
                  className={pillButtonClass("dangerOutline", "min-h-10 sm:min-h-0")}
                >
                  Confirm delete
                </button>
                <button
                  type="button"
                  disabled={isSnippetBusy}
                  onClick={() => setConfirmingDelete(false)}
                  className={pillButtonClass("outlineSm", "min-h-10 sm:min-h-0")}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={isSnippetBusy}
                onClick={() => setConfirmingDelete(true)}
                className={pillButtonClass(
                  "dangerIcon",
                  "inline-flex min-h-10 min-w-10 items-center justify-center sm:min-h-0 sm:min-w-0"
                )}
                title="Delete snippet"
                aria-label="Delete snippet"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {actionError && (
          <div role="alert" className={`mb-4 px-3 py-2 text-xs ${ERROR_ALERT_CLASS}`}>
            {actionError}
          </div>
        )}

        {displayedCopyError && (
          <p role="status" className="mb-4 text-xs text-rose-400">
            {displayedCopyError}
          </p>
        )}

        {snippet.isPublic && snippet.shareId && encodedShareId && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 break-all rounded-lg border border-emerald-400/40 bg-emerald-400/10 px-3 py-2 font-mono text-xs text-emerald-200">
            <span>
              Public link:{" "}
              <Link href={`/s/${encodedShareId}`} className="text-ink underline">
                /s/{snippet.shareId}
              </Link>
            </span>
            <button
              type="button"
              onClick={() => {
                setCopyError(null);
                void copyShareLink(`${window.location.origin}/s/${encodedShareId}`);
              }}
              className={pillButtonClass(
                copiedShareLink ? "copySuccess" : "copy",
                "flex min-h-10 shrink-0 items-center gap-1.5 sm:min-h-0"
              )}
            >
              {copiedShareLink ? (
                <Check className="h-3 w-3 animate-ds-pop" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
              {copiedShareLink ? "Copied link" : "Copy link"}
            </button>
          </div>
        )}

        {template.isParameterized && (
          <TemplateFillBar
            parsed={template.parsed}
            values={template.values}
            revealedSecrets={template.revealedSecrets}
            systemTokens={template.systemTokens}
            onValueChange={template.setValue}
            onToggleSecret={template.toggleSecret}
            onReset={template.reset}
            onRegenerateUuid={template.regenerateUuid}
            idPrefix="preview"
          />
        )}

        <CodeBlock>
          <CodeBlockHeader>
            <CodeBlockTitle language={snippet.language}>
              {template.isParameterized
                ? `${snippet.language} · ${lineCount} ${lineCount === 1 ? "line" : "lines"} · live preview`
                : `${snippet.language} · ${lineCount} ${lineCount === 1 ? "line" : "lines"}`}
            </CodeBlockTitle>
            <CodeBlockActions>
              {template.isParameterized ? (
                <>
                  <CodeBlockCopyButton
                    value={snippet.content}
                    label="Copy Raw"
                    copiedLabel="Copied Raw"
                    ariaLabel="Copy raw snippet"
                    copiedAriaLabel="Copied raw snippet"
                    idleVariant="outlineSm"
                    onCopyError={handleCodeCopyError}
                  />
                  <CodeBlockCopyButton
                    value={template.filledContent}
                    label="Copy Filled"
                    copiedLabel="Copied Filled"
                    ariaLabel="Copy filled snippet"
                    copiedAriaLabel="Copied filled snippet"
                    onCopyError={handleCodeCopyError}
                  />
                </>
              ) : (
                <CodeBlockCopyButton value={snippet.content} onCopyError={handleCodeCopyError} />
              )}
            </CodeBlockActions>
          </CodeBlockHeader>
          <CodeBlockContent code={displayedCode} language={snippet.language} />
        </CodeBlock>

        {snippet.notes && (
          <div className={`mt-5 p-5 transition-colors hover:border-border-hover ${CARD_SURFACE_CLASS}`}>
            <h2 className={`mb-2 ${EYEBROW_MONO_CLASS}`}>Runbook Notes</h2>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-body">{snippet.notes}</p>
          </div>
        )}
      </div>
      {activePreShareGuard && (
        <PreShareGuardDialog
          key={activePreShareGuard.snippetId}
          findings={activePreShareGuard.findings}
          sharing={isSharing}
          canEdit={Boolean(onEdit)}
          onCancel={handleClosePreShareGuard}
          onEditAndConvert={() => {
            setPreShareGuard(null);
            onEdit?.(snippet);
          }}
          onPublishAnyway={() => {
            setPreShareGuard(null);
            onToggleShare(snippet);
          }}
        />
      )}
    </main>
  );
}
