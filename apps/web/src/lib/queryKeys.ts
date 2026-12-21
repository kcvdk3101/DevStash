export interface SnippetListFilters {
  q?: string;
  lang?: string;
  tag?: string;
  collectionId?: string;
}

export const authKeys = {
  all: ["auth"] as const,
  me: () => [...authKeys.all, "me"] as const,
};

export const collectionKeys = {
  all: ["collections"] as const,
  lists: () => [...collectionKeys.all, "list"] as const,
};

export const snippetKeys = {
  all: ["snippets"] as const,
  lists: () => [...snippetKeys.all, "list"] as const,
  list: (filters: SnippetListFilters) => [...snippetKeys.lists(), filters] as const,
  palettes: () => [...snippetKeys.all, "palette"] as const,
  palette: (q: string) => [...snippetKeys.palettes(), q] as const,
  details: () => [...snippetKeys.all, "detail"] as const,
  detail: (id: string) => [...snippetKeys.details(), id] as const,
  publics: () => [...snippetKeys.all, "public"] as const,
  public: (shareId: string) => [...snippetKeys.publics(), shareId] as const,
};
