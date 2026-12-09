import type { Response } from "express";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getCorsOrigin } from "../src/app.js";
import {
  clearAuthCookie,
  getAuthCookieOptions,
  getJwtSecret,
  MIN_PRODUCTION_JWT_SECRET_LENGTH,
  setAuthCookie,
  TOKEN_COOKIE_NAME,
} from "../src/middleware/auth.js";

describe("auth production configuration", () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalJwtSecret = process.env.JWT_SECRET;
  const originalCorsOrigin = process.env.CORS_ORIGIN;

  afterEach(() => {
    if (originalNodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = originalNodeEnv;
    }

    if (originalJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }

    if (originalCorsOrigin === undefined) {
      delete process.env.CORS_ORIGIN;
    } else {
      process.env.CORS_ORIGIN = originalCorsOrigin;
    }
  });

  it("uses development fallback when NODE_ENV is not production", () => {
    process.env.NODE_ENV = "development";
    delete process.env.JWT_SECRET;

    expect(getJwtSecret()).toBe("dev-secret-change-me");
  });

  it("throws in production when JWT_SECRET is missing, blank, or too short", () => {
    process.env.NODE_ENV = "production";

    delete process.env.JWT_SECRET;
    expect(() => getJwtSecret()).toThrow(/at least 32 characters/);

    process.env.JWT_SECRET = "   ";
    expect(() => getJwtSecret()).toThrow(/at least 32 characters/);

    process.env.JWT_SECRET = "a".repeat(MIN_PRODUCTION_JWT_SECRET_LENGTH - 1);
    expect(() => getJwtSecret()).toThrow(/at least 32 characters/);
  });

  it("returns trimmed JWT_SECRET in production when length >= 32", () => {
    process.env.NODE_ENV = "production";
    const validSecret = "s".repeat(MIN_PRODUCTION_JWT_SECRET_LENGTH);
    process.env.JWT_SECRET = ` ${validSecret} `;

    expect(getJwtSecret()).toBe(validSecret);
  });

  it("sets secure cookie flag based on NODE_ENV and keeps clear/set parity", () => {
    process.env.NODE_ENV = "test";
    expect(getAuthCookieOptions()).toEqual({
      httpOnly: true,
      sameSite: "lax",
      secure: false,
      path: "/",
    });

    process.env.NODE_ENV = "production";
    const prodOptions = getAuthCookieOptions();
    expect(prodOptions).toEqual({
      httpOnly: true,
      sameSite: "lax",
      secure: true,
      path: "/",
    });

    const cookieSpy = vi.fn();
    const clearCookieSpy = vi.fn();
    const mockRes = {
      cookie: cookieSpy,
      clearCookie: clearCookieSpy,
    } as unknown as Response;

    setAuthCookie(mockRes, "jwt-token");
    clearAuthCookie(mockRes);

    expect(cookieSpy).toHaveBeenCalledWith(TOKEN_COOKIE_NAME, "jwt-token", {
      ...prodOptions,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    expect(clearCookieSpy).toHaveBeenCalledWith(TOKEN_COOKIE_NAME, prodOptions);
  });

  it("uses localhost CORS fallback outside production and requires CORS_ORIGIN in production", () => {
    process.env.NODE_ENV = "development";
    delete process.env.CORS_ORIGIN;
    expect(getCorsOrigin()).toBe("http://localhost:3000");

    process.env.NODE_ENV = "production";
    delete process.env.CORS_ORIGIN;
    expect(() => getCorsOrigin()).toThrow(/CORS_ORIGIN must be set in production/);

    process.env.CORS_ORIGIN = "   ";
    expect(() => getCorsOrigin()).toThrow(/CORS_ORIGIN must be set in production/);

    process.env.CORS_ORIGIN = " https://devstash.example.com ";
    expect(getCorsOrigin()).toBe("https://devstash.example.com");
  });
});
