// jsdom provides its own AbortController while leaving globalThis.Request as Node's undici Request,
// which rejects jsdom AbortSignals and relative `/api/*` URLs. Removing Request lets Axios's fetch
// adapter call `globalThis.fetch(url, init)` directly so `vi.stubGlobal("fetch", ...)` works cleanly.
Reflect.deleteProperty(globalThis, "Request");
