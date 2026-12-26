"use client";

import { useCallback, useEffect, useState } from "react";
import type { Snippet } from "@/lib/api";

export type MobileView = "list" | "preview";

export type SnippetModalState =
  | { mode: "create" }
  | { mode: "edit"; snippet: Snippet }
  | { mode: "duplicate"; snippet: Snippet };

/**
 * Manage responsive dashboard chrome state (sidebar drawer, mobile master/detail view, and snippet modal).
 */
export function useDashboardLayout(enabled: boolean = true) {
  const [modalState, setModalState] = useState<SnippetModalState | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mobileView, setMobileView] = useState<MobileView>("list");

  const modalOpen = modalState !== null;

  useEffect(() => {
    if (!enabled) {
      setModalState(null);
      setSidebarOpen(false);
      setMobileView("list");
    }
  }, [enabled]);

  useEffect(() => {
    if (!sidebarOpen || modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSidebarOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sidebarOpen, modalOpen]);

  const openSidebar = useCallback(() => setSidebarOpen(true), []);
  const closeSidebar = useCallback(() => setSidebarOpen(false), []);
  const openNewSnippet = useCallback(() => {
    setSidebarOpen(false);
    setModalState({ mode: "create" });
  }, []);
  const openEditSnippet = useCallback((snippet: Snippet) => {
    setSidebarOpen(false);
    setModalState({ mode: "edit", snippet });
  }, []);
  const openDuplicateSnippet = useCallback((snippet: Snippet) => {
    setSidebarOpen(false);
    setModalState({ mode: "duplicate", snippet });
  }, []);
  const closeModal = useCallback(() => setModalState(null), []);
  const showList = useCallback(() => setMobileView("list"), []);
  const showPreview = useCallback(() => setMobileView("preview"), []);
  const onFilterSelected = useCallback(() => {
    setSidebarOpen(false);
    setMobileView("list");
  }, []);
  const onSnippetCreated = useCallback(() => {
    setMobileView("preview");
    setSidebarOpen(false);
  }, []);

  return {
    modalState,
    modalOpen,
    sidebarOpen,
    mobileView,
    openSidebar,
    closeSidebar,
    openNewSnippet,
    openEditSnippet,
    openDuplicateSnippet,
    closeModal,
    showList,
    showPreview,
    onFilterSelected,
    onSnippetCreated,
  };
}
