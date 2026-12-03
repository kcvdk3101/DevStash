import { execSync } from "node:child_process";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

process.env.DATABASE_URL = "file:./test.db";
process.env.JWT_SECRET = "test-secret";

import { createApp } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";

const app = createApp();

describe("DevStash API", () => {
  beforeAll(() => {
    execSync("pnpm exec prisma db push --force-reset --skip-generate", {
      env: { ...process.env, DATABASE_URL: "file:./test.db" },
      stdio: "inherit",
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("GET /api/health returns ok", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, service: "devstash-api", db: "connected" });
  });

  it("supports register, session persistence (/me), snippet CRUD, and public share", async () => {
    const agent = request.agent(app);

    const reg = await agent.post("/api/auth/register").send({
      email: "alice@example.com",
      name: "Alice",
      password: "supersecretpassword",
    });
    expect(reg.status).toBe(201);
    expect(reg.body.user.email).toBe("alice@example.com");
    expect(reg.body.user.passwordHash).toBeUndefined();

    const me = await agent.get("/api/auth/me");
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe("alice@example.com");

    const created = await agent.post("/api/snippets").send({
      title: "Zero-Downtime Index",
      language: "sql",
      content: "CREATE INDEX CONCURRENTLY idx ON t(c);",
      tags: ["postgres", "db"],
      isPublic: true,
    });
    expect(created.status).toBe(201);
    const snippetId = created.body.snippet.id as string;
    const shareId = created.body.snippet.shareId as string;
    expect(shareId).toBeTruthy();

    const list = await agent.get("/api/snippets?q=Zero-Downtime&tag=postgres");
    expect(list.status).toBe(200);
    expect(list.body.total).toBe(1);

    const pub = await request(app).get(`/api/public/${shareId}`);
    expect(pub.status).toBe(200);
    expect(pub.body.snippet.title).toBe("Zero-Downtime Index");

    const del = await agent.delete(`/api/snippets/${snippetId}`);
    expect(del.status).toBe(204);
  });

  it("rejects unauthenticated access to /api/snippets", async () => {
    const res = await request(app).get("/api/snippets");
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHORIZED");
  });

  it("GET /api/snippets/:id enforces auth, validation, ownership, and returns snippet detail", async () => {
    const ownerAgent = request.agent(app);
    const otherAgent = request.agent(app);

    await ownerAgent.post("/api/auth/register").send({
      email: "owner@example.com",
      name: "Owner",
      password: "supersecretpassword",
    });

    await otherAgent.post("/api/auth/register").send({
      email: "other@example.com",
      name: "Other",
      password: "supersecretpassword",
    });

    const created = await ownerAgent.post("/api/snippets").send({
      title: "Graceful Shutdown",
      language: "ts",
      content: "process.on('SIGTERM', shutdown);",
      notes: "Handle SIGTERM cleanly",
      tags: ["node", "ops"],
      isPublic: false,
    });
    expect(created.status).toBe(201);
    const snippetId = created.body.snippet.id as string;

    // 200: Owner fetches their own snippet
    const okRes = await ownerAgent.get(`/api/snippets/${snippetId}`);
    expect(okRes.status).toBe(200);
    expect(okRes.body.snippet).toMatchObject({
      id: snippetId,
      title: "Graceful Shutdown",
      language: "ts",
      content: "process.on('SIGTERM', shutdown);",
      notes: "Handle SIGTERM cleanly",
      tags: ["node", "ops"],
      isPublic: false,
      shareId: null,
    });
    expect(okRes.body.snippet.userId).toBeUndefined();

    // 401: Unauthenticated request
    const unauthRes = await request(app).get(`/api/snippets/${snippetId}`);
    expect(unauthRes.status).toBe(401);
    expect(unauthRes.body.error.code).toBe("UNAUTHORIZED");

    // 403: Another authenticated user cannot read someone else's snippet
    const forbiddenRes = await otherAgent.get(`/api/snippets/${snippetId}`);
    expect(forbiddenRes.status).toBe(403);
    expect(forbiddenRes.body.error.code).toBe("FORBIDDEN");

    // 400: Malformed id fails Zod validation at boundary
    const badIdRes = await ownerAgent.get("/api/snippets/bad$id!");
    expect(badIdRes.status).toBe(400);
    expect(badIdRes.body.error.code).toBe("VALIDATION_ERROR");

    // 400: Overly long id (> 64 chars) fails Zod max-length validation
    const longIdRes = await ownerAgent.get(`/api/snippets/${"a".repeat(65)}`);
    expect(longIdRes.status).toBe(400);
    expect(longIdRes.body.error.code).toBe("VALIDATION_ERROR");

    // 404: Validly formatted but non-existent id
    const notFoundRes = await ownerAgent.get("/api/snippets/nonexistent_id_123");
    expect(notFoundRes.status).toBe(404);
    expect(notFoundRes.body.error.code).toBe("NOT_FOUND");
  });
});
