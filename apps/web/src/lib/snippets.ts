import type { Snippet } from "@/lib/api";

export const LANGUAGES = ["typescript", "python", "bash", "sql", "json"] as const;

export type SnippetLanguage = (typeof LANGUAGES)[number];

/**
 * Sort snippets with pinned items first, then most recently updated descending.
 */
export function sortSnippets(snippets: readonly Snippet[]): Snippet[] {
  return [...snippets].sort((a, b) => {
    if (a.isPinned !== b.isPinned) {
      return a.isPinned ? -1 : 1;
    }
    const updatedCmp = b.updatedAt.localeCompare(a.updatedAt);
    return updatedCmp !== 0 ? updatedCmp : b.id.localeCompare(a.id);
  });
}

/**
 * Collect sorted unique tags present across a list of snippets.
 */
export function extractUniqueTags(snippets: readonly Snippet[]): string[] {
  const tagSet = new Set<string>();
  for (const snippet of snippets) {
    for (const tag of snippet.tags) {
      tagSet.add(tag);
    }
  }
  return Array.from(tagSet).sort();
}

/**
 * Parse a comma-separated tag input string into normalized, deduplicated tags.
 */
export function parseTagInput(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(",")
        .map((tag) => tag.trim().toLowerCase())
        .filter(Boolean)
    )
  );
}
