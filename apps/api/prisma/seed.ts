import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

interface SeedSnippet {
  title: string;
  language: "typescript" | "python" | "bash" | "sql" | "json";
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
];

async function main() {
  const email = "dev@devstash.local";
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

  const existing = await prisma.snippet.findMany({
    where: { userId: user.id },
    select: { title: true },
  });
  const existingTitles = new Set(existing.map((s) => s.title));

  const toCreate = SEED_SNIPPETS.filter((s) => !existingTitles.has(s.title)).map(
    (s) => ({
      title: s.title,
      language: s.language,
      content: s.content,
      notes: s.notes,
      tags: s.tags.map((t) => t.trim().toLowerCase()),
      isPublic: s.isPublic,
      shareId: s.shareId ?? null,
      userId: user.id,
    })
  );

  if (toCreate.length > 0) {
    await prisma.snippet.createMany({ data: toCreate });
  }

  console.log(
    `Seeded DevStash demo user (dev@devstash.local / password123). Added ${toCreate.length} new snippets.`
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
