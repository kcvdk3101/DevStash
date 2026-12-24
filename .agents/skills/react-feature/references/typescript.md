# TypeScript, Code Quality, Error Handling & Docs

> Grounded in: TypeScript Strict Mode Handbook, React TypeScript Cheatsheet, and pragmatic frontend engineering standards.

## 1. TypeScript Standards

### Strictness & Boundary Safety
- **Keep `strict: true` enabled** (and write code safe under `noUncheckedIndexedAccess` — check array/record lookups before dereferencing).
- **Ban `any` and blind `as` assertions:** Treat all external/untrusted values (API payloads, storage reads, URL params, caught errors) as `unknown`, then narrow with explicit type guards or schema validation (e.g., Zod when installed).
- **Single source of truth:** Derive UI prop and hook types from shared API/schema definitions in `src/lib/api.ts` using utility types (`Pick`, `Omit`, `Partial`, `Awaited<ReturnType<...>>`) rather than duplicating parallel interfaces.
- **Type-only imports:** Always use `import type { ... }` for types so bundlers erase them cleanly.

### Discriminated Unions (Make Invalid States Unrepresentable)
Model async states, reducer actions, and mutually exclusive props with discriminated unions and exhaustiveness checking:

```ts
export type AsyncState<T> =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: T };

export function assertNever(value: never): never {
  throw new Error(`Unhandled discriminated union member: ${String(value)}`);
}
```

### Props, Unions, Hooks & Events
| Construct | Preferred Pattern (`✅`) | Avoid (`❌`) |
| :--- | :--- | :--- |
| Object prop shape | `interface CardProps { ... }` | anonymous inline object for large props |
| Unions / tuples / mapped types | `type Variant = "primary" \| "ghost"` | runtime `enum` declarations |
| Wrapped native HTML elements | `interface ButtonProps extends ComponentPropsWithoutRef<"button">` | manually re-declaring native attributes |
| Children prop | `children: ReactNode` | `children: JSX.Element` or `any` |
| `useState` concrete init | `useState("")`, `useState(false)` (inferred) | redundant `useState<string>("")` |
| `useState` nullable/empty init | `useState<Item \| null>(null)`, `useState<Item[]>([])` | `useState(null)` / `useState([])` (`never[]`) |
| DOM `useRef` | `useRef<HTMLInputElement>(null)` | `useRef<any>(null)` |
| React events | `ChangeEvent<HTMLInputElement>`, `FormEvent<HTMLFormElement>` | `Event` or `any` |

## 2. Code Quality Standards
- **Small, single-purpose functions:** Prefer early returns over deeply nested `if`/`else` blocks to keep happy paths flat and readable.
- **Explicit return types on public surfaces:** Annotate return types on exported hooks, API gateway helpers, and shared utility functions so contract changes surface immediately at the boundary.
- **Immutability:** Never mutate props, cached query objects, or input arrays in place (e.g., use `[...items].sort(...)` or `toSorted` instead of `items.sort(...)`).
- **Zero dead code:** Remove unused imports, variables, unreachable branches, and commented-out code before finishing.
- **No silent suppressions:** Never use `@ts-ignore` or blanket `eslint-disable`. If an external typing defect forces a workaround, use `@ts-expect-error` with a concise explanation of why and when it can be removed.

## 3. Error Handling
Normalize errors at the boundary and narrow `catch (err: unknown)` safely — never assume every thrown value is an `Error` instance or expose raw stack traces to users.

```ts
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status: number, code = "API_ERROR") {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export function getUserErrorMessage(error: unknown): string {
  if (isApiError(error)) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return "An unexpected error occurred. Please try again.";
}
```

```ts
// ❌ Bad: unsafe catch typing and silently swallowed failure
try {
  await api.deleteResource(id);
} catch (err: any) {
  console.log(err.response.data.msg);
}

// ✅ Good: narrow unknown error and surface safe feedback
try {
  await api.deleteResource(id);
} catch (error: unknown) {
  setErrorMessage(getUserErrorMessage(error));
}
```

- Separate **user-safe UI copy** from **technical diagnostic details** (never render raw SQL errors, server paths, or stack traces).
- Never swallow rejected promises silently (avoid empty `.catch(() => {})`); either handle explicitly or rethrow for the boundary/query layer to surface.

## 4. Environment & Configuration
Centralize environment access in a single typed config module instead of scattering `process.env.*` checks across components:

```ts
// ✅ Good: fail fast on missing required values and separate client vs. server config
function requireEnv(name: string, value: string | undefined): string {
  if (!value || value.trim().length === 0) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export const publicConfig = {
  apiBaseUrl: process.env.NEXT_PUBLIC_API_BASE_URL ?? "",
} as const;

export function getServerConfig() {
  if (typeof window !== "undefined") {
    throw new Error("getServerConfig() must only be called on the server.");
  }
  return {
    internalApiUrl: requireEnv("INTERNAL_API_URL", process.env.INTERNAL_API_URL),
  } as const;
}
```

- **Public vs. server-only boundary:** Only non-sensitive values intended for the browser may use the `NEXT_PUBLIC_` prefix. Never import server config or private secrets into `"use client"` files.
- **Note on Next.js inlining:** Client-exposed `process.env.NEXT_PUBLIC_*` variables must be referenced statically (`process.env.NEXT_PUBLIC_FOO`), not via dynamic bracket lookup (`process.env[name]`), so Next.js can inline them at build time.
- **Fail fast:** Validate required configuration at module initialization or server entry points rather than discovering `undefined` during a user request.

## 5. Documentation Standards
- **Self-documenting code first:** Choose accurate domain names for components, hooks, variables, and helper functions before reaching for comments.
- **Write concise JSDoc (`/** ... */`) for public contracts:** Document exported hooks, shared utilities, complex types, and API helpers with purpose, non-obvious edge cases, side effects, and `@param`/`@returns` where types alone do not convey intent.
- **Explain *why*, not *what*:** Skip comments that merely restate the next line of code. Document invariants, browser/adapter workarounds, security assumptions, and trade-offs.
- **Deprecation notes:** Mark replaced APIs with `@deprecated Use <Replacement> instead.` so callers migrate smoothly.

```ts
/**
 * Fetches a paginated list of resources matching the active query.
 *
 * Forwards `signal` so superseded search requests abort in flight rather than
 * overwriting newer results.
 *
 * @param params Optional search/filter criteria.
 * @param options Request controls including `AbortSignal`.
 * @returns Paginated resource payload from the API gateway.
 */
export function listResources(params?: ResourceQuery, options?: RequestOptions): Promise<ResourceListResponse> {
  // ...
}
```

## Self-Check Checklist
- [ ] No `any`, blind `as` assertions, runtime `enum`s, or missing `import type` statements exist.
- [ ] Domain types derive from the single source of truth (`src/lib/api.ts`) without duplicate parallel interfaces.
- [ ] Async/variant states use discriminated unions with `assertNever` exhaustiveness checks where appropriate.
- [ ] Exported hooks, API methods, and shared utilities declare explicit return types; props use `interface` and `ComponentPropsWithoutRef` when wrapping native elements.
- [ ] Functions are focused with early returns, immutable updates, zero dead code, and no silent `@ts-ignore` suppressions.
- [ ] All `catch (error: unknown)` blocks narrow safely via `ApiError`/type guards and never swallow errors or expose raw internal details.
- [ ] Environment access is centralized, statically referenced for `NEXT_PUBLIC_*`, fail-fast validated, and strictly separates server-only secrets from client modules.
- [ ] Public hooks, utilities, and non-obvious invariants carry concise JSDoc explaining *why*, edge cases, and side effects.
