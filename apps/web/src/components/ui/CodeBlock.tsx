"use client";

import { Check, Copy } from "lucide-react";
import { Highlight } from "prism-react-renderer";
import { useEffect, type ReactNode } from "react";
import { pillButtonClass } from "@/components/ui/primitives";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { DEVSTASH_PRISM_THEME, normalizeSyntaxLanguage } from "@/lib/syntax";
import { getTechColor } from "@/lib/techColors";

export interface CodeBlockProps {
  children: ReactNode;
  className?: string;
}

/**
 * Root container for composable shadcn/ui-inspired code blocks with hairline contrast.
 */
export function CodeBlock({ children, className = "" }: CodeBlockProps) {
  return (
    <div
      className={`relative overflow-hidden rounded-lg border border-hairline bg-canvas-card transition-colors hover:border-border-hover ${className}`}
    >
      {children}
    </div>
  );
}

export interface CodeBlockHeaderProps {
  children: ReactNode;
  className?: string;
}

/**
 * Header chrome bar hosting title metadata and block-level actions.
 */
export function CodeBlockHeader({ children, className = "" }: CodeBlockHeaderProps) {
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 border-b border-hairline bg-canvas-soft px-4 py-2.5 ${className}`}
    >
      {children}
    </div>
  );
}

export interface CodeBlockTitleProps {
  children: ReactNode;
  language?: string;
  className?: string;
}

/**
 * Title or language/file label inside CodeBlockHeader with an optional tech palette dot.
 */
export function CodeBlockTitle({ children, language, className = "" }: CodeBlockTitleProps) {
  const dotClass = language ? getTechColor(language).dot : "";

  return (
    <div
      className={`flex min-w-0 items-center gap-2 font-mono text-xs uppercase tracking-[0.08em] text-body ${className}`}
    >
      {language && <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${dotClass}`} />}
      <span className="truncate">{children}</span>
    </div>
  );
}

export interface CodeBlockActionsProps {
  children: ReactNode;
  floating?: boolean;
  className?: string;
}

/**
 * Action cluster rendered inside CodeBlockHeader or floating over headerless code blocks.
 */
export function CodeBlockActions({
  children,
  floating = false,
  className = "",
}: CodeBlockActionsProps) {
  const positionClasses = floating ? "absolute top-3 right-3 z-10" : "";
  return (
    <div className={`flex shrink-0 items-center gap-2 ${positionClasses} ${className}`}>
      {children}
    </div>
  );
}

export interface CodeBlockCopyButtonProps {
  value: string;
  label?: string;
  copiedLabel?: string;
  ariaLabel?: string;
  copiedAriaLabel?: string;
  idleVariant?: "copy" | "outlineSm";
  onCopyError?: (message: string | null) => void;
  className?: string;
}

/**
 * Built-in clipboard copy trigger styled with Sky -> Emerald feedback and check pop animation.
 */
export function CodeBlockCopyButton({
  value,
  label,
  copiedLabel = "Copied",
  ariaLabel = "Copy code block",
  copiedAriaLabel = "Copied code block",
  idleVariant = "copy",
  onCopyError,
  className = "",
}: CodeBlockCopyButtonProps) {
  const { copied, copyError, copy } = useCopyToClipboard();

  useEffect(() => {
    onCopyError?.(copyError);
  }, [copyError, onCopyError]);
  const visibleLabel = copied ? (label ? copiedLabel : undefined) : label;
  const accessibleLabel = copied ? copiedAriaLabel : ariaLabel;

  const variant = label
    ? copied
      ? "copySuccess"
      : idleVariant
    : copied
      ? "copyIconSuccess"
      : "copyIcon";

  const touchTargetClasses = label
    ? "min-h-10 sm:min-h-0"
    : "min-h-10 min-w-10 justify-center sm:min-h-0 sm:min-w-0";

  return (
    <button
      type="button"
      onClick={() => void copy(value)}
      aria-label={accessibleLabel}
      title={accessibleLabel}
      className={pillButtonClass(
        variant,
        `flex shrink-0 items-center gap-1.5 whitespace-nowrap ${touchTargetClasses} ${className}`
      )}
    >
      {copied ? (
        <Check className="h-3.5 w-3.5 animate-ds-pop" />
      ) : (
        <Copy className="h-3.5 w-3.5" />
      )}
      {visibleLabel && <span>{visibleLabel}</span>}
    </button>
  );
}

export interface CodeBlockLineProps {
  children: ReactNode;
  className?: string;
}

/**
 * Single code line row with subtle hover highlight and fixed line height matching the gutter.
 */
export function CodeBlockLine({ children, className = "" }: CodeBlockLineProps) {
  return (
    <span
      className={`block min-h-6 px-4 leading-6 transition-colors hover:bg-white/[0.04] ${className}`}
    >
      {children}
    </span>
  );
}

export interface CodeBlockContentProps {
  code: string;
  language?: string;
  showLineNumbers?: boolean;
  className?: string;
}

/**
 * Scrollable code viewport rendering pure JSX syntax-highlighted tokens and an unselectable line-number gutter.
 */
export function CodeBlockContent({
  code,
  language,
  showLineNumbers = true,
  className = "",
}: CodeBlockContentProps) {
  const lines = code.split("\n");
  const resolvedLanguage = normalizeSyntaxLanguage(language);

  return (
    <div className={`overflow-x-auto ${className}`}>
      <div className="flex min-w-full">
        {showLineNumbers && (
          <div
            aria-hidden="true"
            className="select-none border-r border-hairline/80 bg-canvas-rail/50 px-3 py-4 text-right font-mono text-xs leading-6 text-body-muted/75"
          >
            {lines.map((_, index) => (
              <div key={`ln-${index + 1}`} className="min-h-6 leading-6">
                {index + 1}
              </div>
            ))}
          </div>
        )}
        <pre className="flex-1 py-4 font-mono text-sm leading-6 text-ink">
          {resolvedLanguage ? (
            <Highlight theme={DEVSTASH_PRISM_THEME} code={code} language={resolvedLanguage}>
              {({ tokens, getTokenProps }) => (
                <code>
                  {tokens.map((lineTokens, lineIndex) => (
                    <CodeBlockLine key={`code-${lineIndex + 1}`}>
                      {lineTokens.map((token, tokenIndex) => {
                        if (token.empty) {
                          return null;
                        }
                        const tokenProps = getTokenProps({ token });
                        return (
                          <span
                            key={`tok-${lineIndex}-${tokenIndex}`}
                            className={tokenProps.className}
                            style={tokenProps.style}
                          >
                            {tokenProps.children}
                          </span>
                        );
                      })}
                    </CodeBlockLine>
                  ))}
                </code>
              )}
            </Highlight>
          ) : (
            <code>
              {lines.map((line, index) => (
                <CodeBlockLine key={`code-${index + 1}`}>{line}</CodeBlockLine>
              ))}
            </code>
          )}
        </pre>
      </div>
    </div>
  );
}

export interface CodeBlockFooterProps {
  children: ReactNode;
  className?: string;
}

/**
 * Optional bottom status or metadata bar for CodeBlock.
 */
export function CodeBlockFooter({ children, className = "" }: CodeBlockFooterProps) {
  return (
    <div
      className={`border-t border-hairline bg-canvas-soft/60 px-4 py-2 font-mono text-[11px] text-body-muted ${className}`}
    >
      {children}
    </div>
  );
}
