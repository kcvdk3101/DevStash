"use client";

import { Code2, Menu, Plus } from "lucide-react";
import { pillButtonClass } from "@/components/ui/primitives";

export interface MobileTopBarProps {
  sidebarOpen: boolean;
  onOpenSidebar: () => void;
  onNewSnippet: () => void;
}

/**
 * Compact navigation bar shown on mobile and tablet viewports to toggle the sidebar drawer and create snippets.
 */
export function MobileTopBar({
  sidebarOpen,
  onOpenSidebar,
  onNewSnippet,
}: MobileTopBarProps) {
  return (
    <header className="flex shrink-0 items-center justify-between gap-2 border-b border-hairline bg-canvas-rail px-3 py-2.5 lg:hidden">
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Open navigation menu"
          aria-expanded={sidebarOpen}
          aria-controls="dashboard-sidebar"
          onClick={onOpenSidebar}
          className={pillButtonClass("iconGhost", "flex min-h-10 min-w-10 items-center justify-center")}
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex items-center gap-2">
          <Code2 className="h-4 w-4 text-ink" />
          <span className="text-base font-normal tracking-[-0.02em] text-ink">DevStash</span>
        </div>
      </div>

      <button
        type="button"
        aria-label="Create new snippet"
        onClick={onNewSnippet}
        className={pillButtonClass("primary", "flex min-h-9 items-center gap-1 px-3 py-1.5 text-xs")}
      >
        <Plus className="h-3.5 w-3.5" />
        New
      </button>
    </header>
  );
}
