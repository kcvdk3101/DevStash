"use client";

import { ShieldAlert, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { CARD_SURFACE_CLASS, pillButtonClass } from "@/components/ui/primitives";
import type { SecretFinding } from "@/lib/secretScanner";

export interface PreShareGuardDialogProps {
  findings: readonly SecretFinding[];
  sharing: boolean;
  canEdit: boolean;
  onCancel: () => void;
  onEditAndConvert: () => void;
  onPublishAnyway: () => void;
}

/**
 * Modal dialog that intercepts Private -> Public sharing when hardcoded secrets are detected,
 * exposing only masked previews with safe edit redirection and gated confirmation bypass.
 */
export function PreShareGuardDialog({
  findings,
  sharing,
  canEdit,
  onCancel,
  onEditAndConvert,
  onPublishAnyway,
}: PreShareGuardDialogProps) {
  const [confirmed, setConfirmed] = useState(false);
  const initialFocusRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    initialFocusRef.current?.focus();
  }, []);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !sharing) {
        onCancel();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [sharing, onCancel]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="preshare-guard-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !sharing) {
          onCancel();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-canvas/80 p-3 sm:p-4 animate-ds-fade-in"
    >
      <div
        className={`max-h-[90dvh] w-full max-w-lg overflow-y-auto border-rose-500/50 animate-ds-scale-in ${CARD_SURFACE_CLASS}`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-hairline px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 text-rose-200">
              <ShieldAlert aria-hidden="true" className="h-4 w-4 shrink-0" />
              <h2
                id="preshare-guard-title"
                className="text-base font-medium tracking-[-0.01em] text-ink"
              >
                Possible secrets detected before sharing
              </h2>
            </div>
            <p className="text-xs text-body-muted">
              Publishing creates an anonymous link at{" "}
              <code className="font-mono text-body">/s/:shareId</code>. Review the masked matches
              below before making this snippet public.
            </p>
          </div>
          <button
            type="button"
            aria-label="Cancel sharing"
            disabled={sharing}
            onClick={onCancel}
            className={pillButtonClass(
              "iconGhost",
              "inline-flex min-h-10 min-w-10 shrink-0 items-center justify-center sm:min-h-0 sm:min-w-0"
            )}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 px-4 py-4 sm:px-5">
          <ul className="space-y-2">
            {findings.map((finding) => (
              <li
                key={finding.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-hairline bg-canvas-rail px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-medium text-ink">{finding.ruleLabel}</span>{" "}
                  <span className="font-mono text-body-muted">
                    ({finding.field} · L{finding.line})
                  </span>
                </div>
                <code className="break-all font-mono text-rose-300">{finding.maskedPreview}</code>
              </li>
            ))}
          </ul>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-hairline bg-canvas-soft p-3 text-xs text-body">
            <input
              type="checkbox"
              checked={confirmed}
              disabled={sharing}
              onChange={(e) => setConfirmed(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-rose-400 disabled:cursor-not-allowed disabled:opacity-50"
            />
            <span>
              I confirm these are not real secrets (false positives) and want to make this snippet{" "}
              <strong className="text-ink">Public</strong>.
            </span>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-hairline bg-canvas-card px-4 py-3 sm:px-5 sm:py-3.5">
          <button
            ref={canEdit ? undefined : initialFocusRef}
            type="button"
            disabled={sharing}
            onClick={onCancel}
            className={pillButtonClass("outlineSm", "min-h-10 sm:min-h-0")}
          >
            Cancel
          </button>
          {canEdit && (
            <button
              ref={initialFocusRef}
              type="button"
              disabled={sharing}
              onClick={onEditAndConvert}
              className={pillButtonClass(
                "primary",
                "min-h-10 px-3.5 py-1.5 text-xs font-medium sm:min-h-0"
              )}
            >
              {"Edit & Convert to {{var}}"}
            </button>
          )}
          <button
            type="button"
            disabled={!confirmed || sharing}
            onClick={onPublishAnyway}
            className={pillButtonClass(
              "dangerOutline",
              "min-h-10 font-medium sm:min-h-0 disabled:border-hairline disabled:bg-canvas-soft disabled:text-body-muted disabled:opacity-70 disabled:hover:border-hairline disabled:hover:bg-canvas-soft"
            )}
          >
            Publish Anyway
          </button>
        </div>
      </div>
    </div>
  );
}
