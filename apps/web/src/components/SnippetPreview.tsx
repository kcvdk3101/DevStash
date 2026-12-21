"use client";

import { Check, Copy, Share2, Trash2 } from "lucide-react";
import Link from "next/link";
import { ExternalLinkIcon, PinIcon } from "@/components/icons";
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
import type { Collection, Snippet } from "@/lib/api";
import { getTechColor } from "@/lib/techColors";

export interface SnippetPreviewProps {
  snippet: Snippet | null;
  pinningId: string | null;
  sharingId: string | null;
  deletingId: string | null;
  actionError: string | null;
  onTogglePin: (snippet: Snippet) => void;
  onToggleShare: (snippet: Snippet) => void;
  onDelete: (id: string) => void;
  collections?: Collection[];
  movingCollectionId?: string | null;
  onChangeCollection?: (snippet: Snippet, collectionId: string | null) => void;
}

/**
 * Render the selected snippet detail pane with pending-guarded actions and safe clipboard copy.
 */
export function SnippetPreview({
  snippet,
  pinningId,
  sharingId,
  deletingId,
  actionError,
  onTogglePin,
  onToggleShare,
  onDelete,
  collections = [],
  movingCollectionId = null,
  onChangeCollection,
}: SnippetPreviewProps) {
  const { copied, copyError, copy } = useCopyToClipboard();

  if (!snippet) {
    return (
      <main className="flex-1 overflow-y-auto p-6">
        <div className="flex h-full items-center justify-center text-sm text-body-muted">
          Select a snippet or create a new one to get started.
        </div>
      </main>
    );
  }

  const isPinning = pinningId === snippet.id;
  const isSharing = sharingId === snippet.id;
  const isDeleting = deletingId === snippet.id;
  const isMovingCollection = movingCollectionId === snippet.id;
  const langTech = getTechColor(snippet.language);
  const lineCount = snippet.content.split("\n").length;

  return (
    <main className="flex-1 overflow-y-auto p-6">
      <div className="mx-auto max-w-3xl animate-ds-fade-slide-up">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-normal tracking-[-0.025em] text-ink">{snippet.title}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full border px-2.5 py-0.5 font-mono text-xs uppercase tracking-[0.08em] ${langTech.badge}`}
              >
                {snippet.language}
              </span>
              {onChangeCollection && (
                <select
                  aria-label="Snippet collection"
                  value={snippet.collectionId ?? ""}
                  disabled={isMovingCollection || isDeleting}
                  onChange={(e) => onChangeCollection(snippet, e.target.value || null)}
                  className="rounded-full border border-hairline bg-canvas-soft px-2.5 py-0.5 text-xs text-body outline-none transition-colors hover:border-border-hover focus:border-sky-400/70 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="">Uncategorized</option>
                  {collections.map((col) => (
                    <option key={col.id} value={col.id}>
                      {col.name}
                    </option>
                  ))}
                </select>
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
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={`/snippets/${snippet.id}`}
              aria-label="Open snippet detail"
              title="Open snippet detail"
              className={pillButtonClass("iconOutline")}
            >
              <ExternalLinkIcon className="h-4 w-4" />
            </Link>
            <button
              type="button"
              disabled={isPinning || isDeleting}
              onClick={() => onTogglePin(snippet)}
              className={pillButtonClass(
                snippet.isPinned ? "sunsetActive" : "pinIdle",
                "flex items-center gap-1.5"
              )}
            >
              <PinIcon className="h-3.5 w-3.5" />
              {snippet.isPinned ? "Pinned" : "Pin"}
            </button>
            <button
              type="button"
              onClick={() => void copy(snippet.content)}
              className={pillButtonClass(
                copied ? "copySuccess" : "copy",
                "flex items-center gap-1.5"
              )}
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 animate-ds-pop" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied ? "Copied" : "Copy"}
            </button>
            <button
              type="button"
              disabled={isSharing || isDeleting}
              onClick={() => onToggleShare(snippet)}
              className={pillButtonClass(
                snippet.isPublic ? "publicPill" : "privatePill",
                "flex items-center gap-1.5"
              )}
            >
              {snippet.isPublic ? (
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              ) : (
                <Share2 className="h-3.5 w-3.5" />
              )}
              {snippet.isPublic ? "Public" : "Private"}
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => onDelete(snippet.id)}
              className={pillButtonClass("dangerIcon")}
              title="Delete snippet"
              aria-label="Delete snippet"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        {actionError && (
          <div role="alert" className={`mb-4 px-3 py-2 text-xs ${ERROR_ALERT_CLASS}`}>
            {actionError}
          </div>
        )}

        {copyError && (
          <p role="status" className="mb-4 text-xs text-rose-400">
            {copyError}
          </p>
        )}

        {snippet.isPublic && snippet.shareId && (
          <div className="mb-4 rounded-lg border border-emerald-400/40 bg-emerald-400/10 px-3 py-2 font-mono text-xs text-emerald-200">
            Public link:{" "}
            <Link href={`/s/${snippet.shareId}`} className="text-ink underline">
              /s/{snippet.shareId}
            </Link>
          </div>
        )}

        <CodeBlock>
          <CodeBlockHeader>
            <CodeBlockTitle language={snippet.language}>
              {`${snippet.language} · ${lineCount} ${lineCount === 1 ? "line" : "lines"}`}
            </CodeBlockTitle>
            <CodeBlockActions>
              <CodeBlockCopyButton value={snippet.content} />
            </CodeBlockActions>
          </CodeBlockHeader>
          <CodeBlockContent code={snippet.content} language={snippet.language} />
        </CodeBlock>

        {snippet.notes && (
          <div className={`mt-5 p-5 transition-colors hover:border-border-hover ${CARD_SURFACE_CLASS}`}>
            <h2 className={`mb-2 ${EYEBROW_MONO_CLASS}`}>Runbook Notes</h2>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-body">{snippet.notes}</p>
          </div>
        )}
      </div>
    </main>
  );
}
