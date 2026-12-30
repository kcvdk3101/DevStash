import crypto from "node:crypto";
import "dotenv/config";
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma.js";

type SeedLanguage =
  | "typescript"
  | "javascript"
  | "python"
  | "bash"
  | "sql"
  | "json"
  | "go"
  | "dockerfile"
  | "tsx"
  | "rust"
  | "java"
  | "csharp"
  | "cpp"
  | "yaml"
  | "graphql"
  | "html"
  | "css"
  | "markdown";

interface SeedSnippet {
  title: string;
  language: SeedLanguage;
  content: string;
  notes: string;
  tags: string[];
  isPublic: boolean;
  shareId?: string;
}

const SEED_SNIPPETS: SeedSnippet[] = [
  // SQL (5)
  {
    title: "PostgreSQL Zero-Downtime Index",
    language: "sql",
    content: "CREATE INDEX CONCURRENTLY idx_users_email ON users (email);",
    notes: "CONCURRENTLY avoids locking writes on production tables.",
    tags: ["postgres", "migrations"],
    isPublic: true,
    shareId: "pg-index-demo",
  },
  {
    title: "Find Duplicate Rows by Column",
    language: "sql",
    content: `SELECT email, COUNT(*) AS occurrences
FROM users
GROUP BY email
HAVING COUNT(*) > 1
ORDER BY occurrences DESC;`,
    notes: "Useful before adding a UNIQUE constraint on an existing table.",
    tags: ["sql", "data-cleanup"],
    isPublic: true,
    shareId: "sql-find-duplicates",
  },
  {
    title: "Upsert with ON CONFLICT",
    language: "sql",
    content: `INSERT INTO user_settings (user_id, theme, updated_at)
VALUES ($1, $2, NOW())
ON CONFLICT (user_id)
DO UPDATE SET theme = EXCLUDED.theme, updated_at = NOW();`,
    notes: "Atomic insert-or-update in PostgreSQL and SQLite (3.24+).",
    tags: ["postgres", "upsert"],
    isPublic: false,
  },
  {
    title: "Top N per Group with Window Function",
    language: "sql",
    content: `WITH ranked AS (
  SELECT
    id,
    user_id,
    created_at,
    ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY created_at DESC) AS rn
  FROM snippets
)
SELECT id, user_id, created_at
FROM ranked
WHERE rn <= 3;`,
    notes: "Fetches the 3 most recent rows per user without self-joins.",
    tags: ["sql", "window-functions"],
    isPublic: true,
    shareId: "sql-top-n-group",
  },
  {
    title: "Check Active Long-Running Queries",
    language: "sql",
    content: `SELECT pid, now() - query_start AS duration, state, query
FROM pg_stat_activity
WHERE state != 'idle'
  AND now() - query_start > interval '5 seconds'
ORDER BY duration DESC;`,
    notes: "Quickly spot slow or blocked queries in PostgreSQL.",
    tags: ["postgres", "debugging"],
    isPublic: false,
  },

  // Bash (5)
  {
    title: "Docker Prune Unused Resources",
    language: "bash",
    content: "docker system prune -af --volumes",
    notes: "Run carefully in dev to reclaim disk space from dangling images.",
    tags: ["docker", "ops"],
    isPublic: false,
  },
  {
    title: "Find and Kill Process on Port",
    language: "bash",
    content: "lsof -ti tcp:3000 | xargs kill -9",
    notes: "Frees up a stuck local dev port on macOS/Linux.",
    tags: ["bash", "networking", "dev"],
    isPublic: true,
    shareId: "bash-kill-port",
  },
  {
    title: "Search Text Recursively with Ripgrep",
    language: "bash",
    content: 'rg -n --hidden --glob "!.git" "TODO|FIXME" src/',
    notes: "Fast recursive search excluding .git while keeping hidden files.",
    tags: ["bash", "ripgrep", "search"],
    isPublic: true,
    shareId: "bash-rg-todo",
  },
  {
    title: "Create Timestamped Tarball Backup",
    language: "bash",
    content: 'tar -czf "backup-$(date +%Y%m%d-%H%M%S).tar.gz" ./data',
    notes: "Compresses a directory with an ISO-like sortable timestamp.",
    tags: ["bash", "backup"],
    isPublic: false,
  },
  {
    title: "Watch Endpoint Health Status",
    language: "bash",
    content: 'watch -n 2 "curl -s -o /dev/null -w \"%{http_code}\\n\" http://localhost:4000/api/health"',
    notes: "Polls an HTTP endpoint every 2 seconds and prints status code.",
    tags: ["bash", "curl", "healthcheck"],
    isPublic: false,
  },

  // TypeScript (5)
  {
    title: "Debounce Async or Sync Callback",
    language: "typescript",
    content: `export function debounce<T extends (...args: never[]) => void>(
  fn: T,
  delayMs: number
): (...args: Parameters<T>) => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return (...args: Parameters<T>) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delayMs);
  };
}`,
    notes: "Type-safe debounce preserving argument tuple inference.",
    tags: ["typescript", "utilities"],
    isPublic: true,
    shareId: "ts-debounce",
  },
  {
    title: "Typed Fetch JSON Wrapper",
    language: "typescript",
    content: `export async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...init?.headers },
    ...init,
  });
  if (!res.ok) {
    throw new Error(\`Request failed: \${res.status} \${res.statusText}\`);
  }
  return (await res.json()) as T;
}`,
    notes: "Includes credentials by default for cookie-based auth.",
    tags: ["typescript", "fetch", "http"],
    isPublic: true,
    shareId: "ts-fetch-json",
  },
  {
    title: "Zod Env Validation Schema",
    language: "typescript",
    content: `import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1),
});

export const env = envSchema.parse(process.env);`,
    notes: "Fails fast at startup if required environment variables are missing.",
    tags: ["typescript", "zod", "config"],
    isPublic: false,
  },
  {
    title: "Exhaustive Switch Guard",
    language: "typescript",
    content: `export function assertNever(value: never): never {
  throw new Error(\`Unhandled discriminated union member: \${JSON.stringify(value)}\`);
}`,
    notes: "Forces compile-time exhaustiveness checks in switch statements.",
    tags: ["typescript", "type-safety"],
    isPublic: true,
    shareId: "ts-assert-never",
  },
  {
    title: "Retry with Exponential Backoff",
    language: "typescript",
    content: `export async function retry<T>(
  task: () => Promise<T>,
  attempts = 3,
  baseDelayMs = 200
): Promise<T> {
  for (let i = 0; i < attempts; i++) {
    try {
      return await task();
    } catch (err) {
      if (i === attempts - 1) throw err;
      await new Promise((r) => setTimeout(r, baseDelayMs * 2 ** i));
    }
  }
  throw new Error("Unreachable");
}`,
    notes: "Simple backoff helper for transient network or API errors.",
    tags: ["typescript", "async", "resilience"],
    isPublic: false,
  },

  // Python (5)
  {
    title: "Read and Write JSON Safely",
    language: "python",
    content: `import json
from pathlib import Path
from typing import Any

def load_json(path: str | Path) -> Any:
    with Path(path).open("r", encoding="utf-8") as f:
        return json.load(f)

def save_json(path: str | Path, data: Any) -> None:
    with Path(path).open("w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)`,
    notes: "Uses UTF-8 encoding and Pathlib for cross-platform file handling.",
    tags: ["python", "json", "io"],
    isPublic: true,
    shareId: "py-json-io",
  },
  {
    title: "Execution Timer Context Manager",
    language: "python",
    content: `import time
from contextlib import contextmanager

@contextmanager
def timer(label: str):
    start = time.perf_counter()
    try:
        yield
    finally:
        elapsed = time.perf_counter() - start
        print(f"{label}: {elapsed:.4f}s")`,
    notes: "Measure block execution time cleanly with `with timer('step'):`.",
    tags: ["python", "profiling"],
    isPublic: true,
    shareId: "py-timer-ctx",
  },
  {
    title: "Retry Decorator for Flaky Calls",
    language: "python",
    content: `import time
from functools import wraps

def retry(max_attempts: int = 3, delay: float = 0.5):
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            for attempt in range(1, max_attempts + 1):
                try:
                    return fn(*args, **kwargs)
                except Exception:
                    if attempt == max_attempts:
                        raise
                    time.sleep(delay * attempt)
        return wrapper
    return decorator`,
    notes: "Linearly backs off between failed function attempts.",
    tags: ["python", "decorators"],
    isPublic: false,
  },
  {
    title: "Chunk List into Fixed-Size Batches",
    language: "python",
    content: `from itertools import islice
from typing import Iterable, Iterator, TypeVar

T = TypeVar("T")

def batched(iterable: Iterable[T], size: int) -> Iterator[list[T]]:
    it = iter(iterable)
    while batch := list(islice(it, size)):
        yield batch`,
    notes: "Memory-efficient batching for API calls or bulk DB inserts.",
    tags: ["python", "itertools"],
    isPublic: false,
  },
  {
    title: "Quick Local HTTP File Server",
    language: "python",
    content: "python3 -m http.server 8080 --bind 127.0.0.1",
    notes: "Serves the current directory locally without installing extra packages.",
    tags: ["python", "http", "cli"],
    isPublic: true,
    shareId: "py-http-server",
  },

  // JSON (5)
  {
    title: "Strict TypeScript tsconfig.json",
    language: "json",
    content: `{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "skipLibCheck": true
  }
}`,
    notes: "Recommended baseline TypeScript config with strict null & index checks.",
    tags: ["json", "tsconfig", "typescript"],
    isPublic: true,
    shareId: "json-tsconfig",
  },
  {
    title: "Prettier Baseline Configuration",
    language: "json",
    content: `{
  "semi": true,
  "singleQuote": false,
  "tabWidth": 2,
  "trailingComma": "es5",
  "printWidth": 100
}`,
    notes: "Minimal .prettierrc config for consistent JS/TS formatting.",
    tags: ["json", "prettier", "formatting"],
    isPublic: false,
  },
  {
    title: "REST API Error Response Shape",
    language: "json",
    content: `{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request payload",
    "details": [
      { "field": "email", "issue": "Must be a valid email address" }
    ]
  }
}`,
    notes: "Standard structured error envelope for predictable frontend handling.",
    tags: ["json", "api", "schema"],
    isPublic: true,
    shareId: "json-api-error",
  },
  {
    title: "VS Code Workspace Settings",
    language: "json",
    content: `{
  "editor.formatOnSave": true,
  "editor.defaultFormatter": "esbenp.prettier-vscode",
  "typescript.tsdk": "node_modules/typescript/lib",
  "files.exclude": {
    "**/.next": true,
    "**/dist": true
  }
}`,
    notes: "Ensures consistent formatting and uses the project TypeScript version.",
    tags: ["json", "vscode", "dx"],
    isPublic: false,
  },
  {
    title: "Docker Compose Postgres Service",
    language: "json",
    content: `{
  "service": "postgres",
  "image": "postgres:16-alpine",
  "ports": ["5432:5432"],
  "environment": {
    "POSTGRES_USER": "dev",
    "POSTGRES_PASSWORD": "dev",
    "POSTGRES_DB": "app_db"
  }
}`,
    notes: "JSON representation of local Postgres container settings.",
    tags: ["json", "docker", "postgres"],
    isPublic: false,
  },

  // Additional practical snippets across existing 5 languages (+1 each)
  {
    title: "PostgreSQL Table & Index Size Audit",
    language: "sql",
    content: `SELECT
  relname AS table_name,
  pg_size_pretty(pg_total_relation_size(relid)) AS total_size,
  pg_size_pretty(pg_indexes_size(relid)) AS index_size
FROM pg_catalog.pg_statio_user_tables
ORDER BY pg_total_relation_size(relid) DESC
LIMIT 15;`,
    notes: "Inspect largest tables and index bloat quickly in PostgreSQL.",
    tags: ["postgres", "performance", "storage"],
    isPublic: true,
    shareId: "sql-table-sizes",
  },
  {
    title: "Safe Bash Script Strict Header",
    language: "bash",
    content: `#!/usr/bin/env bash
set -euo pipefail
IFS=$'\\n\\t'

cleanup() {
  echo "Cleaning up temporary artifacts..."
}
trap cleanup EXIT`,
    notes: "Fails fast on errors, unset variables, or failed pipes while running cleanup on exit.",
    tags: ["bash", "shell", "ops"],
    isPublic: false,
  },
  {
    title: "Type-Safe Discriminated Union Result Helper",
    language: "typescript",
    content: `export type Result<T, E = Error> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export function ok<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

export function err<E>(error: E): Result<never, E> {
  return { ok: false, error };
}`,
    notes: "Explicit error handling without throwing across service boundaries.",
    tags: ["typescript", "patterns", "error-handling"],
    isPublic: false,
  },
  {
    title: "Async Concurrent Fetch with Semaphore Limit",
    language: "python",
    content: `import asyncio
from collections.abc import Awaitable, Callable

async def gather_limited[T, R](
    items: list[T],
    worker: Callable[[T], Awaitable[R]],
    limit: int = 5,
) -> list[R]:
    semaphore = asyncio.Semaphore(limit)

    async def run(item: T) -> R:
        async with semaphore:
            return await worker(item)

    return await asyncio.gather(*(run(item) for item in items))`,
    notes: "Bounds concurrent async requests to avoid saturating downstream APIs.",
    tags: ["python", "asyncio", "concurrency"],
    isPublic: false,
  },
  {
    title: "GitHub Actions Matrix Build Config",
    language: "json",
    content: `{
  "nodeVersions": ["20.x", "22.x"],
  "os": ["ubuntu-latest", "macos-latest"],
  "failFast": false,
  "cache": "pnpm"
}`,
    notes: "Reusable JSON matrix payload for dynamic GitHub Actions workflows.",
    tags: ["json", "ci", "github"],
    isPublic: false,
  },

  // JavaScript (2)
  {
    title: "Group Array Items by Key (Object.groupBy Fallback)",
    language: "javascript",
    content: `export function groupBy(items, getKey) {
  return items.reduce((acc, item) => {
    const key = String(getKey(item));
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, Object.create(null));
}`,
    notes: "Uses a null-prototype object to avoid prototype pollution on untrusted keys.",
    tags: ["javascript", "utilities", "arrays"],
    isPublic: true,
    shareId: "js-group-by",
  },
  {
    title: "Abortable Fetch with Timeout",
    language: "javascript",
    content: `export async function fetchWithTimeout(url, options = {}, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}`,
    notes: "Prevents hung network calls from leaking pending promises.",
    tags: ["javascript", "fetch", "http"],
    isPublic: false,
  },

  // Go (2)
  {
    title: "Graceful HTTP Server Shutdown",
    language: "go",
    content: `package main

import (
	"context"
	"log"
	"net/http"
	"os/signal"
	"syscall"
	"time"
)

func runServer(srv *http.Server) {
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	go func() {
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("server error: %v", err)
		}
	}()

	<-ctx.Done()
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	_ = srv.Shutdown(shutdownCtx)
}`,
    notes: "Drains active connections cleanly on SIGINT/SIGTERM in Kubernetes or Docker.",
    tags: ["go", "http", "backend"],
    isPublic: true,
    shareId: "go-graceful-http",
  },
  {
    title: "Bounded Worker Pool with Errgroup",
    language: "go",
    content: `package jobs

import (
	"context"
	"golang.org/x/sync/errgroup"
)

func ProcessAll(ctx context.Context, ids []string, fn func(context.Context, string) error) error {
	g, ctx := errgroup.WithContext(ctx)
	g.SetLimit(8)

	for _, id := range ids {
		id := id
		g.Go(func() error {
			return fn(ctx, id)
		})
	}
	return g.Wait()
}`,
    notes: "Cancels remaining goroutines on first error while capping concurrency at 8.",
    tags: ["go", "concurrency", "workers"],
    isPublic: false,
  },

  // Dockerfile (2)
  {
    title: "Multi-Stage Node.js Production Dockerfile",
    language: "dockerfile",
    content: `FROM node:22-alpine AS builder
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN corepack enable && pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
USER node
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
EXPOSE 4000
CMD ["node", "dist/index.js"]`,
    notes: "Runs as non-root user with lean final runtime layers.",
    tags: ["dockerfile", "docker", "node"],
    isPublic: true,
    shareId: "dockerfile-node-multistage",
  },
  {
    title: "Distroless Go Static Binary Dockerfile",
    language: "dockerfile",
    content: `FROM golang:1.23-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/server ./cmd/server

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /out/server /server
EXPOSE 8080
ENTRYPOINT ["/server"]`,
    notes: "Minimal attack surface image containing only the static Go binary.",
    tags: ["dockerfile", "go", "security"],
    isPublic: false,
  },

  // TSX (2)
  {
    title: "Accessible Modal Escape & Backdrop Hook",
    language: "tsx",
    content: `import { useEffect, type ReactNode } from "react";

interface DialogShellProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}

export function DialogShell({ open, onClose, title, children }: DialogShellProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      {children}
    </div>
  );
}`,
    notes: "Lightweight accessible dialog wrapper with backdrop and Escape handling.",
    tags: ["tsx", "react", "a11y"],
    isPublic: true,
    shareId: "tsx-dialog-shell",
  },
  {
    title: "Debounced Controlled Search Input",
    language: "tsx",
    content: `import { useEffect, useState } from "react";

export function SearchField({ onDebouncedChange }: { onDebouncedChange: (value: string) => void }) {
  const [value, setValue] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => onDebouncedChange(value.trim()), 250);
    return () => clearTimeout(timer);
  }, [value, onDebouncedChange]);

  return (
    <input
      type="search"
      aria-label="Search items"
      value={value}
      onChange={(e) => setValue(e.target.value)}
      placeholder="Search..."
    />
  );
}`,
    notes: "Colocates fast keystroke state locally and emits debounced query updates.",
    tags: ["tsx", "react", "search"],
    isPublic: false,
  },

  // Rust (2)
  {
    title: "Read Environment Variable with Typed Default",
    language: "rust",
    content: `use std::env;
use std::str::FromStr;

pub fn env_or_default<T: FromStr>(key: &str, default: T) -> T {
    env::var(key)
        .ok()
        .and_then(|raw| raw.parse::<T>().ok())
        .unwrap_or(default)
}`,
    notes: "Generic config helper supporting any type implementing FromStr.",
    tags: ["rust", "config", "utilities"],
    isPublic: true,
    shareId: "rust-env-default",
  },
  {
    title: "Tokio Retry Loop with Backoff",
    language: "rust",
    content: `use std::time::Duration;
use tokio::time::sleep;

pub async fn retry_async<T, E, F, Fut>(attempts: usize, mut task: F) -> Result<T, E>
where
    F: FnMut() -> Fut,
    Fut: std::future::Future<Output = Result<T, E>>,
{
    let mut last_err = None;
    for attempt in 0..attempts {
        match task().await {
            Ok(val) => return Ok(val),
            Err(err) => {
                last_err = Some(err);
                sleep(Duration::from_millis(150 * (1 << attempt))).await;
            }
        }
    }
    Err(last_err.expect("attempts must be > 0"))
}`,
    notes: "Async exponential backoff helper for transient RPC or HTTP failures.",
    tags: ["rust", "tokio", "async"],
    isPublic: false,
  },

  // Java (2)
  {
    title: "Immutable DTO Record with Compact Validation",
    language: "java",
    content: `public record CreateSnippetRequest(String title, String language, String content) {
    public CreateSnippetRequest {
        if (title == null || title.isBlank()) {
            throw new IllegalArgumentException("Title is required");
        }
        if (language == null || language.isBlank()) {
            throw new IllegalArgumentException("Language is required");
        }
        title = title.trim();
        language = language.trim().toLowerCase();
    }
}`,
    notes: "Java 17+ record normalizing and validating boundary inputs in its compact constructor.",
    tags: ["java", "records", "validation"],
    isPublic: true,
    shareId: "java-record-dto",
  },
  {
    title: "Virtual Threads Parallel Task Executor",
    language: "java",
    content: `import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;

public final class VirtualRunner {
    public static <T> List<T> runAll(List<Callable<T>> tasks) throws Exception {
        try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
            var futures = executor.invokeAll(tasks);
            return futures.stream().map(f -> {
                try { return f.get(); } catch (Exception e) { throw new RuntimeException(e); }
            }).toList();
        }
    }
}`,
    notes: "Leverages Java 21 virtual threads for high-throughput blocking I/O fan-out.",
    tags: ["java", "concurrency", "java21"],
    isPublic: false,
  },

  // C# (2)
  {
    title: "Minimal API Endpoint with Typed Results",
    language: "csharp",
    content: `using Microsoft.AspNetCore.Http.HttpResults;

app.MapGet("/api/snippets/{id}", async Task<Results<Ok<SnippetDto>, NotFound>> (
    string id,
    ISnippetService service,
    CancellationToken ct) =>
{
    var snippet = await service.GetByIdAsync(id, ct);
    return snippet is not null ? TypedResults.Ok(snippet) : TypedResults.NotFound();
});`,
    notes: "Compile-time OpenAPI response types using ASP.NET Core TypedResults.",
    tags: ["csharp", "dotnet", "api"],
    isPublic: true,
    shareId: "csharp-minimal-api",
  },
  {
    title: "Channel-Based Background Queue Worker",
    language: "csharp",
    content: `using System.Threading.Channels;

public sealed class JobQueue<T>
{
    private readonly Channel<T> _channel = Channel.CreateBounded<T>(new BoundedChannelOptions(100)
    {
        FullMode = BoundedChannelFullMode.Wait
    });

    public ValueTask EnqueueAsync(T item, CancellationToken ct = default) =>
        _channel.Writer.WriteAsync(item, ct);

    public IAsyncEnumerable<T> ReadAllAsync(CancellationToken ct = default) =>
        _channel.Reader.ReadAllAsync(ct);
}`,
    notes: "Backpressure-aware in-process async queue using System.Threading.Channels.",
    tags: ["csharp", "async", "channels"],
    isPublic: false,
  },

  // C++ (2)
  {
    title: "RAII Scope Guard Utility",
    language: "cpp",
    content: `#include <utility>

template <typename Fn>
class ScopeExit {
public:
    explicit ScopeExit(Fn&& fn) : fn_(std::forward<Fn>(fn)) {}
    ~ScopeExit() { if (active_) fn_(); }
    void dismiss() noexcept { active_ = false; }

private:
    Fn fn_;
    bool active_ = true;
};`,
    notes: "Guarantees deterministic cleanup on early returns or thrown exceptions.",
    tags: ["cpp", "raii", "patterns"],
    isPublic: true,
    shareId: "cpp-scope-exit",
  },
  {
    title: "Split String View Without Allocations",
    language: "cpp",
    content: `#include <string_view>
#include <vector>

std::vector<std::string_view> split_view(std::string_view input, char delim) {
    std::vector<std::string_view> parts;
    size_t start = 0;
    while (start <= input.size()) {
        size_t pos = input.find(delim, start);
        if (pos == std::string_view::npos) {
            parts.push_back(input.substr(start));
            break;
        }
        parts.push_back(input.substr(start, pos - start));
        start = pos + 1;
    }
    return parts;
}`,
    notes: "Zero-copy tokenization over std::string_view.",
    tags: ["cpp", "strings", "performance"],
    isPublic: false,
  },

  // YAML (2)
  {
    title: "Docker Compose Postgres with Healthcheck",
    language: "yaml",
    content: `services:
  postgres:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_USER: dev
      POSTGRES_PASSWORD: dev
      POSTGRES_DB: devstash
    ports:
      - "5432:5432"
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U dev -d devstash"]
      interval: 5s
      timeout: 3s
      retries: 5`,
    notes: "Ensures dependent API containers wait until PostgreSQL accepts connections.",
    tags: ["yaml", "docker", "postgres"],
    isPublic: true,
    shareId: "yaml-compose-postgres",
  },
  {
    title: "Kubernetes Deployment Readiness & Liveness Probes",
    language: "yaml",
    content: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: devstash-api
spec:
  replicas: 2
  template:
    spec:
      containers:
        - name: api
          image: ghcr.io/org/devstash-api:latest
          ports:
            - containerPort: 4000
          readinessProbe:
            httpGet:
              path: /api/health
              port: 4000
            initialDelaySeconds: 5
            periodSeconds: 10`,
    notes: "Prevents zero-downtime rollouts from routing traffic before the API is ready.",
    tags: ["yaml", "kubernetes", "devops"],
    isPublic: false,
  },

  // GraphQL (2)
  {
    title: "Cursor-Paginated Snippet Connection Schema",
    language: "graphql",
    content: `type Snippet {
  id: ID!
  title: String!
  language: String!
  tags: [String!]!
  isPinned: Boolean!
  updatedAt: String!
}

type SnippetEdge {
  cursor: String!
  node: Snippet!
}

type SnippetConnection {
  edges: [SnippetEdge!]!
  hasNextPage: Boolean!
  totalCount: Int!
}`,
    notes: "Relay-style cursor pagination schema for deterministic infinite lists.",
    tags: ["graphql", "schema", "pagination"],
    isPublic: true,
    shareId: "gql-cursor-connection",
  },
  {
    title: "Search Snippets Query with Fragment",
    language: "graphql",
    content: `fragment SnippetSummary on Snippet {
  id
  title
  language
  tags
  isPinned
}

query SearchSnippets($q: String, $language: String, $first: Int = 20) {
  snippets(query: $q, language: $language, first: $first) {
    totalCount
    hasNextPage
    edges {
      cursor
      node {
        ...SnippetSummary
      }
    }
  }
}`,
    notes: "Reusable GraphQL fragment for list cards and command palette rows.",
    tags: ["graphql", "query", "fragments"],
    isPublic: false,
  },

  // HTML (2)
  {
    title: "Accessible Skip-to-Main-Content Landmark",
    language: "html",
    content: `<a href="#main-content" class="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50">
  Skip to main content
</a>
<header role="banner">
  <nav aria-label="Primary navigation">...</nav>
</header>
<main id="main-content" tabindex="-1">
  <h1>Dashboard</h1>
</main>`,
    notes: "Lets keyboard and screen-reader users bypass repetitive navigation rails.",
    tags: ["html", "a11y", "semantics"],
    isPublic: true,
    shareId: "html-skip-link",
  },
  {
    title: "Native Disclosure Accordion with Details/Summary",
    language: "html",
    content: `<details name="faq" open>
  <summary>How are snippets authenticated?</summary>
  <p>Sessions use HttpOnly, SameSite=Lax JWT cookies validated by the API middleware.</p>
</details>
<details name="faq">
  <summary>Can I share a snippet publicly?</summary>
  <p>Toggle Public in the preview toolbar to generate an unlisted read-only link.</p>
</details>`,
    notes: "Zero-JavaScript exclusive accordion using the shared HTML `name` attribute.",
    tags: ["html", "ui", "native"],
    isPublic: false,
  },

  // CSS (2)
  {
    title: "Container Query Responsive Card Header",
    language: "css",
    content: `.preview-shell {
  container-type: inline-size;
}

.preview-header {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

@container (min-width: 42rem) {
  .preview-header {
    flex-direction: row;
    align-items: flex-start;
    justify-content: space-between;
  }
}`,
    notes: "Adapts layout to the pane's actual width instead of global viewport breakpoints.",
    tags: ["css", "responsive", "container-queries"],
    isPublic: true,
    shareId: "css-container-header",
  },
  {
    title: "Reduced-Motion Safe Micro-Interaction Keyframes",
    language: "css",
    content: `@keyframes fade-slide-up {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.enter-panel {
  animation: fade-slide-up 180ms cubic-bezier(0.16, 1, 0.3, 1) both;
}

@media (prefers-reduced-motion: reduce) {
  .enter-panel {
    animation: none;
  }
}`,
    notes: "Respects OS reduced-motion preferences while keeping transitions crisp.",
    tags: ["css", "animation", "a11y"],
    isPublic: false,
  },

  // Markdown (2)
  {
    title: "Incident Postmortem Runbook Template",
    language: "markdown",
    content: `# Incident Postmortem: <Title>

- **Date:** YYYY-MM-DD
- **Severity:** SEV-2
- **Duration:** 22 minutes

## Impact
Describe affected endpoints, users, and error rates.

## Root Cause
Pinpoint the triggering change and underlying system weakness.

## Action Items
- [ ] Add automated regression test
- [ ] Update deployment alert thresholds`,
    notes: "Blameless incident review template for quick engineering handoffs.",
    tags: ["markdown", "runbook", "ops"],
    isPublic: true,
    shareId: "md-postmortem-template",
  },
  {
    title: "Architecture Decision Record (ADR) Skeleton",
    language: "markdown",
    content: `# ADR-NNN: <Decision Title>

- **Status:** Proposed | Accepted | Superseded
- **Context:** What architectural trade-off forced this decision?

## Decision
State the chosen approach clearly in 2–3 sentences.

## Consequences
- **Positive:** Faster iteration, simpler deployment.
- **Negative:** Requires migration path if scale exceeds threshold.`,
    notes: "Lightweight ADR format to document long-lived technical choices.",
    tags: ["markdown", "adr", "docs"],
    isPublic: false,
  },

  // Parameterized Templates across all 18 languages (Spec 015)
  // Bash (2)
  {
    title: "Deploy Service to Kubernetes (Template)",
    language: "bash",
    content: `# Deploy {{service=api-gateway}} on {{date}} (req: {{uuid}})
kubectl --context={{env:staging|prod}} -n {{env}} \\
  set image deployment/{{service}} app=ghcr.io/devstash/{{service}}:{{image_tag}} \\
  --record
curl -sS -H "Authorization: Bearer {{api_token}}" \\
  "https://hooks.internal/deploy?key=\${{ secrets.DEPLOY_KEY }}"`,
    notes: "Demonstrates enum, default, unfilled literal guard, sensitive masking, system tokens, and ${{ ... }} conflict avoidance.",
    tags: ["bash", "k8s", "template"],
    isPublic: true,
    shareId: "tpl-k8s-deploy",
  },
  {
    title: "SSH Tunnel to Remote Database (Template)",
    language: "bash",
    content: `ssh -N -L {{local_port=5433}}:127.0.0.1:{{remote_port=5432}} {{ssh_user=deploy}}@{{bastion_host}} -i {{key_path=~/.ssh/id_ed25519}}`,
    notes: "Forwards a local port to a private database through a bastion host.",
    tags: ["bash", "ssh", "template"],
    isPublic: false,
  },

  // SQL (2)
  {
    title: "Create Scoped Read-Only Role (Template)",
    language: "sql",
    content: `-- Generated on {{date}} (ticket: {{uuid}})
CREATE ROLE {{role_name=analytics_ro}} WITH LOGIN PASSWORD '{{db_password}}';
GRANT CONNECT ON DATABASE {{db_name=devstash}} TO {{role_name}};
GRANT USAGE ON SCHEMA {{schema_name=public}} TO {{role_name}};
GRANT SELECT ON ALL TABLES IN SCHEMA {{schema_name}} TO {{role_name}};`,
    notes: "Provisions a least-privilege read-only database user with masked password preview.",
    tags: ["sql", "postgres", "security", "template"],
    isPublic: true,
    shareId: "tpl-pg-readonly-role",
  },
  {
    title: "Backfill Null Column Safely (Template)",
    language: "sql",
    content: `UPDATE {{table_name}}
SET {{column_name}} = '{{default_value}}'
WHERE {{column_name}} IS NULL
  AND created_at >= '{{since_date=2026-01-01}}'::date
LIMIT {{batch_size=1000}};`,
    notes: "Batched backfill query template; adapt LIMIT with a CTE on PostgreSQL if needed.",
    tags: ["sql", "migrations", "template"],
    isPublic: false,
  },

  // TypeScript (1)
  {
    title: "Typed Fetch Client Helper (Template)",
    language: "typescript",
    content: `export async function fetch{{resource_name=Users}}(baseUrl = "{{base_url=https://api.example.com}}") {
  const res = await fetch(\`\${baseUrl}/{{endpoint=users}}\`, {
    method: "{{http_method:GET|POST|PUT|DELETE}}",
    headers: {
      Authorization: "Bearer {{api_token}}",
      "X-Request-Id": "{{uuid}}",
    },
  });
  if (!res.ok) throw new Error(\`HTTP \${res.status}\`);
  return res.json() as Promise<unknown>;
}`,
    notes: "Reusable typed API helper template with sensitive token masking and UUID correlation header.",
    tags: ["typescript", "http", "template"],
    isPublic: false,
  },

  // JavaScript (1)
  {
    title: "Webhook Signature Verifier (Template)",
    language: "javascript",
    content: `import crypto from "node:crypto";

export function verifySignature(rawBody, signature) {
  const expected = crypto
    .createHmac("{{hash_algo:sha256|sha512}}", "{{webhook_secret}}")
    .update(rawBody)
    .digest("hex");
  return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}`,
    notes: "Constant-time HMAC verification template using Secret Leak Guard for webhook_secret.",
    tags: ["javascript", "security", "template"],
    isPublic: false,
  },

  // Python (1)
  {
    title: "Authenticated HTTP Session Call (Template)",
    language: "python",
    content: `import requests

response = requests.request(
    "{{http_method:GET|POST|PATCH}}",
    "{{base_url=https://api.example.com}}/{{path=v1/items}}",
    headers={
        "Authorization": "Bearer {{api_token}}",
        "X-Request-Date": "{{date}}",
    },
    timeout={{timeout_seconds=10}},
)
response.raise_for_status()
print(response.json())`,
    notes: "Quick diagnostic script for calling authenticated API endpoints.",
    tags: ["python", "http", "template"],
    isPublic: false,
  },

  // JSON (1)
  {
    title: "Service Config Manifest (Template)",
    language: "json",
    content: `{
  "service": "{{service_name=billing-api}}",
  "environment": "{{env:development|staging|production}}",
  "port": {{port=8080}},
  "releaseId": "{{uuid}}",
  "generatedAt": "{{date}}",
  "authToken": "{{auth_token}}"
}`,
    notes: "Environment-aware JSON config payload template.",
    tags: ["json", "config", "template"],
    isPublic: false,
  },

  // Go (1)
  {
    title: "HTTP Health Handler (Template)",
    language: "go",
    content: `package {{pkg_name=handlers}}

import "net/http"

func HealthCheck(w http.ResponseWriter, r *http.Request) {
\tw.Header().Set("Content-Type", "application/json")
\tw.WriteHeader(http.StatusOK)
\t_, _ = w.Write([]byte(\`{"service":"{{service_name=api}}","env":"{{env:staging|prod}}","date":"{{date}}"}\`))
}`,
    notes: "Minimal Go HTTP health endpoint template with single-brace Go syntax intact.",
    tags: ["go", "http", "template"],
    isPublic: false,
  },

  // Dockerfile (1)
  {
    title: "Multi-Stage App Dockerfile (Template)",
    language: "dockerfile",
    content: `FROM {{base_image:node:22-alpine|node:20-slim}} AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run {{build_script=build}}

FROM {{base_image}} AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/{{output_dir=dist}} ./{{output_dir}}
EXPOSE {{port=3000}}
CMD ["node", "{{output_dir}}/{{entry_file=index.js}}"]`,
    notes: "Multi-stage container build template reusing base_image and output_dir via deduplication.",
    tags: ["dockerfile", "containers", "template"],
    isPublic: false,
  },

  // TSX (1)
  {
    title: "Accessible Button Component (Template)",
    language: "tsx",
    content: `export function {{component_name=ActionButton}}({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="{{button_type:button|submit}}"
      onClick={onClick}
      style={{ padding: "8px 16px" }}
      className="rounded-full bg-sky-500 text-white"
    >
      {{label=Continue}}
    </button>
  );
}`,
    notes: "Demonstrates TSX style={{ ... }} safely ignored while {{component_name}}, {{button_type}}, and {{label}} fill cleanly.",
    tags: ["tsx", "react", "template"],
    isPublic: false,
  },

  // Rust (1)
  {
    title: "Reqwest Bearer Call (Template)",
    language: "rust",
    content: `use reqwest::Client;

pub async fn call_{{fn_name=endpoint}}() -> Result<String, reqwest::Error> {
    let client = Client::new();
    let res = client
        .{{http_method:get|post}}("{{url=https://api.example.com/health}}")
        .bearer_auth("{{api_token}}")
        .header("X-Correlation-Id", "{{uuid}}")
        .send()
        .await?;
    res.text().await
}`,
    notes: "Async Rust HTTP call template with masked Bearer token preview.",
    tags: ["rust", "http", "template"],
    isPublic: false,
  },

  // Java (1)
  {
    title: "Spring RestClient Snippet (Template)",
    language: "java",
    content: `import org.springframework.web.client.RestClient;

var client = RestClient.builder()
    .baseUrl("{{base_url=https://api.example.com}}")
    .defaultHeader("Authorization", "Bearer {{api_token}}")
    .defaultHeader("X-Request-Id", "{{uuid}}")
    .build();

String body = client.{{http_method:get|post}}()
    .uri("/{{path=v1/status}}")
    .retrieve()
    .body(String.class);`,
    notes: "Spring Boot 3+ RestClient template with sensitive token guard.",
    tags: ["java", "spring", "template"],
    isPublic: false,
  },

  // C# (1)
  {
    title: "HttpClient Request Snippet (Template)",
    language: "csharp",
    content: `using var client = new HttpClient { BaseAddress = new Uri("{{base_url=https://api.example.com}}") };
client.DefaultRequestHeaders.Authorization =
    new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", "{{api_token}}");
client.DefaultRequestHeaders.Add("X-Correlation-Id", "{{uuid}}");

var response = await client.GetAsync("/{{path=api/health}}");
response.EnsureSuccessStatusCode();
var body = await response.Content.ReadAsStringAsync();`,
    notes: "C# HttpClient template ready for quick API smoke checks.",
    tags: ["csharp", "dotnet", "template"],
    isPublic: false,
  },

  // C++ (1)
  {
    title: "RAII Scoped Timer Header (Template)",
    language: "cpp",
    content: `#include <chrono>
#include <iostream>

struct {{struct_name=ScopedTimer}} {
    const char* label = "{{label=benchmark}}";
    std::chrono::steady_clock::time_point start = std::chrono::steady_clock::now();
    ~{{struct_name}}() {
        auto elapsed = std::chrono::duration_cast<std::chrono::{{unit:milliseconds|microseconds}}>(
            std::chrono::steady_clock::now() - start
        ).count();
        std::cout << label << ": " << elapsed << " {{unit}}\\n";
    }
};`,
    notes: "Lightweight C++ RAII timer template with unit deduplication across template occurrences.",
    tags: ["cpp", "performance", "template"],
    isPublic: false,
  },

  // YAML (1)
  {
    title: "GitHub Actions Deploy Job (Template)",
    language: "yaml",
    content: `name: Deploy {{service_name=web-app}}
on:
  workflow_dispatch:
jobs:
  deploy:
    runs-on: {{runner:ubuntu-latest|ubuntu-24.04}}
    environment: {{env:staging|production}}
    steps:
      - uses: actions/checkout@v4
      - name: Run deploy
        env:
          DEPLOY_KEY: \${{ secrets.DEPLOY_KEY }}
          RELEASE_DATE: "{{date}}"
        run: ./scripts/deploy.sh --env {{env}} --service {{service_name}}`,
    notes: "Shows GitHub Actions \${{ secrets.DEPLOY_KEY }} left untouched alongside DevStash variables.",
    tags: ["yaml", "ci-cd", "template"],
    isPublic: true,
    shareId: "tpl-gha-deploy",
  },

  // GraphQL (1)
  {
    title: "Paginated Query (Template)",
    language: "graphql",
    content: `query List{{entity_name=Snippets}} {
  {{field_name=snippets}}(first: {{limit=20}}, sort: {{sort_dir:DESC|ASC}}) {
    edges {
      node {
        id
        title
        updatedAt
      }
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
}`,
    notes: "Relay-style paginated GraphQL query template.",
    tags: ["graphql", "api", "template"],
    isPublic: false,
  },

  // HTML (1)
  {
    title: "Open Graph Meta Tags (Template)",
    language: "html",
    content: `<meta property="og:title" content="{{page_title=DevStash}}" />
<meta property="og:description" content="{{description=Fast developer snippet manager}}" />
<meta property="og:type" content="{{og_type:website|article}}" />
<meta property="og:url" content="{{canonical_url=https://devstash.local}}" />
<meta name="last-modified" content="{{date}}" />`,
    notes: "SEO and social sharing meta tags template.",
    tags: ["html", "seo", "template"],
    isPublic: false,
  },

  // CSS (1)
  {
    title: "Surface Theme Custom Properties (Template)",
    language: "css",
    content: `:root[data-theme="{{theme_name=midnight}}"] {
  --surface-bg: {{bg_color=#0a0a0a}};
  --surface-card: {{card_color=#16181d}};
  --surface-accent: {{accent_color=#38bdf8}};
  --surface-radius: {{radius:0.5rem|0.75rem|9999px}};
}`,
    notes: "Tokenized CSS custom properties block for theme variants.",
    tags: ["css", "design-system", "template"],
    isPublic: false,
  },

  // Markdown (1)
  {
    title: "Release Checklist (Template)",
    language: "markdown",
    content: `## Release {{version=v1.0.0}} — {{date}}

- **Environment:** {{env:staging|production}}
- **Owner:** {{owner=KhoiVuong}}
- **Tracking ID:** \`{{uuid}}\`

### Checklist
- [ ] Run \`pnpm lint && pnpm typecheck && pnpm test\`
- [ ] Verify rollback plan
- [ ] Post release announcement in #{{channel=engineering}}`,
    notes: "Copy-ready release checklist template with auto-populated date and tracking UUID.",
    tags: ["markdown", "release", "template"],
    isPublic: false,
  },
];

function resolveUniqueShareId(
  preferred: string | undefined,
  isPublic: boolean,
  occupied: Set<string>
): string | null {
  if (!isPublic) {
    return null;
  }
  if (preferred && !occupied.has(preferred)) {
    occupied.add(preferred);
    return preferred;
  }

  let candidate: string;
  do {
    candidate = preferred
      ? `${preferred}-${crypto.randomBytes(3).toString("hex")}`
      : crypto.randomBytes(5).toString("hex");
  } while (occupied.has(candidate));

  occupied.add(candidate);
  return candidate;
}

async function main() {
  const email = process.env.SEED_USER_EMAIL?.trim() || "dev@devstash.local";
  const passwordHash = await bcrypt.hash("password123", 10);

  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      name: "Dev User",
      passwordHash,
    },
  });

  const [existing, existingShareRows] = await Promise.all([
    prisma.snippet.findMany({
      where: { userId: user.id },
      select: { title: true },
    }),
    prisma.snippet.findMany({
      where: { shareId: { not: null } },
      select: { shareId: true },
    }),
  ]);
  const existingTitles = new Set(existing.map((s) => s.title));
  const occupiedShareIds = new Set<string>(
    existingShareRows.flatMap((row) => (row.shareId ? [row.shareId] : []))
  );

  const toCreate = SEED_SNIPPETS.filter((s) => !existingTitles.has(s.title)).map(
    (s) => ({
      title: s.title,
      language: s.language,
      content: s.content,
      notes: s.notes,
      tags: s.tags.map((t) => t.trim().toLowerCase()),
      isPublic: s.isPublic,
      shareId: resolveUniqueShareId(s.shareId, s.isPublic, occupiedShareIds),
      userId: user.id,
    })
  );

  if (toCreate.length > 0) {
    await prisma.snippet.createMany({ data: toCreate });
  }

  console.log(
    `Seeded DevStash user (${email}). Added ${toCreate.length} new snippets (${SEED_SNIPPETS.length} total templates across 18 languages).`
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
