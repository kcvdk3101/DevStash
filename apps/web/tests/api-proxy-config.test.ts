import { afterEach, describe, expect, it, vi } from "vitest";

describe("same-origin API client and Next.js proxy config", () => {
  const originalPublicApiUrl = process.env.NEXT_PUBLIC_API_URL;
  const originalInternalApiUrl = process.env.API_INTERNAL_URL;

  afterEach(() => {
    if (originalPublicApiUrl === undefined) {
      delete process.env.NEXT_PUBLIC_API_URL;
    } else {
      process.env.NEXT_PUBLIC_API_URL = originalPublicApiUrl;
    }

    if (originalInternalApiUrl === undefined) {
      delete process.env.API_INTERNAL_URL;
    } else {
      process.env.API_INTERNAL_URL = originalInternalApiUrl;
    }

    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("uses relative /api/* URLs with credentials included when NEXT_PUBLIC_API_URL is unset", async () => {
    delete process.env.NEXT_PUBLIC_API_URL;
    vi.resetModules();

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ user: { id: "u1", email: "dev@example.com", name: "Dev", createdAt: "" } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const { api } = await import("../src/lib/api");
    await api.me();

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/me",
      expect.objectContaining({ credentials: "include" })
    );
  });

  it("keeps relative /api/* URLs when NEXT_PUBLIC_API_URL is an empty string", async () => {
    process.env.NEXT_PUBLIC_API_URL = "";
    vi.resetModules();

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ user: { id: "u1", email: "dev@example.com", name: "Dev", createdAt: "" } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const { api } = await import("../src/lib/api");
    await api.me();

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/me",
      expect.objectContaining({ credentials: "include" })
    );
  });

  it("rewrites /api/:path* to http://localhost:4000/api/:path* by default", async () => {
    delete process.env.API_INTERNAL_URL;
    vi.resetModules();

    const { default: nextConfig } = await import("../next.config");
    const rules = await nextConfig.rewrites?.();

    expect(rules).toEqual([
      {
        source: "/api/:path*",
        destination: "http://localhost:4000/api/:path*",
      },
    ]);
  });

  it("normalizes trailing slashes on API_INTERNAL_URL in rewrites()", async () => {
    process.env.API_INTERNAL_URL = "https://devstash-api.onrender.com//";
    vi.resetModules();

    const { default: nextConfig } = await import("../next.config");
    const rules = await nextConfig.rewrites?.();

    expect(rules).toEqual([
      {
        source: "/api/:path*",
        destination: "https://devstash-api.onrender.com/api/:path*",
      },
    ]);
  });
});
