/**
 * Supported pill button variants following the DESIGN.md shape and semantic hierarchy.
 */
export type PillButtonVariant =
  | "primary"
  | "outline"
  | "outlineSm"
  | "outlineSmActive"
  | "outlineMuted"
  | "copy"
  | "copySuccess"
  | "copyIcon"
  | "copyIconSuccess"
  | "privatePill"
  | "publicPill"
  | "pinIdle"
  | "sunsetActive"
  | "dangerOutline"
  | "iconOutline"
  | "iconGhost"
  | "dangerIcon";

const INTERACTIVE_MOTION =
  "transition-all duration-150 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100";

export const PILL_BUTTON_VARIANTS: Record<PillButtonVariant, string> = {
  primary: `rounded-full border border-primary bg-primary text-on-primary hover:bg-ink-hover ${INTERACTIVE_MOTION} disabled:border-hairline disabled:bg-canvas-mid disabled:text-body-muted disabled:opacity-100 disabled:hover:bg-canvas-mid`,
  outline: `rounded-full border border-pill-border bg-transparent text-ink hover:border-ink/60 hover:bg-canvas-soft ${INTERACTIVE_MOTION}`,
  outlineSm: `rounded-full border border-pill-border bg-transparent px-3 py-1.5 text-xs text-ink hover:border-ink/60 hover:bg-canvas-soft ${INTERACTIVE_MOTION}`,
  outlineSmActive: `rounded-full border border-ink/60 bg-canvas-soft px-3 py-1.5 text-xs text-ink hover:bg-canvas-mid ${INTERACTIVE_MOTION}`,
  outlineMuted: `rounded-full border border-pill-border bg-transparent text-body-muted hover:border-ink/50 hover:bg-canvas-soft hover:text-ink ${INTERACTIVE_MOTION}`,
  copy: `rounded-full border border-sky-400/45 bg-sky-400/10 px-3 py-1.5 text-xs text-sky-300 hover:border-sky-400/75 hover:bg-sky-400/20 hover:text-sky-200 ${INTERACTIVE_MOTION}`,
  copySuccess: `rounded-full border border-emerald-400/60 bg-emerald-400/15 px-3 py-1.5 text-xs text-emerald-300 hover:bg-emerald-400/25 ${INTERACTIVE_MOTION}`,
  copyIcon: `rounded-full border border-sky-400/45 bg-sky-400/10 p-1.5 text-sky-300 hover:border-sky-400/75 hover:bg-sky-400/20 hover:text-sky-200 ${INTERACTIVE_MOTION}`,
  copyIconSuccess: `rounded-full border border-emerald-400/60 bg-emerald-400/15 p-1.5 text-emerald-300 hover:bg-emerald-400/25 ${INTERACTIVE_MOTION}`,
  privatePill: `rounded-full border border-violet-400/45 bg-violet-400/10 px-3 py-1.5 text-xs text-violet-300 hover:border-violet-400/75 hover:bg-violet-400/20 hover:text-violet-200 ${INTERACTIVE_MOTION}`,
  publicPill: `rounded-full border border-emerald-400/60 bg-emerald-400/15 px-3 py-1.5 text-xs text-emerald-300 hover:border-emerald-400/80 hover:bg-emerald-400/25 ${INTERACTIVE_MOTION}`,
  pinIdle: `rounded-full border border-pill-border bg-transparent px-3 py-1.5 text-xs text-body hover:border-accent-sunset/55 hover:bg-accent-sunset/10 hover:text-accent-sunset ${INTERACTIVE_MOTION}`,
  sunsetActive: `rounded-full border border-accent-sunset/65 bg-accent-sunset/15 px-3 py-1.5 text-xs text-accent-sunset hover:bg-accent-sunset/20 ${INTERACTIVE_MOTION}`,
  dangerOutline: `rounded-full border border-rose-500/45 bg-rose-500/10 px-3 py-1.5 text-xs text-rose-200 hover:border-rose-400/70 hover:bg-rose-950/50 ${INTERACTIVE_MOTION}`,
  iconOutline: `rounded-full border border-pill-border bg-transparent p-1.5 text-body hover:border-ink/60 hover:bg-canvas-soft hover:text-ink ${INTERACTIVE_MOTION}`,
  iconGhost: `rounded-full border border-transparent bg-transparent p-1.5 text-body-muted hover:border-pill-border hover:bg-canvas-soft hover:text-ink ${INTERACTIVE_MOTION}`,
  dangerIcon: `rounded-full border border-hairline bg-transparent p-1.5 text-body-muted hover:border-rose-400/70 hover:bg-rose-500/15 hover:text-rose-300 ${INTERACTIVE_MOTION}`,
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
  "rounded-lg border border-hairline bg-canvas-soft text-sm text-ink placeholder:text-body-muted outline-none transition-colors hover:border-border-hover focus:border-sky-400/70 focus:ring-2 focus:ring-sky-400/15 disabled:cursor-not-allowed disabled:opacity-50";

export const EYEBROW_MONO_CLASS = "font-mono text-xs uppercase tracking-[0.1em] text-body-muted";

export const ERROR_ALERT_CLASS = "rounded-lg border border-rose-500/40 bg-rose-950/30 text-rose-200";
