import { describe, expect, it } from "vitest";
import { loginSchema, registerSchema } from "../src/schemas/auth.js";

describe("Auth Zod schemas", () => {
  describe("registerSchema", () => {
    it("trims email and name on valid registration payload", () => {
      const parsed = registerSchema.parse({
        email: "  alice@example.com  ",
        name: "  Alice Dev  ",
        password: "supersecretpassword",
      });

      expect(parsed).toEqual({
        email: "alice@example.com",
        name: "Alice Dev",
        password: "supersecretpassword",
      });
    });

    it("rejects invalid email, blank name, and out-of-range passwords", () => {
      expect(
        registerSchema.safeParse({
          email: "not-an-email",
          name: "Alice",
          password: "supersecretpassword",
        }).success
      ).toBe(false);

      expect(
        registerSchema.safeParse({
          email: "alice@example.com",
          name: "   ",
          password: "supersecretpassword",
        }).success
      ).toBe(false);

      expect(
        registerSchema.safeParse({
          email: "alice@example.com",
          name: "Alice",
          password: "short",
        }).success
      ).toBe(false);

      expect(
        registerSchema.safeParse({
          email: "alice@example.com",
          name: "Alice",
          password: "a".repeat(129),
        }).success
      ).toBe(false);
    });
  });

  describe("loginSchema", () => {
    it("trims email on valid login payload", () => {
      const parsed = loginSchema.parse({
        email: "  alice@example.com ",
        password: "password123",
      });

      expect(parsed).toEqual({
        email: "alice@example.com",
        password: "password123",
      });
    });

    it("rejects invalid email and empty password", () => {
      expect(
        loginSchema.safeParse({
          email: "bad-email",
          password: "password123",
        }).success
      ).toBe(false);

      expect(
        loginSchema.safeParse({
          email: "alice@example.com",
          password: "",
        }).success
      ).toBe(false);
    });
  });
});
