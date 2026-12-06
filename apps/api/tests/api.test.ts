import { execSync } from "node:child_process";
import os from "node:os";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const defaultUser = encodeURIComponent(os.userInfo().username);
const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ||
  `postgresql://${defaultUser}@localhost:5432/devstash_test`;

process.env.DATABASE_URL = testDatabaseUrl;
process.env.JWT_SECRET = "test-secret";

import { createApp } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";

const app = createApp();

describe("DevStash API", () => {
  beforeAll(() => {
    execSync("pnpm exec prisma db push --force-reset --skip-generate", {
      env: { ...process.env, DATABASE_URL: testDatabaseUrl },
      stdio: "inherit",
    });
  }, 20_000);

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

  it("supports pinning snippets with default false, ordering, validation, and ownership (AC-1..AC-4)", async () => {
    const ownerAgent = request.agent(app);
    const otherAgent = request.agent(app);

    const ownerReg = await ownerAgent.post("/api/auth/register").send({
      email: "pin-owner@example.com",
      name: "Pin Owner",
      password: "supersecretpassword",
    });
    expect(ownerReg.status).toBe(201);

    const otherReg = await otherAgent.post("/api/auth/register").send({
      email: "pin-other@example.com",
      name: "Pin Other",
      password: "supersecretpassword",
    });
    expect(otherReg.status).toBe(201);

    // AC-1: Default isPinned is false
    const createA = await ownerAgent.post("/api/snippets").send({
      title: "Older Snippet A",
      language: "ts",
      content: "console.log('A');",
      tags: ["pin-test"],
    });
    expect(createA.status).toBe(201);
    expect(createA.body.snippet.isPinned).toBe(false);
    const idA = createA.body.snippet.id as string;

    const createB = await ownerAgent.post("/api/snippets").send({
      title: "Newer Snippet B",
      language: "ts",
      content: "console.log('B');",
      tags: ["pin-test"],
    });
    expect(createB.status).toBe(201);
    const idB = createB.body.snippet.id as string;

    // AC-2: Owner toggles pin on Snippet A and persists it
    const pinRes = await ownerAgent.patch(`/api/snippets/${idA}`).send({ isPinned: true });
    expect(pinRes.status).toBe(200);
    expect(pinRes.body.snippet.isPinned).toBe(true);

    const getARes = await ownerAgent.get(`/api/snippets/${idA}`);
    expect(getARes.status).toBe(200);
    expect(getARes.body.snippet.isPinned).toBe(true);

    // AC-3: Pinned Snippet A stays ahead of Snippet B even after B is updated
    const updateBRes = await ownerAgent
      .patch(`/api/snippets/${idB}`)
      .send({ title: "Newer Snippet B Updated" });
    expect(updateBRes.status).toBe(200);

    const listRes = await ownerAgent.get("/api/snippets?tag=pin-test");
    expect(listRes.status).toBe(200);
    expect(listRes.body.items.map((item: { id: string }) => item.id)).toEqual([idA, idB]);
    expect(listRes.body.items[0].isPinned).toBe(true);
    expect(listRes.body.items[1].isPinned).toBe(false);

    // AC-3: Pinned snippet appears first on paginated page 1
    const pagedRes = await ownerAgent.get("/api/snippets?tag=pin-test&page=1&limit=1");
    expect(pagedRes.status).toBe(200);
    expect(pagedRes.body.total).toBe(2);
    expect(pagedRes.body.items.map((item: { id: string }) => item.id)).toEqual([idA]);

    // AC-1/AC-2: Creating with explicit isPinned: true persists immediately
    const createC = await ownerAgent.post("/api/snippets").send({
      title: "Explicitly Pinned C",
      language: "ts",
      content: "console.log('C');",
      tags: ["pin-test"],
      isPinned: true,
    });
    expect(createC.status).toBe(201);
    expect(createC.body.snippet.isPinned).toBe(true);
    const idC = createC.body.snippet.id as string;

    const delC = await ownerAgent.delete(`/api/snippets/${idC}`);
    expect(delC.status).toBe(204);

    // AC-2: Toggle pin off
    const unpinRes = await ownerAgent.patch(`/api/snippets/${idA}`).send({ isPinned: false });
    expect(unpinRes.status).toBe(200);
    expect(unpinRes.body.snippet.isPinned).toBe(false);

    // AC-4: Validation, authentication, and ownership checks
    const badPinRes = await ownerAgent.patch(`/api/snippets/${idA}`).send({ isPinned: "yes" });
    expect(badPinRes.status).toBe(400);
    expect(badPinRes.body.error.code).toBe("VALIDATION_ERROR");

    const unauthRes = await request(app).patch(`/api/snippets/${idA}`).send({ isPinned: true });
    expect(unauthRes.status).toBe(401);
    expect(unauthRes.body.error.code).toBe("UNAUTHORIZED");

    const forbiddenRes = await otherAgent
      .patch(`/api/snippets/${idA}`)
      .send({ isPinned: true });
    expect(forbiddenRes.status).toBe(403);
    expect(forbiddenRes.body.error.code).toBe("FORBIDDEN");
  });
});
