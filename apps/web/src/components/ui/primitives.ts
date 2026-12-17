/**
 * Supported pill button variants following the DESIGN.md shape and semantic hierarchy.
 */
export type PillButtonVariant =
  | "primary"
  | "outline"
  | "outlineSm"
  | "outlineSmActive"
  | "outlineMuted"
  | "sunsetActive"
  | "dangerOutline"
  | "iconOutline"
  | "iconGhost"
  | "dangerIcon";

export const PILL_BUTTON_VARIANTS: Record<PillButtonVariant, string> = {
  primary:
    "rounded-full border border-primary bg-primary text-on-primary transition-colors hover:bg-ink-hover disabled:cursor-not-allowed disabled:opacity-50",
  outline:
    "rounded-full border border-pill-border bg-transparent text-ink transition-colors hover:bg-canvas-soft disabled:cursor-not-allowed disabled:opacity-50",
  outlineSm:
    "rounded-full border border-pill-border bg-transparent px-3 py-1.5 text-xs text-ink transition-colors hover:bg-canvas-soft disabled:cursor-not-allowed disabled:opacity-50",
  outlineSmActive:
    "rounded-full border border-ink/60 bg-canvas-soft px-3 py-1.5 text-xs text-ink transition-colors hover:bg-canvas-soft disabled:cursor-not-allowed disabled:opacity-50",
  outlineMuted:
    "rounded-full border border-pill-border bg-transparent text-body-muted transition-colors hover:bg-canvas-soft hover:text-ink disabled:cursor-not-allowed disabled:opacity-50",
  sunsetActive:
    "rounded-full border border-accent-sunset/60 bg-accent-sunset/10 px-3 py-1.5 text-xs text-accent-sunset transition-colors hover:bg-accent-sunset/15 disabled:cursor-not-allowed disabled:opacity-50",
  dangerOutline:
    "rounded-full border border-rose-500/40 bg-transparent px-3 py-1.5 text-xs text-rose-200 transition-colors hover:bg-rose-950/50 disabled:cursor-not-allowed disabled:opacity-50",
  iconOutline:
    "rounded-full border border-pill-border bg-transparent p-1.5 text-body-muted transition-colors hover:bg-canvas-soft hover:text-ink disabled:cursor-not-allowed disabled:opacity-50",
  iconGhost:
    "rounded-full border border-transparent bg-transparent p-1.5 text-body-muted transition-colors hover:border-pill-border hover:bg-canvas-soft hover:text-ink disabled:cursor-not-allowed disabled:opacity-50",
  dangerIcon:
    "rounded-full border border-hairline bg-transparent p-1.5 text-body-muted transition-colors hover:border-rose-500/40 hover:text-rose-400 disabled:cursor-not-allowed disabled:opacity-50",
};

/**
 * Compose standardized pill button classes for a given variant and optional extra utilities.
 */
export function pillButtonClass(variant: PillButtonVariant, extraClassName?: string): string {
  const base = PILL_BUTTON_VARIANTS[variant];
  return extraClassName ? `${base} ${extraClassName}` : base;
}

export const CARD_SURFACE_CLASS = "rounded-lg border border-hairline bg-canvas-card";

export const INPUT_SURFACE_CLASS =
  "rounded-lg border border-hairline bg-canvas-soft text-sm text-ink placeholder:text-body-muted outline-none transition-colors focus:border-pill-border disabled:cursor-not-allowed disabled:opacity-50";

export const EYEBROW_MONO_CLASS = "font-mono text-xs uppercase tracking-[0.1em] text-body-muted";

export const ERROR_ALERT_CLASS = "rounded-lg border border-rose-500/40 bg-rose-950/30 text-rose-200";
