import type { Snippet } from "@/lib/api";

export const LANGUAGES = [
  "typescript",
  "javascript",
  "python",
  "bash",
  "sql",
  "json",
  "go",
  "dockerfile",
  "tsx",
  "rust",
  "java",
  "csharp",
  "cpp",
  "yaml",
  "graphql",
  "html",
  "css",
  "markdown",
] as const;

export type SnippetLanguage = (typeof LANGUAGES)[number];

export const MAX_SNIPPET_TITLE_LENGTH = 160;
const DUPLICATE_TITLE_SUFFIX = " (Copy)";

/**
 * Build a duplicate snippet title ("<Title> (Copy)") safely clamped to the API max title length.
 */
export function buildDuplicateTitle(
  title: string,
  maxLength: number = MAX_SNIPPET_TITLE_LENGTH
): string {
  const trimmed = title.trim();
  const maxBaseLength = Math.max(0, maxLength - DUPLICATE_TITLE_SUFFIX.length);
  const base =
    trimmed.length > maxBaseLength ? trimmed.slice(0, maxBaseLength).trimEnd() : trimmed;
  return base ? `${base}${DUPLICATE_TITLE_SUFFIX}` : "Untitled (Copy)".slice(0, maxLength);
}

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
