"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const COPIED_RESET_MS = 1500;

/**
 * Copy text to the system clipboard with availability/error guards and unmount timer cleanup.
 */
export function useCopyToClipboard(fallbackError = "Failed to copy snippet to clipboard.") {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const copy = useCallback(
    async (text: string): Promise<boolean> => {
      setCopyError(null);
      if (!navigator.clipboard?.writeText) {
        setCopyError("Clipboard is unavailable in this browser context.");
        return false;
      }

      try {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        if (timerRef.current) {
          clearTimeout(timerRef.current);
        }
        timerRef.current = setTimeout(() => setCopied(false), COPIED_RESET_MS);
        return true;
      } catch {
        setCopyError(fallbackError);
        return false;
      }
    },
    [fallbackError]
  );

  const reset = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setCopied(false);
    setCopyError(null);
  }, []);

  return { copied, copyError, copy, reset };
}
