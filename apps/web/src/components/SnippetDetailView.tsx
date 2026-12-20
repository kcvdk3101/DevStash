"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CheckIcon, CopyIcon } from "@/components/icons";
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
import type { Snippet } from "@/lib/api";
import { getTechColor } from "@/lib/techColors";

export interface SnippetDetailViewProps {
  snippet: Snippet | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

export function formatSnippetAsMarkdown(snippet: Pick<Snippet, "language" | "content">): string {
  return `\`\`\`${snippet.language}\n${snippet.content}\n\`\`\``;
}

export function SnippetDetailView({
  snippet,
  loading,
  error,
  onRetry,
}: SnippetDetailViewProps) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  async function handleCopyMarkdown(target: Snippet) {
    setCopyError(null);
    if (!navigator.clipboard?.writeText) {
      setCopyError("Clipboard is unavailable in this browser context.");
      return;
    }

    try {
      await navigator.clipboard.writeText(formatSnippetAsMarkdown(target));
      setCopied(true);
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopyError("Failed to copy Markdown to clipboard.");
    }
  }

  if (loading) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-12">
        <div role="status" aria-live="polite" className={`space-y-4 p-6 ${CARD_SURFACE_CLASS}`}>
          <div className="h-7 w-1/2 animate-pulse rounded-lg bg-canvas-soft" />
          <div className="h-4 w-1/3 animate-pulse rounded-lg bg-canvas-soft" />
          <div className="h-40 w-full animate-pulse rounded-lg bg-canvas-soft" />
          <p className={EYEBROW_MONO_CLASS}>Loading snippet...</p>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-12">
        <div role="alert" className={`p-6 ${ERROR_ALERT_CLASS}`}>
          <h1 className="text-base font-normal text-rose-100">Unable to load snippet</h1>
          <p className="mt-1 text-sm text-rose-300">{error}</p>
          <div className="mt-4 flex items-center gap-3">
            <button
              type="button"
              onClick={onRetry}
              className={pillButtonClass("dangerOutline", "min-h-11 md:min-h-0")}
            >
              Retry
            </button>
            <Link
              href="/"
              className={pillButtonClass("outlineSm", "inline-flex min-h-11 items-center md:min-h-0")}
            >
              Back to Home
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (!snippet) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-12">
        <div className={`p-6 text-center ${CARD_SURFACE_CLASS}`}>
          <p className="text-sm text-body">Snippet not found.</p>
          <Link
            href="/"
            className={pillButtonClass(
              "outlineSm",
              "mt-4 inline-flex min-h-11 items-center md:min-h-0"
            )}
          >
            Back to Home
          </Link>
        </div>
      </main>
    );
  }

  const langTech = getTechColor(snippet.language);
  const lineCount = snippet.content.split("\n").length;

  return (
    <main className="mx-auto max-w-3xl px-4 py-12 animate-ds-fade-slide-up">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center font-mono text-xs uppercase tracking-[0.08em] text-body-muted transition-colors hover:text-ink md:min-h-0"
          >
            ← Back to Snippets
          </Link>
          <h1 className="mt-3 text-3xl font-normal tracking-[-0.025em] text-ink">
            {snippet.title}
          </h1>
          <div className="mt-2 flex items-center gap-2 font-mono text-xs uppercase tracking-[0.08em] text-body-muted">
            <span className={`rounded-full border px-2.5 py-0.5 ${langTech.badge}`}>
              {snippet.language}
            </span>
            <span>{snippet.isPublic ? "· Public" : "· Private"}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleCopyMarkdown(snippet)}
          className={pillButtonClass(
            copied ? "copySuccess" : "copy",
            "flex min-h-11 items-center gap-1.5 md:min-h-0"
          )}
        >
          {copied ? (
            <span className="inline-flex animate-ds-pop">
              <CheckIcon />
            </span>
          ) : (
            <CopyIcon />
          )}
          {copied ? "Copied" : "Copy as Markdown"}
        </button>
      </div>

      {copyError && (
        <p role="status" className="mb-4 text-xs text-rose-400">
          {copyError}
        </p>
      )}

      {snippet.tags.length > 0 && (
        <div className="mb-4 flex flex-wrap gap-2">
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
        <section className={`mt-6 p-5 transition-colors hover:border-border-hover ${CARD_SURFACE_CLASS}`}>
          <h2 className={`mb-2 ${EYEBROW_MONO_CLASS}`}>Notes</h2>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-body">{snippet.notes}</p>
        </section>
      )}
    </main>
  );
}
