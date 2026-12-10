export interface User {
  id: string;
  email: string;
  name: string;
  createdAt: string;
}

export interface Snippet {
  id: string;
  title: string;
  language: string;
  content: string;
  notes: string;
  tags: string[];
  isPublic: boolean;
  isPinned: boolean;
  shareId: string | null;
  createdAt: string;
  updatedAt: string;
  authorName?: string;
}

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = data?.error?.message || `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data as T;
}

export const api = {
  me: () => request<{ user: User }>("/api/auth/me"),
  login: (body: { email: string; password: string }) =>
    request<{ user: User }>("/api/auth/login", { method: "POST", body: JSON.stringify(body) }),
  register: (body: { email: string; name: string; password: string }) =>
    request<{ user: User }>("/api/auth/register", { method: "POST", body: JSON.stringify(body) }),
  logout: () => request<{ ok: boolean }>("/api/auth/logout", { method: "POST" }),
  listSnippets: (params?: { q?: string; lang?: string; tag?: string }) => {
    const sp = new URLSearchParams();
    if (params?.q) sp.set("q", params.q);
    if (params?.lang) sp.set("lang", params.lang);
    if (params?.tag) sp.set("tag", params.tag);
    const qs = sp.toString();
    return request<{ items: Snippet[]; total: number }>(`/api/snippets${qs ? `?${qs}` : ""}`);
  },
  getSnippet: (id: string) =>
    request<{ snippet: Snippet }>(`/api/snippets/${encodeURIComponent(id)}`),
  createSnippet: (body: {
    title: string;
    language: string;
    content: string;
    notes?: string;
    tags?: string[];
    isPublic?: boolean;
    isPinned?: boolean;
  }) => request<{ snippet: Snippet }>("/api/snippets", { method: "POST", body: JSON.stringify(body) }),
  updateSnippet: (
    id: string,
    body: Partial<{
      title: string;
      language: string;
      content: string;
      notes: string;
      tags: string[];
      isPublic: boolean;
      isPinned: boolean;
    }>
  ) =>
    request<{ snippet: Snippet }>(`/api/snippets/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  deleteSnippet: (id: string) =>
    request<void>(`/api/snippets/${encodeURIComponent(id)}`, { method: "DELETE" }),
  getPublicSnippet: (shareId: string) =>
    request<{ snippet: Snippet }>(`/api/public/${encodeURIComponent(shareId)}`),
};
