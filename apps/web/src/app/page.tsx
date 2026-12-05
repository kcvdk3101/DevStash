"use client";

import { Check, Code2, Copy, LogOut, Plus, Search, Share2, Trash2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ExternalLinkIcon, PinIcon } from "@/components/icons";
import { api, type Snippet, type User } from "@/lib/api";

const LANGUAGES = ["typescript", "python", "bash", "sql", "json"] as const;

export default function HomePage() {
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);

  const [snippets, setSnippets] = useState<Snippet[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [langFilter, setLangFilter] = useState<string>("");
  const [tagFilter, setTagFilter] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinningId, setPinningId] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [formTitle, setFormTitle] = useState("");
  const [formLang, setFormLang] = useState("typescript");
  const [formContent, setFormContent] = useState("");
  const [formNotes, setFormNotes] = useState("");
  const [formTags, setFormTags] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const loadSnippets = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.listSnippets({
        q: query || undefined,
        lang: langFilter || undefined,
        tag: tagFilter || undefined,
      });
      setSnippets(res.items);
      if (res.items.length > 0) {
        setSelectedId((prev) =>
          prev && res.items.some((s) => s.id === prev) ? prev : res.items[0].id
        );
      } else {
        setSelectedId(null);
      }
    } finally {
      setLoading(false);
    }
  }, [query, langFilter, tagFilter]);

  useEffect(() => {
    api
      .me()
      .then((res) => setUser(res.user))
      .catch(() => setUser(null))
      .finally(() => setAuthChecked(true));
  }, []);

  useEffect(() => {
    if (user) {
      void loadSnippets();
    }
  }, [user, loadSnippets]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    snippets.forEach((s) => s.tags.forEach((t) => set.add(t)));
    return Array.from(set).sort();
  }, [snippets]);

  const selected = useMemo(
    () => snippets.find((s) => s.id === selectedId) ?? null,
    [snippets, selectedId]
  );

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    try {
      const res =
        authMode === "login"
          ? await api.login({ email, password })
          : await api.register({ email, name, password });
      setUser(res.user);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Authentication failed");
    }
  }

  async function handleLogout() {
    await api.logout();
    setUser(null);
    setSnippets([]);
  }

  async function handleCreateSnippet(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    try {
      const tags = formTags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      const { snippet } = await api.createSnippet({
        title: formTitle,
        language: formLang,
        content: formContent,
        notes: formNotes,
        tags,
      });
      setModalOpen(false);
      setFormTitle("");
      setFormContent("");
      setFormNotes("");
      setFormTags("");
      await loadSnippets();
      setSelectedId(snippet.id);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save snippet");
    }
  }

  async function handleToggleShare(snippet: Snippet) {
    const { snippet: updated } = await api.updateSnippet(snippet.id, {
      isPublic: !snippet.isPublic,
    });
    setSnippets((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
  }

  async function handleTogglePin(snippet: Snippet) {
    setPinError(null);
    setPinningId(snippet.id);
    try {
      const { snippet: updated } = await api.updateSnippet(snippet.id, {
        isPinned: !snippet.isPinned,
      });
      setSnippets((prev) =>
        prev
          .map((s) => (s.id === updated.id ? updated : s))
          .sort((a, b) => {
            if (a.isPinned !== b.isPinned) {
              return a.isPinned ? -1 : 1;
            }
            return b.updatedAt.localeCompare(a.updatedAt);
          })
      );
    } catch (err) {
      setPinError(err instanceof Error ? err.message : "Failed to update pin status");
    } finally {
      setPinningId(null);
    }
  }

  async function handleDelete(id: string) {
    await api.deleteSnippet(id);
    await loadSnippets();
  }

  function handleCopy(text: string) {
    void navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  if (!authChecked) {
    return (
      <main className="flex min-h-screen items-center justify-center text-sm text-zinc-400">
        Restoring DevStash session...
      </main>
    );
  }

  if (!user) {
    return (
      <main className="flex min-h-screen items-center justify-center p-4">
        <div className="w-full max-w-sm rounded-xl border border-zinc-800 bg-[#0f1117] p-6 shadow-2xl">
          <div className="mb-6 flex items-center gap-2">
            <Code2 className="h-6 w-6 text-indigo-400" />
            <h1 className="text-xl font-semibold text-white">DevStash</h1>
          </div>
          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {authMode === "register" && (
              <input
                type="text"
                placeholder="Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
              />
            )}
            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
            />
            <input
              type="password"
              placeholder="Password (min 8 chars)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
            />
            {authError && <p className="text-xs text-rose-400">{authError}</p>}
            <button
              type="submit"
              className="w-full rounded-lg bg-indigo-600 py-2 text-sm font-medium text-white hover:bg-indigo-500"
            >
              {authMode === "login" ? "Sign In" : "Create Account"}
            </button>
          </form>
          <button
            type="button"
            onClick={() => {
              setAuthMode(authMode === "login" ? "register" : "login");
              setAuthError(null);
            }}
            className="mt-4 w-full text-center text-xs text-zinc-400 hover:text-zinc-200"
          >
            {authMode === "login"
              ? "Need an account? Register"
              : "Already have an account? Sign in"}
          </button>
        </div>
      </main>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-[#0b0d12] text-zinc-200">
      {/* Sidebar */}
      <aside className="flex w-56 flex-col border-r border-zinc-800/80 bg-[#0f1117] p-4">
        <div className="mb-5 flex items-center gap-2">
          <Code2 className="h-5 w-5 text-indigo-400" />
          <span className="font-semibold text-white">DevStash</span>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="mb-6 flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-500"
        >
          <Plus className="h-4 w-4" /> New Snippet
        </button>

        <div className="mb-5">
          <p className="mb-2 text-xs font-medium uppercase tracking-wider text-zinc-500">
            Languages
          </p>
          <div className="space-y-1">
            <button
              onClick={() => setLangFilter("")}
              className={`block w-full rounded px-2 py-1 text-left text-xs ${
                langFilter === "" ? "bg-zinc-800 text-white" : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              All
            </button>
            {LANGUAGES.map((lang) => (
              <button
                key={lang}
                onClick={() => setLangFilter(lang)}
                className={`block w-full rounded px-2 py-1 text-left text-xs ${
                  langFilter === lang
                    ? "bg-zinc-800 text-white"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {lang}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          <p className="mb-2 text-xs font-medium uppercase tracking-wider text-zinc-500">Tags</p>
          <div className="flex flex-wrap gap-1.5">
            {allTags.map((tag) => (
              <button
                key={tag}
                onClick={() => setTagFilter(tagFilter === tag ? "" : tag)}
                className={`rounded-full border px-2 py-0.5 text-xs ${
                  tagFilter === tag
                    ? "border-indigo-500 bg-indigo-500/20 text-indigo-300"
                    : "border-zinc-800 text-zinc-400 hover:border-zinc-700"
                }`}
              >
                #{tag}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-zinc-800 pt-3 text-xs text-zinc-400">
          <span className="truncate">{user.name}</span>
          <button onClick={handleLogout} title="Sign out" className="hover:text-white">
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </aside>

      {/* Snippet List */}
      <section className="flex w-80 flex-col border-r border-zinc-800/80 bg-[#0d1016]">
        <div className="border-b border-zinc-800/80 p-3">
          <div className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5">
            <Search className="h-4 w-4 text-zinc-500" />
            <input
              type="text"
              placeholder="Search snippets..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full bg-transparent text-xs text-white outline-none placeholder:text-zinc-500"
            />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
          {loading ? (
            <p className="p-4 text-xs text-zinc-500">Loading snippets...</p>
          ) : snippets.length === 0 ? (
            <p className="p-4 text-xs text-zinc-500">No snippets found. Create your first one!</p>
          ) : (
            snippets.map((s) => (
              <button
                key={s.id}
                onClick={() => setSelectedId(s.id)}
                className={`w-full rounded-lg border p-3 text-left transition ${
                  s.id === selectedId
                    ? "border-indigo-500/60 bg-indigo-500/10"
                    : "border-zinc-800/60 bg-[#11141c] hover:border-zinc-700"
                }`}
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-1.5">
                    {s.isPinned && (
                      <span title="Pinned" aria-label="Pinned" className="shrink-0 text-amber-400">
                        <PinIcon className="h-3 w-3" />
                      </span>
                    )}
                    <span className="truncate text-sm font-medium text-white">{s.title}</span>
                  </span>
                  <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-300">
                    {s.language}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {s.tags.map((t) => (
                    <span key={t} className="text-[11px] text-zinc-400">
                      #{t}
                    </span>
                  ))}
                </div>
              </button>
            ))
          )}
        </div>
      </section>

      {/* Detail Pane */}
      <main className="flex-1 overflow-y-auto p-6">
        {selected ? (
          <div className="mx-auto max-w-3xl">
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <h1 className="text-xl font-semibold text-white">{selected.title}</h1>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="rounded bg-indigo-500/20 px-2 py-0.5 text-xs text-indigo-300">
                    {selected.language}
                  </span>
                  {selected.tags.map((t) => (
                    <span key={t} className="text-xs text-zinc-400">
                      #{t}
                    </span>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href={`/snippets/${selected.id}`}
                  aria-label="Open snippet detail"
                  title="Open snippet detail"
                  className="rounded-lg border border-zinc-800 p-1.5 text-zinc-400 hover:border-indigo-500/40 hover:text-indigo-300"
                >
                  <ExternalLinkIcon className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  disabled={pinningId === selected.id}
                  onClick={() => void handleTogglePin(selected)}
                  className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs disabled:opacity-60 ${
                    selected.isPinned
                      ? "border-amber-500/50 bg-amber-500/10 text-amber-300"
                      : "border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
                  }`}
                >
                  <PinIcon className="h-3.5 w-3.5" />
                  {selected.isPinned ? "Pinned" : "Pin"}
                </button>
                <button
                  onClick={() => handleCopy(selected.content)}
                  className="flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-200 hover:bg-zinc-800"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "Copied" : "Copy"}
                </button>
                <button
                  onClick={() => handleToggleShare(selected)}
                  className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs ${
                    selected.isPublic
                      ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-300"
                      : "border-zinc-700 bg-zinc-900 text-zinc-300"
                  }`}
                >
                  <Share2 className="h-3.5 w-3.5" />
                  {selected.isPublic ? "Public" : "Private"}
                </button>
                <button
                  onClick={() => handleDelete(selected.id)}
                  className="rounded-lg border border-zinc-800 p-1.5 text-zinc-400 hover:border-rose-500/40 hover:text-rose-400"
                  title="Delete snippet"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            {pinError && (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs text-rose-300"
              >
                {pinError}
              </div>
            )}

            {selected.isPublic && selected.shareId && (
              <div className="mb-4 rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-3 py-2 text-xs text-emerald-300">
                Public link:{" "}
                <a href={`/s/${selected.shareId}`} className="underline">
                  /s/{selected.shareId}
                </a>
              </div>
            )}

            <pre className="overflow-x-auto rounded-xl border border-zinc-800 bg-[#0f1117] p-4 font-mono text-sm leading-relaxed text-zinc-100">
              <code>{selected.content}</code>
            </pre>

            {selected.notes && (
              <div className="mt-5 rounded-xl border border-zinc-800/80 bg-[#0f1117] p-4">
                <h2 className="mb-1 text-xs font-medium uppercase tracking-wider text-zinc-400">
                  Runbook Notes
                </h2>
                <p className="whitespace-pre-wrap text-sm text-zinc-300">{selected.notes}</p>
              </div>
            )}
          </div>
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-zinc-500">
            Select a snippet or create a new one to get started.
          </div>
        )}
      </main>

      {/* New Snippet Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-lg rounded-xl border border-zinc-800 bg-[#0f1117] p-6">
            <h2 className="mb-4 text-lg font-semibold text-white">New Snippet</h2>
            <form onSubmit={handleCreateSnippet} className="space-y-3">
              <input
                type="text"
                placeholder="Title"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                required
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
              />
              <div className="flex gap-3">
                <select
                  value={formLang}
                  onChange={(e) => setFormLang(e.target.value)}
                  className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white outline-none"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Tags (comma-separated: docker, ops)"
                  value={formTags}
                  onChange={(e) => setFormTags(e.target.value)}
                  className="flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                />
              </div>
              <textarea
                placeholder="Paste code or command..."
                rows={7}
                value={formContent}
                onChange={(e) => setFormContent(e.target.value)}
                required
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 p-3 font-mono text-sm text-white outline-none focus:border-indigo-500"
              />
              <textarea
                placeholder="Runbook notes (optional)"
                rows={2}
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 p-3 text-sm text-white outline-none focus:border-indigo-500"
              />
              {formError && <p className="text-xs text-rose-400">{formError}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-300 hover:bg-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
                >
                  Save Snippet
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
