"use client";

import { AlertTriangle, ShieldAlert } from "lucide-react";
import { useState, type RefObject } from "react";
import { pillButtonClass } from "@/components/ui/primitives";
import type { SecretFinding } from "@/lib/secretScanner";

const DEFAULT_VISIBLE_FINDINGS = 4;

export interface SecretLeakBannerProps {
  findings: readonly SecretFinding[];
  isEditingPublic: boolean;
  acknowledged: boolean;
  showSubmitBlockedAlert: boolean;
  saving: boolean;
  bannerRef?: RefObject<HTMLElement | null>;
  ackCheckboxRef: RefObject<HTMLInputElement | null>;
  onFixSingle: (finding: SecretFinding) => void;
  onFixAll: () => void;
  onAcknowledgedChange: (checked: boolean) => void;
}

/**
 * Render a live Pre-Save warning banner listing masked secret findings with 1-click quick-fix,
 * bulk Fix all, and an explicit false-positive acknowledgement checkbox.
 */
export function SecretLeakBanner({
  findings,
  isEditingPublic,
  acknowledged,
  showSubmitBlockedAlert,
  saving,
  bannerRef,
  ackCheckboxRef,
  onFixSingle,
  onFixAll,
  onAcknowledgedChange,
}: SecretLeakBannerProps) {
  const [expanded, setExpanded] = useState(false);

  if (findings.length === 0) {
    return null;
  }

  const visibleFindings =
    expanded || findings.length <= DEFAULT_VISIBLE_FINDINGS
      ? findings
      : findings.slice(0, DEFAULT_VISIBLE_FINDINGS);
  const hiddenCount = findings.length - visibleFindings.length;

  const containerClass = isEditingPublic
    ? "border-rose-500/50 bg-rose-950/20"
    : "border-amber-400/40 bg-amber-400/5";
  const headingColorClass = isEditingPublic ? "text-rose-200" : "text-amber-200";
  const Icon = isEditingPublic ? ShieldAlert : AlertTriangle;
  const headingText = isEditingPublic
    ? `Danger: This snippet is currently Public — ${findings.length} possible ${
        findings.length === 1 ? "secret" : "secrets"
      } detected`
    : `Secret Leak Guard: ${findings.length} possible hardcoded ${
        findings.length === 1 ? "secret" : "secrets"
      } detected`;

  return (
    <section
      ref={bannerRef}
      role="region"
      aria-label="Secret Leak Guard warning"
      data-testid="secret-leak-banner"
      data-public-danger={isEditingPublic ? "true" : "false"}
      className={`space-y-3 rounded-lg border p-3.5 ${containerClass}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          <div className={`flex items-center gap-2 text-xs font-medium ${headingColorClass}`}>
            <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
            <span aria-live="polite">{headingText}</span>
          </div>
          <p className="text-xs text-body-muted">
            {isEditingPublic
              ? "Anyone with the share link (/s/:shareId) can view this snippet. Convert secrets in content to {{var}} or redact notes before saving."
              : "Replace secrets in content with Spec 015 {{variables}} or redact them in notes before saving. Scans run locally in your browser."}
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={onFixAll}
          className={pillButtonClass(
            "primary",
            "min-h-10 shrink-0 px-3 py-1.5 text-xs font-medium sm:min-h-0"
          )}
        >
          Fix all ({findings.length})
        </button>
      </div>

      <ul className="space-y-2">
        {visibleFindings.map((finding) => {
          const severityClass =
            finding.severity === "high"
              ? "border-rose-500/45 bg-rose-500/10 text-rose-200"
              : "border-amber-400/45 bg-amber-400/10 text-amber-200";
          return (
            <li
              key={finding.id}
              className="flex flex-col gap-2 rounded-lg border border-hairline bg-canvas-rail/90 px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span
                    className={`rounded-full border px-2 py-0 font-mono text-[11px] uppercase ${severityClass}`}
                  >
                    {finding.severity}
                  </span>
                  <span className="font-medium text-ink">{finding.ruleLabel}</span>
                  <span className="font-mono text-body-muted">
                    {finding.field} · L{finding.line}
                  </span>
                </div>
                <div className="break-all font-mono text-xs text-body-muted">
                  Masked: <code className="text-ink">{finding.maskedPreview}</code>
                </div>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => onFixSingle(finding)}
                className={pillButtonClass(
                  "copy",
                  "min-h-10 max-w-full shrink-0 truncate font-mono sm:min-h-0"
                )}
              >
                → {finding.replacement}
              </button>
            </li>
          );
        })}
      </ul>

      {hiddenCount > 0 && (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className={pillButtonClass("outlineSm", "min-h-10 sm:min-h-0")}
        >
          Show {hiddenCount} more {hiddenCount === 1 ? "finding" : "findings"}
        </button>
      )}
      {expanded && findings.length > DEFAULT_VISIBLE_FINDINGS && (
        <button
          type="button"
          onClick={() => setExpanded(false)}
          className={pillButtonClass("outlineSm", "min-h-10 sm:min-h-0")}
        >
          Show fewer findings
        </button>
      )}

      <div className="space-y-1.5">
        <label
          className={`flex cursor-pointer items-start gap-2.5 rounded-lg border bg-canvas-card px-3 py-2 text-xs text-body ${
            showSubmitBlockedAlert ? "border-rose-400/70" : "border-hairline"
          }`}
        >
          <input
            ref={ackCheckboxRef}
            type="checkbox"
            checked={acknowledged}
            disabled={saving}
            onChange={(e) => onAcknowledgedChange(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
          />
          <span>
            I confirm these are not real secrets (false positives) and want to save anyway.
          </span>
        </label>
        {showSubmitBlockedAlert && (
          <p role="alert" className="text-xs text-rose-300">
            Save blocked: fix the flagged secrets above or confirm they are false positives before
            saving.
          </p>
        )}
      </div>
    </section>
  );
}
