"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  createDefaultTemplateValues,
  createNullRecord,
  generateClientUuid,
  getLocalIsoDate,
  interpolateTemplate,
  parseTemplate,
  setNullRecordKey,
  type ParsedTemplate,
  type SystemTokenValues,
} from "@/lib/template";

interface TemplateDraftState {
  key: string;
  values: Record<string, string>;
  revealedSecrets: Record<string, boolean>;
}

export interface UseSnippetTemplateResult {
  parsed: ParsedTemplate;
  isParameterized: boolean;
  values: Record<string, string>;
  revealedSecrets: Record<string, boolean>;
  systemTokens: SystemTokenValues;
  previewContent: string;
  filledContent: string;
  setValue: (name: string, value: string) => void;
  toggleSecret: (name: string) => void;
  reset: () => void;
  regenerateUuid: () => void;
}

const EMPTY_SYSTEM_TOKENS: SystemTokenValues = { date: null, uuid: null };

function safeGenerateUuid(): string | null {
  try {
    return generateClientUuid();
  } catch {
    return null;
  }
}

/**
 * Manage ephemeral template variable values, secret visibility toggles, and SSR-safe
 * client-only system tokens ({{date}}, {{uuid}}) without persisting anything outside React state.
 */
export function useSnippetTemplate(
  content: string,
  resetKey = ""
): UseSnippetTemplateResult {
  const effectiveKey = `${resetKey}::${content}`;
  const parsed = useMemo(() => parseTemplate(content), [content]);
  const defaultValues = useMemo(() => createDefaultTemplateValues(parsed), [parsed]);

  const [draftState, setDraftState] = useState<TemplateDraftState>(() => ({
    key: effectiveKey,
    values: defaultValues,
    revealedSecrets: createNullRecord<boolean>(),
  }));

  const [tokenState, setTokenState] = useState<{
    key: string;
    tokens: SystemTokenValues;
  }>(() => ({
    key: effectiveKey,
    tokens: EMPTY_SYSTEM_TOKENS,
  }));

  // Clear ephemeral values/secret toggles when switching snippets and initialize client-only system tokens.
  useEffect(() => {
    setDraftState((prev) =>
      prev.key === effectiveKey
        ? prev
        : {
            key: effectiveKey,
            values: defaultValues,
            revealedSecrets: createNullRecord<boolean>(),
          }
    );
    if (!parsed.hasDate && !parsed.hasUuid) {
      setTokenState((prev) =>
        prev.key === effectiveKey ? prev : { key: effectiveKey, tokens: EMPTY_SYSTEM_TOKENS }
      );
      return;
    }
    const nextTokens: SystemTokenValues = {
      date: parsed.hasDate ? getLocalIsoDate() : null,
      uuid: parsed.hasUuid ? safeGenerateUuid() : null,
    };
    setTokenState({ key: effectiveKey, tokens: nextTokens });
  }, [effectiveKey, defaultValues, parsed.hasDate, parsed.hasUuid]);

  const values = draftState.key === effectiveKey ? draftState.values : defaultValues;
  const revealedSecrets =
    draftState.key === effectiveKey ? draftState.revealedSecrets : createNullRecord<boolean>();
  const systemTokens =
    tokenState.key === effectiveKey ? tokenState.tokens : EMPTY_SYSTEM_TOKENS;

  const setValue = useCallback(
    (name: string, value: string) => {
      setDraftState((prev) => {
        const baseValues = prev.key === effectiveKey ? prev.values : defaultValues;
        const baseRevealed =
          prev.key === effectiveKey ? prev.revealedSecrets : createNullRecord<boolean>();
        return {
          key: effectiveKey,
          values: setNullRecordKey(baseValues, name, value),
          revealedSecrets: baseRevealed,
        };
      });
    },
    [effectiveKey, defaultValues]
  );

  const toggleSecret = useCallback(
    (name: string) => {
      setDraftState((prev) => {
        const baseValues = prev.key === effectiveKey ? prev.values : defaultValues;
        const baseRevealed =
          prev.key === effectiveKey ? prev.revealedSecrets : createNullRecord<boolean>();
        const current = Object.hasOwn(baseRevealed, name) ? Boolean(baseRevealed[name]) : false;
        return {
          key: effectiveKey,
          values: baseValues,
          revealedSecrets: setNullRecordKey(baseRevealed, name, !current),
        };
      });
    },
    [effectiveKey, defaultValues]
  );

  const reset = useCallback(() => {
    setDraftState({
      key: effectiveKey,
      values: defaultValues,
      revealedSecrets: createNullRecord<boolean>(),
    });
  }, [effectiveKey, defaultValues]);

  const regenerateUuid = useCallback(() => {
    if (!parsed.hasUuid) return;
    const nextUuid = safeGenerateUuid();
    setTokenState((prev) => {
      const baseTokens = prev.key === effectiveKey ? prev.tokens : EMPTY_SYSTEM_TOKENS;
      return {
        key: effectiveKey,
        tokens: { ...baseTokens, uuid: nextUuid },
      };
    });
  }, [effectiveKey, parsed.hasUuid]);

  const previewContent = useMemo(
    () =>
      parsed.isParameterized
        ? interpolateTemplate(parsed, values, systemTokens, { maskSecrets: true })
        : content,
    [parsed, values, systemTokens, content]
  );

  const filledContent = useMemo(
    () =>
      parsed.isParameterized
        ? interpolateTemplate(parsed, values, systemTokens, { maskSecrets: false })
        : content,
    [parsed, values, systemTokens, content]
  );

  return {
    parsed,
    isParameterized: parsed.isParameterized,
    values,
    revealedSecrets,
    systemTokens,
    previewContent,
    filledContent,
    setValue,
    toggleSecret,
    reset,
    regenerateUuid,
  };
}
