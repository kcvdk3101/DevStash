"use client";

import { useCallback, useEffect, useState } from "react";

export type MobileView = "list" | "preview";

/**
 * Manage responsive dashboard chrome state (sidebar drawer, mobile master/detail view, and create modal).
 */
export function useDashboardLayout(enabled: boolean = true) {
  const [modalOpen, setModalOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mobileView, setMobileView] = useState<MobileView>("list");

  useEffect(() => {
    if (!enabled) {
      setModalOpen(false);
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
    setModalOpen(true);
  }, []);
  const closeModal = useCallback(() => setModalOpen(false), []);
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
    modalOpen,
    sidebarOpen,
    mobileView,
    openSidebar,
    closeSidebar,
    openNewSnippet,
    closeModal,
    showList,
    showPreview,
    onFilterSelected,
    onSnippetCreated,
  };
}
