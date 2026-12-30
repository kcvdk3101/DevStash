"use client";

import { Eye, EyeOff, RefreshCw, RotateCcw, Shield } from "lucide-react";
import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import {
  CARD_SURFACE_CLASS,
  INPUT_SURFACE_CLASS,
  pillButtonClass,
} from "@/components/ui/primitives";
import type { ParsedTemplate, SystemTokenValues } from "@/lib/template";

export interface TemplateFillBarProps {
  parsed: ParsedTemplate;
  values: Record<string, string>;
  revealedSecrets: Record<string, boolean>;
  systemTokens: SystemTokenValues;
  onValueChange: (name: string, value: string) => void;
  onToggleSecret: (name: string) => void;
  onReset: () => void;
  onRegenerateUuid: () => void;
  idPrefix?: string;
  privacyNote?: string;
  compact?: boolean;
  autoFocusFirst?: boolean;
  onInputKeyDown?: (e: KeyboardEvent<HTMLInputElement | HTMLSelectElement>) => void;
  footerActions?: ReactNode;
  className?: string;
}

/**
 * Compact, accessible template variable bar reused across SnippetPreview, CommandPalette,
 * and PublicShareView. Enforces Secret Leak Guard masking controls and ephemeral state messaging.
 */
export function TemplateFillBar({
  parsed,
  values,
  revealedSecrets,
  systemTokens,
  onValueChange,
  onToggleSecret,
  onReset,
  onRegenerateUuid,
  idPrefix = "tpl",
  privacyNote = "Values stay in ephemeral state — never saved to storage, URL, or DB.",
  compact = false,
  autoFocusFirst = false,
  onInputKeyDown,
  footerActions,
  className = "",
}: TemplateFillBarProps) {
  const firstInputRef = useRef<HTMLInputElement | HTMLSelectElement | null>(null);

  useEffect(() => {
    if (autoFocusFirst) {
      firstInputRef.current?.focus();
    }
  }, [autoFocusFirst]);

  if (!parsed.isParameterized) {
    return null;
  }

  const fieldCount = parsed.fields.length;

  return (
    <section
      aria-label="Template variables"
      className={`${CARD_SURFACE_CLASS} ${compact ? "space-y-3 p-3" : "mb-4 space-y-3 p-4"} ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs uppercase tracking-[0.08em] text-ink">
            Template Variables
          </span>
          {fieldCount > 0 && (
            <span className="rounded-full border border-sky-400/35 bg-sky-400/10 px-2 py-0.5 font-mono text-xs text-sky-300">
              {fieldCount} {fieldCount === 1 ? "field" : "fields"}
            </span>
          )}
          {parsed.hasDate && (
            <span className="rounded-full border border-emerald-400/35 bg-emerald-400/10 px-2 py-0.5 font-mono text-xs text-emerald-300">
              date: {systemTokens.date ?? "{{date}}"}
            </span>
          )}
          {parsed.hasUuid && (
            <span className="rounded-full border border-emerald-400/35 bg-emerald-400/10 px-2 py-0.5 font-mono text-xs text-emerald-300">
              uuid: {systemTokens.uuid ? `${systemTokens.uuid.slice(0, 8)}…` : "{{uuid}}"}
            </span>
          )}
        </div>

        {(parsed.hasUuid || fieldCount > 0) && (
          <div className="flex flex-wrap items-center gap-2">
            {parsed.hasUuid && (
              <button
                type="button"
                onClick={onRegenerateUuid}
                className={pillButtonClass(
                  "outlineSm",
                  "inline-flex min-h-10 items-center gap-1.5 sm:min-h-0"
                )}
              >
                <RefreshCw aria-hidden="true" className="h-3 w-3" />
                Regenerate UUID
              </button>
            )}
            {fieldCount > 0 && (
              <button
                type="button"
                onClick={onReset}
                className={pillButtonClass(
                  "outlineSm",
                  "inline-flex min-h-10 items-center gap-1.5 sm:min-h-0"
                )}
              >
                <RotateCcw aria-hidden="true" className="h-3 w-3" />
                Reset
              </button>
            )}
          </div>
        )}
      </div>

      {fieldCount > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {parsed.fields.map((field, index) => {
            const inputId = `${idPrefix}-${field.name}`;
            const currentValue = Object.hasOwn(values, field.name) ? values[field.name] : "";
            const isRevealed =
              Object.hasOwn(revealedSecrets, field.name) && Boolean(revealedSecrets[field.name]);
            const isEmpty = currentValue.length === 0;

            return (
              <div key={field.name} className="min-w-0 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={inputId}
                    className="flex min-w-0 items-center gap-1.5 font-mono text-xs text-ink"
                  >
                    <span className="truncate">{field.name}</span>
                    {field.sensitive && (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-violet-400/40 bg-violet-400/10 px-1.5 py-0.5 text-xs text-violet-300">
                        <Shield aria-hidden="true" className="h-2.5 w-2.5" />
                        Secret
                      </span>
                    )}
                  </label>
                  {isEmpty ? (
                    <span className="shrink-0 font-mono text-xs text-amber-300">
                      Unfilled
                    </span>
                  ) : field.kind === "select" ? (
                    <span className="shrink-0 font-mono text-xs text-body-muted">enum</span>
                  ) : field.defaultValue ? (
                    <span className="max-w-[45%] truncate font-mono text-xs text-body-muted">
                      default: {field.defaultValue}
                    </span>
                  ) : null}
                </div>

                {field.kind === "select" ? (
                  <select
                    ref={(el) => {
                      if (index === 0) firstInputRef.current = el;
                    }}
                    id={inputId}
                    value={currentValue}
                    onChange={(e) => onValueChange(field.name, e.target.value)}
                    onKeyDown={onInputKeyDown}
                    className={`${INPUT_SURFACE_CLASS} min-h-10 w-full px-3 py-1.5 font-mono text-xs sm:min-h-9`}
                  >
                    {field.options.map((opt) => (
                      <option key={opt} value={opt} className="bg-canvas-card text-ink">
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : field.sensitive ? (
                  <div className="relative flex items-center">
                    <input
                      ref={(el) => {
                        if (index === 0) firstInputRef.current = el;
                      }}
                      id={inputId}
                      type={isRevealed ? "text" : "password"}
                      autoComplete="new-password"
                      data-1p-ignore="true"
                      data-lpignore="true"
                      spellCheck={false}
                      value={currentValue}
                      placeholder="Sensitive value (masked in preview)"
                      onChange={(e) => onValueChange(field.name, e.target.value)}
                      onKeyDown={onInputKeyDown}
                      className={`${INPUT_SURFACE_CLASS} min-h-10 w-full py-1.5 pl-3 pr-12 font-mono text-xs sm:min-h-9 sm:pr-10`}
                    />
                    <button
                      type="button"
                      aria-label={isRevealed ? `Hide ${field.name}` : `Show ${field.name}`}
                      aria-pressed={isRevealed}
                      onClick={() => onToggleSecret(field.name)}
                      className="absolute right-0.5 inline-flex min-h-10 min-w-10 items-center justify-center rounded-full border border-hairline bg-canvas-card text-body-muted transition-colors hover:border-border-hover hover:text-ink sm:right-1 sm:min-h-7 sm:min-w-7"
                    >
                      {isRevealed ? (
                        <EyeOff aria-hidden="true" className="h-3.5 w-3.5" />
                      ) : (
                        <Eye aria-hidden="true" className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                ) : (
                  <input
                    ref={(el) => {
                      if (index === 0) firstInputRef.current = el;
                    }}
                    id={inputId}
                    type="text"
                    autoComplete="off"
                    data-1p-ignore="true"
                    data-lpignore="true"
                    spellCheck={false}
                    value={currentValue}
                    placeholder={`{{${field.name}}}`}
                    onChange={(e) => onValueChange(field.name, e.target.value)}
                    onKeyDown={onInputKeyDown}
                    className={`${INPUT_SURFACE_CLASS} min-h-10 w-full px-3 py-1.5 font-mono text-xs sm:min-h-9`}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-2.5">
        <p className="flex items-center gap-1.5 text-xs text-body-muted">
          <span aria-hidden="true" className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-violet-400" />
          <span>{privacyNote}</span>
        </p>
        {footerActions && (
          <div className="flex flex-wrap items-center gap-2">{footerActions}</div>
        )}
      </div>
    </section>
  );
}
