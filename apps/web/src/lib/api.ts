import axios, { type AxiosRequestConfig } from "axios";

export interface User {
  id: string;
  email: string;
  name: string;
  createdAt: string;
}

export interface Collection {
  id: string;
  name: string;
  snippetCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CollectionListResponse {
  items: Collection[];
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
  collectionId?: string | null;
  createdAt: string;
  updatedAt: string;
  authorName?: string;
}

export interface RequestOptions {
  signal?: AbortSignal;
}

export interface SnippetListResponse {
  items: Snippet[];
  total: number;
  page?: number;
  limit?: number;
  nextCursor?: string | null;
  hasMore?: boolean;
}

export class ApiError extends Error {
  readonly status?: number;
  readonly code?: string;

  constructor(message: string, options?: { status?: number; code?: string }) {
    super(message);
    this.name = "ApiError";
    this.status = options?.status;
    this.code = options?.code;
  }
}

interface ErrorResponseBody {
  error?: {
    code?: unknown;
    message?: unknown;
  };
}

function extractApiErrorDetails(data: unknown): { code?: string; message?: string } {
  if (typeof data !== "object" || data === null) {
    return {};
  }
  const body = data as ErrorResponseBody;
  if (typeof body.error !== "object" || body.error === null) {
    return {};
  }
  return {
    code: typeof body.error.code === "string" ? body.error.code : undefined,
    message: typeof body.error.message === "string" ? body.error.message : undefined,
  };
}

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");

export const httpClient = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  timeout: 15_000,
  adapter: "fetch",
  headers: {
    "Content-Type": "application/json",
  },
});

httpClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isCancel(error)) {
      return Promise.reject(error);
    }

    if (axios.isAxiosError(error)) {
      const status = error.response?.status;
      const { code, message } = extractApiErrorDetails(error.response?.data);
      const resolvedMessage =
        message || (status ? `Request failed (${status})` : error.message || "Network error");
      return Promise.reject(new ApiError(resolvedMessage, { status, code }));
    }

    return Promise.reject(error instanceof Error ? error : new ApiError("Request failed"));
  }
);

async function request<T>(config: AxiosRequestConfig): Promise<T> {
  const res = await httpClient.request<T>(config);
  if (res.status === 204) {
    return undefined as T;
  }
  return res.data;
}

export const api = {
  me: (options?: RequestOptions) =>
    request<{ user: User }>({
      url: "/api/auth/me",
      method: "GET",
      signal: options?.signal,
    }),
  login: (body: { email: string; password: string }) =>
    request<{ user: User }>({
      url: "/api/auth/login",
      method: "POST",
      data: body,
    }),
  register: (body: { email: string; name: string; password: string }) =>
    request<{ user: User }>({
      url: "/api/auth/register",
      method: "POST",
      data: body,
    }),
  logout: () =>
    request<{ ok: boolean }>({
      url: "/api/auth/logout",
      method: "POST",
    }),
  listCollections: (options?: RequestOptions) =>
    request<CollectionListResponse>({
      url: "/api/collections",
      method: "GET",
      signal: options?.signal,
    }),
  createCollection: (body: { name: string }) =>
    request<{ collection: Collection }>({
      url: "/api/collections",
      method: "POST",
      data: body,
    }),
  updateCollection: (id: string, body: { name: string }) =>
    request<{ collection: Collection }>({
      url: `/api/collections/${encodeURIComponent(id)}`,
      method: "PATCH",
      data: body,
    }),
  deleteCollection: (id: string) =>
    request<void>({
      url: `/api/collections/${encodeURIComponent(id)}`,
      method: "DELETE",
    }),
  listSnippets: (
    params?: {
      q?: string;
      lang?: string;
      tag?: string;
      collectionId?: string;
      cursor?: string;
      limit?: number;
    },
    options?: RequestOptions
  ) => {
    const sp = new URLSearchParams();
    if (params?.q) sp.set("q", params.q);
    if (params?.lang) sp.set("lang", params.lang);
    if (params?.tag) sp.set("tag", params.tag);
    if (params?.collectionId) sp.set("collectionId", params.collectionId);
    if (params?.cursor) sp.set("cursor", params.cursor);
    if (params?.limit !== undefined) sp.set("limit", String(params.limit));
    const qs = sp.toString();
    return request<SnippetListResponse>({
      url: `/api/snippets${qs ? `?${qs}` : ""}`,
      method: "GET",
      signal: options?.signal,
    });
  },
  getSnippet: (id: string, options?: RequestOptions) =>
    request<{ snippet: Snippet }>({
      url: `/api/snippets/${encodeURIComponent(id)}`,
      method: "GET",
      signal: options?.signal,
    }),
  createSnippet: (body: {
    title: string;
    language: string;
    content: string;
    notes?: string;
    tags?: string[];
    isPublic?: boolean;
    isPinned?: boolean;
    collectionId?: string | null;
  }) =>
    request<{ snippet: Snippet }>({
      url: "/api/snippets",
      method: "POST",
      data: body,
    }),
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
      collectionId: string | null;
    }>
  ) =>
    request<{ snippet: Snippet }>({
      url: `/api/snippets/${encodeURIComponent(id)}`,
      method: "PATCH",
      data: body,
    }),
  deleteSnippet: (id: string) =>
    request<void>({
      url: `/api/snippets/${encodeURIComponent(id)}`,
      method: "DELETE",
    }),
  getPublicSnippet: (shareId: string, options?: RequestOptions) =>
    request<{ snippet: Snippet }>({
      url: `/api/public/${encodeURIComponent(shareId)}`,
      method: "GET",
      signal: options?.signal,
    }),
};
