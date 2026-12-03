"use client";

import { Check, Code2, Copy } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api, type Snippet } from "@/lib/api";

export default function PublicSharePage() {
  const params = useParams<{ shareId: string }>();
  const [snippet, setSnippet] = useState<Snippet | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!params.shareId) return;
    api
      .getPublicSnippet(params.shareId)
      .then((res) => setSnippet(res.snippet))
      .catch((err) => setError(err instanceof Error ? err.message : "Snippet not found"));
  }, [params.shareId]);

  if (error) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6 text-sm text-rose-400">
        {error}
      </main>
    );
  }

  if (!snippet) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6 text-sm text-zinc-400">
        Loading shared snippet...
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-white">{snippet.title}</h1>
          <p className="mt-1 text-xs text-zinc-400">
            Shared by {snippet.authorName || "Developer"} ·{" "}
            <span className="text-indigo-300">{snippet.language}</span>
          </p>
        </div>
        <button
          onClick={() => {
            void navigator.clipboard.writeText(snippet.content);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-500"
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Copied" : "Copy Code"}
        </button>
      </div>
      <pre className="overflow-x-auto rounded-xl border border-zinc-800 bg-[#0f1117] p-5 font-mono text-sm text-zinc-100">
        <code>{snippet.content}</code>
      </pre>
      {snippet.notes && (
        <div className="mt-6 rounded-xl border border-zinc-800 bg-[#0f1117] p-4 text-sm text-zinc-300">
          {snippet.notes}
        </div>
      )}
      <footer className="mt-10 flex items-center justify-center gap-1.5 text-xs text-zinc-500">
        <Code2 className="h-3.5 w-3.5 text-indigo-400" /> Powered by DevStash
      </footer>
    </main>
  );
}
