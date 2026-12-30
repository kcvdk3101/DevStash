"use client";

import { Check, Code2, Copy } from "lucide-react";
import Link from "next/link";
import { useCallback, useState } from "react";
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
import type { Snippet } from "@/lib/api";
import { getTechColor } from "@/lib/techColors";

export interface PublicShareViewProps {
  snippet: Snippet | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

/**
 * Render Loading, Error+Retry, and read-only shared snippet views for public share links.
 */
export function PublicShareView({ snippet, loading, error, onRetry }: PublicShareViewProps) {
  const { copied, copyError, copy } = useCopyToClipboard();
  const [codeCopyError, setCodeCopyError] = useState<string | null>(null);
  const template = useSnippetTemplate(snippet?.content ?? "", snippet?.id ?? "");

  const handleCodeCopyError = useCallback((message: string | null) => {
    setCodeCopyError(message);
  }, []);

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-canvas p-6">
        <div role="status" aria-live="polite" className={EYEBROW_MONO_CLASS}>
          Loading shared snippet...
        </div>
      </main>
    );
  }

  if (error || !snippet) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-canvas p-6">
        <div role="alert" className={`w-full max-w-md p-6 ${ERROR_ALERT_CLASS}`}>
          <p className="text-sm text-rose-300">{error ?? "Snippet not found"}</p>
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

  const langTech = getTechColor(snippet.language);
  const displayedCode = template.isParameterized ? template.previewContent : snippet.content;
  const lineCount = displayedCode.split("\n").length;
  const displayedCopyError = copyError || codeCopyError;

  return (
    <main className="mx-auto max-w-3xl px-4 py-6 sm:py-12 animate-ds-fade-slide-up">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="break-words text-2xl font-normal tracking-[-0.025em] text-ink sm:text-3xl">
            {snippet.title}
          </h1>
          <p className="mt-2 font-mono text-xs uppercase tracking-[0.08em] text-body-muted">
            Shared by {snippet.authorName || "Developer"} ·{" "}
            <span className={`inline-block rounded-full border px-2.5 py-0.5 ${langTech.badge}`}>
              {snippet.language}
            </span>
          </p>
        </div>
        {!template.isParameterized && (
          <button
            type="button"
            onClick={() => void copy(snippet.content)}
            className={pillButtonClass(
              copied ? "copySuccess" : "copy",
              "flex min-h-11 items-center gap-1.5 md:min-h-0"
            )}
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 animate-ds-pop" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copied ? "Copied" : "Copy Code"}
          </button>
        )}
      </div>
      {displayedCopyError && (
        <p role="status" className="mb-4 text-xs text-rose-400">
          {displayedCopyError}
        </p>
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
          idPrefix="public"
          privacyNote="Filled locally in your browser — never sent to DevStash servers."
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
        <div
          className={`mt-6 p-5 text-sm leading-relaxed text-body transition-colors hover:border-border-hover ${CARD_SURFACE_CLASS}`}
        >
          {snippet.notes}
        </div>
      )}
      <footer className={`mt-10 flex items-center justify-center gap-1.5 ${EYEBROW_MONO_CLASS}`}>
        <Code2 className="h-3.5 w-3.5 text-ink" /> Powered by DevStash
      </footer>
    </main>
  );
}
