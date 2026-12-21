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
    execSync("pnpm exec prisma db push --force-reset", {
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

  it("handles auth register/login/logout lifecycle and error boundaries (AC-4, AC-6, AC-7)", async () => {
    const agent = request.agent(app);

    const badReg = await agent.post("/api/auth/register").send({
      email: "invalid-email",
      name: "Auth User",
      password: "supersecretpassword",
    });
    expect(badReg.status).toBe(400);
    expect(badReg.body.error.code).toBe("VALIDATION_ERROR");

    const reg = await agent.post("/api/auth/register").send({
      email: "Auth-Flow@Example.com",
      name: "  Auth Flow  ",
      password: "supersecretpassword",
    });
    expect(reg.status).toBe(201);
    expect(reg.body.user).toMatchObject({
      email: "auth-flow@example.com",
      name: "Auth Flow",
    });
    expect(reg.body.user.passwordHash).toBeUndefined();

    const dupReg = await request(app).post("/api/auth/register").send({
      email: "auth-flow@example.com",
      name: "Duplicate",
      password: "supersecretpassword",
    });
    expect(dupReg.status).toBe(409);
    expect(dupReg.body.error.code).toBe("EMAIL_EXISTS");

    const logout = await agent.post("/api/auth/logout");
    expect(logout.status).toBe(200);
    expect(logout.body).toEqual({ ok: true });

    const meAfterLogout = await agent.get("/api/auth/me");
    expect(meAfterLogout.status).toBe(401);
    expect(meAfterLogout.body.error.code).toBe("UNAUTHORIZED");

    const invalidTokenMe = await request(app)
      .get("/api/auth/me")
      .set("Authorization", "Bearer invalid-jwt-token");
    expect(invalidTokenMe.status).toBe(401);
    expect(invalidTokenMe.body.error.code).toBe("INVALID_TOKEN");

    const badLogin = await agent.post("/api/auth/login").send({
      email: "not-an-email",
      password: "",
    });
    expect(badLogin.status).toBe(400);
    expect(badLogin.body.error.code).toBe("VALIDATION_ERROR");

    const wrongPass = await agent.post("/api/auth/login").send({
      email: "auth-flow@example.com",
      password: "wrong-password",
    });
    expect(wrongPass.status).toBe(401);
    expect(wrongPass.body.error.code).toBe("INVALID_CREDENTIALS");

    const unknownUser = await agent.post("/api/auth/login").send({
      email: "nobody@example.com",
      password: "supersecretpassword",
    });
    expect(unknownUser.status).toBe(401);
    expect(unknownUser.body.error.code).toBe("INVALID_CREDENTIALS");

    const login = await agent.post("/api/auth/login").send({
      email: "AUTH-FLOW@example.com",
      password: "supersecretpassword",
    });
    expect(login.status).toBe(200);
    expect(login.body.user.email).toBe("auth-flow@example.com");
    expect(login.body.user.passwordHash).toBeUndefined();

    const meAfterLogin = await agent.get("/api/auth/me");
    expect(meAfterLogin.status).toBe(200);
    expect(meAfterLogin.body.user.email).toBe("auth-flow@example.com");
  });

  it("pushes filtering, exact tag match, ordering, and pagination into PostgreSQL (AC-1, AC-2, AC-7)", async () => {
    const agent = request.agent(app);

    const reg = await agent.post("/api/auth/register").send({
      email: "query-user@example.com",
      name: "Query User",
      password: "supersecretpassword",
    });
    expect(reg.status).toBe(201);

    const s1 = await agent.post("/api/snippets").send({
      title: "Custom Hook Pattern",
      language: "TypeScript",
      content: "export function useToggle() { return false; }",
      notes: "Toggle helper",
      tags: ["React", " Hooks ", "react"],
      isPinned: true,
    });
    expect(s1.status).toBe(201);
    expect(s1.body.snippet.tags).toEqual(["react", "hooks"]);
    const s1Id = s1.body.snippet.id as string;

    const s2 = await agent.post("/api/snippets").send({
      title: "Mobile Navigation",
      language: "typescript",
      content: "const stack = createStack();",
      notes: "Screen setup",
      tags: ["react-native"],
    });
    expect(s2.status).toBe(201);
    const s2Id = s2.body.snippet.id as string;

    const s3 = await agent.post("/api/snippets").send({
      title: "Analyze Query Plan",
      language: "sql",
      content: "EXPLAIN ANALYZE SELECT 1;",
      notes: "Check index usage",
      tags: ["postgres", "db"],
    });
    expect(s3.status).toBe(201);
    const s3Id = s3.body.snippet.id as string;

    // Exact tag matching (`react` must NOT match `react-native`)
    const exactTagRes = await agent.get("/api/snippets?tag=REACT");
    expect(exactTagRes.status).toBe(200);
    expect(exactTagRes.body.total).toBe(1);
    expect(exactTagRes.body.items.map((item: { id: string }) => item.id)).toEqual([s1Id]);

    // Case-insensitive language filter
    const langRes = await agent.get("/api/snippets?lang=TYPESCRIPT");
    expect(langRes.status).toBe(200);
    expect(langRes.body.total).toBe(2);
    expect(langRes.body.items.map((item: { id: string }) => item.id)).toEqual([s1Id, s2Id]);

    // Keyword `q` matches exact normalized tags as well as title/content/notes
    const qTagHooksRes = await agent.get("/api/snippets?q=hooks");
    expect(qTagHooksRes.status).toBe(200);
    expect(qTagHooksRes.body.total).toBe(1);
    expect(qTagHooksRes.body.items[0].id).toBe(s1Id);

    const qTagPostgresRes = await agent.get("/api/snippets?q=postgres");
    expect(qTagPostgresRes.status).toBe(200);
    expect(qTagPostgresRes.body.total).toBe(1);
    expect(qTagPostgresRes.body.items[0].id).toBe(s3Id);

    const qContentRes = await agent.get("/api/snippets?q=createStack");
    expect(qContentRes.status).toBe(200);
    expect(qContentRes.body.total).toBe(1);
    expect(qContentRes.body.items[0].id).toBe(s2Id);

    const qNotesRes = await agent.get("/api/snippets?q=index%20usage");
    expect(qNotesRes.status).toBe(200);
    expect(qNotesRes.body.total).toBe(1);
    expect(qNotesRes.body.items[0].id).toBe(s3Id);

    // Invalid pagination bounds fail Zod validation
    const badPageRes = await agent.get("/api/snippets?page=0");
    expect(badPageRes.status).toBe(400);
    expect(badPageRes.body.error.code).toBe("VALIDATION_ERROR");

    const badLimitRes = await agent.get("/api/snippets?limit=51");
    expect(badLimitRes.status).toBe(400);
    expect(badLimitRes.body.error.code).toBe("VALIDATION_ERROR");

    // Cross-user isolation on GET /api/snippets and DELETE /api/snippets/:id boundaries
    const otherAgent = request.agent(app);
    await otherAgent.post("/api/auth/register").send({
      email: "isolated-user@example.com",
      name: "Isolated User",
      password: "supersecretpassword",
    });

    const isolatedListRes = await otherAgent.get("/api/snippets");
    expect(isolatedListRes.status).toBe(200);
    expect(isolatedListRes.body.total).toBe(0);
    expect(isolatedListRes.body.items).toEqual([]);

    const unauthDel = await request(app).delete(`/api/snippets/${s1Id}`);
    expect(unauthDel.status).toBe(401);
    expect(unauthDel.body.error.code).toBe("UNAUTHORIZED");

    const forbiddenDel = await otherAgent.delete(`/api/snippets/${s1Id}`);
    expect(forbiddenDel.status).toBe(403);
    expect(forbiddenDel.body.error.code).toBe("FORBIDDEN");

    const notFoundDel = await agent.delete("/api/snippets/nonexistent_id_123");
    expect(notFoundDel.status).toBe(404);
    expect(notFoundDel.body.error.code).toBe("NOT_FOUND");

    // Whitespace-only query params are treated as unset
    const blankFilterRes = await agent.get("/api/snippets?q=%20%20&lang=%20&tag=%20");
    expect(blankFilterRes.status).toBe(200);
    expect(blankFilterRes.body.total).toBe(3);

    // Pagination + pinned-first ordering
    const page1 = await agent.get("/api/snippets?page=1&limit=2");
    expect(page1.status).toBe(200);
    expect(page1.body).toMatchObject({ total: 3, page: 1, limit: 2 });
    expect(page1.body.items).toHaveLength(2);
    expect(page1.body.items[0].id).toBe(s1Id);

    const page2 = await agent.get("/api/snippets?page=2&limit=2");
    expect(page2.status).toBe(200);
    expect(page2.body).toMatchObject({ total: 3, page: 2, limit: 2 });
    expect(page2.body.items).toHaveLength(1);

    const combinedIds = [
      ...page1.body.items.map((item: { id: string }) => item.id),
      ...page2.body.items.map((item: { id: string }) => item.id),
    ];
    expect(new Set(combinedIds)).toEqual(new Set([s1Id, s2Id, s3Id]));
  });

  it("validates shareId and enforces visibility on GET /api/public/:shareId (AC-5, AC-6, AC-7)", async () => {
    const ownerAgent = request.agent(app);

    await ownerAgent.post("/api/auth/register").send({
      email: "share-owner@example.com",
      name: "Share Owner",
      password: "supersecretpassword",
    });

    const created = await ownerAgent.post("/api/snippets").send({
      title: "Public Regex Note",
      language: "typescript",
      content: "export const idRe = /^[a-zA-Z0-9_-]+$/;",
      isPublic: true,
    });
    expect(created.status).toBe(201);
    const snippetId = created.body.snippet.id as string;
    const shareId = created.body.snippet.shareId as string;

    const okPublic = await request(app).get(`/api/public/${shareId}`);
    expect(okPublic.status).toBe(200);
    expect(okPublic.body.snippet).toMatchObject({
      id: snippetId,
      shareId,
      authorName: "Share Owner",
    });
    expect(okPublic.body.snippet.userId).toBeUndefined();

    const badShareId = await request(app).get("/api/public/bad$share!");
    expect(badShareId.status).toBe(400);
    expect(badShareId.body.error.code).toBe("VALIDATION_ERROR");

    const longShareId = await request(app).get(`/api/public/${"a".repeat(65)}`);
    expect(longShareId.status).toBe(400);
    expect(longShareId.body.error.code).toBe("VALIDATION_ERROR");

    const missingShare = await request(app).get("/api/public/nonexistent_share_123");
    expect(missingShare.status).toBe(404);
    expect(missingShare.body.error.code).toBe("NOT_FOUND");

    // Making snippet private hides it from /api/public/:shareId
    const hideRes = await ownerAgent.patch(`/api/snippets/${snippetId}`).send({ isPublic: false });
    expect(hideRes.status).toBe(200);

    const hiddenPublic = await request(app).get(`/api/public/${shareId}`);
    expect(hiddenPublic.status).toBe(404);
    expect(hiddenPublic.body.error.code).toBe("NOT_FOUND");
  });

  it("supports deterministic cursor pagination, tie-breaking, offset fallback, and cursor security (AC-1, AC-2)", async () => {
    const ownerAgent = request.agent(app);
    const otherAgent = request.agent(app);

    await ownerAgent.post("/api/auth/register").send({
      email: "cursor-owner@example.com",
      name: "Cursor Owner",
      password: "supersecretpassword",
    });
    await otherAgent.post("/api/auth/register").send({
      email: "cursor-other@example.com",
      name: "Cursor Other",
      password: "supersecretpassword",
    });

    const otherSnippetRes = await otherAgent.post("/api/snippets").send({
      title: "Other User Snippet",
      language: "ts",
      content: "export const other = true;",
    });
    expect(otherSnippetRes.status).toBe(201);
    const otherSnippetId = otherSnippetRes.body.snippet.id as string;

    const createdIds: string[] = [];
    for (let i = 1; i <= 5; i += 1) {
      const res = await ownerAgent.post("/api/snippets").send({
        title: `Cursor Snippet ${i}`,
        language: "ts",
        content: `export const n = ${i};`,
        isPinned: i === 2,
      });
      expect(res.status).toBe(201);
      createdIds.push(res.body.snippet.id as string);
    }

    // Force identical updatedAt on two unpinned snippets so deterministic id DESC tie-breaking is exercised
    const sharedUpdatedAt = new Date("2026-12-15T00:00:00.000Z");
    await prisma.snippet.updateMany({
      where: { id: { in: [createdIds[0], createdIds[2]] } },
      data: { updatedAt: sharedUpdatedAt },
    });

    // Page 1 (limit=2): pinned snippet first, hasMore=true
    const page1 = await ownerAgent.get("/api/snippets?limit=2");
    expect(page1.status).toBe(200);
    expect(page1.body).toMatchObject({
      total: 5,
      page: 1,
      limit: 2,
      hasMore: true,
    });
    expect(page1.body.items).toHaveLength(2);
    expect(page1.body.items[0].id).toBe(createdIds[1]);
    expect(page1.body.nextCursor).toBe(page1.body.items[1].id);

    // Page 2 via cursor
    const page2 = await ownerAgent.get(`/api/snippets?cursor=${page1.body.nextCursor}&limit=2`);
    expect(page2.status).toBe(200);
    expect(page2.body).toMatchObject({ total: 5, hasMore: true });
    expect(page2.body.items).toHaveLength(2);
    expect(page2.body.nextCursor).toBe(page2.body.items[1].id);

    // Page 3 via cursor (final page)
    const page3 = await ownerAgent.get(`/api/snippets?cursor=${page2.body.nextCursor}&limit=2`);
    expect(page3.status).toBe(200);
    expect(page3.body).toMatchObject({
      total: 5,
      hasMore: false,
      nextCursor: null,
    });
    expect(page3.body.items).toHaveLength(1);

    const traversedIds = [
      ...page1.body.items.map((item: { id: string }) => item.id),
      ...page2.body.items.map((item: { id: string }) => item.id),
      ...page3.body.items.map((item: { id: string }) => item.id),
    ];
    expect(traversedIds).toHaveLength(5);
    expect(new Set(traversedIds)).toEqual(new Set(createdIds));

    // Verify tie-breaking: among identical updatedAt rows, higher ID comes first
    const tieIndexFirst = traversedIds.indexOf(createdIds[0]);
    const tieIndexSecond = traversedIds.indexOf(createdIds[2]);
    const expectedFirstTieId = createdIds[0] > createdIds[2] ? createdIds[0] : createdIds[2];
    const firstTieAt = Math.min(tieIndexFirst, tieIndexSecond);
    expect(traversedIds[firstTieAt]).toBe(expectedFirstTieId);

    // Offset mode (page=1&limit=2 without cursor) preserves compatibility and includes cursor metadata
    const offsetRes = await ownerAgent.get("/api/snippets?page=1&limit=2");
    expect(offsetRes.status).toBe(200);
    expect(offsetRes.body.items.map((item: { id: string }) => item.id)).toEqual(
      page1.body.items.map((item: { id: string }) => item.id)
    );
    expect(offsetRes.body.hasMore).toBe(true);
    expect(offsetRes.body.nextCursor).toBe(page1.body.nextCursor);

    // Unknown or deleted cursor returns empty page cleanly
    const unknownCursorRes = await ownerAgent.get("/api/snippets?cursor=missing_cursor_999&limit=2");
    expect(unknownCursorRes.status).toBe(200);
    expect(unknownCursorRes.body).toMatchObject({
      items: [],
      total: 5,
      hasMore: false,
      nextCursor: null,
    });

    // Cross-user cursor ID must not leak existence or rows
    const otherCursorRes = await ownerAgent.get(`/api/snippets?cursor=${otherSnippetId}&limit=2`);
    expect(otherCursorRes.status).toBe(200);
    expect(otherCursorRes.body).toMatchObject({
      items: [],
      total: 5,
      hasMore: false,
      nextCursor: null,
    });

    // Filtered cursor pagination + cursor precedence over page=2
    const filteredPage1 = await ownerAgent.get("/api/snippets?lang=ts&limit=2");
    expect(filteredPage1.status).toBe(200);
    expect(filteredPage1.body).toMatchObject({ total: 5, hasMore: true });

    const filteredPage2 = await ownerAgent.get(
      `/api/snippets?lang=ts&cursor=${filteredPage1.body.nextCursor}&page=2&limit=2`
    );
    expect(filteredPage2.status).toBe(200);
    expect(filteredPage2.body.items.map((item: { id: string }) => item.id)).toEqual(
      page2.body.items.map((item: { id: string }) => item.id)
    );

    // Owner cursor outside the active filter returns empty page without skipping matching rows
    const mismatchedFilterCursorRes = await ownerAgent.get(
      `/api/snippets?lang=python&cursor=${createdIds[0]}&limit=2`
    );
    expect(mismatchedFilterCursorRes.status).toBe(200);
    expect(mismatchedFilterCursorRes.body).toMatchObject({
      items: [],
      total: 0,
      hasMore: false,
      nextCursor: null,
    });

    // Malformed cursor -> 400 VALIDATION_ERROR; unauthenticated -> 401 UNAUTHORIZED
    const badCursorRes = await ownerAgent.get("/api/snippets?cursor=bad$cursor!");
    expect(badCursorRes.status).toBe(400);
    expect(badCursorRes.body.error.code).toBe("VALIDATION_ERROR");

    const unauthCursorRes = await request(app).get(`/api/snippets?cursor=${page1.body.nextCursor}`);
    expect(unauthCursorRes.status).toBe(401);
    expect(unauthCursorRes.body.error.code).toBe("UNAUTHORIZED");
  });

  it("supports Collections CRUD, _count, ownership checks, SetNull delete, snippet filtering, and public share privacy (AC-1..AC-3)", async () => {
    const userA = request.agent(app);
    const userB = request.agent(app);

    await userA.post("/api/auth/register").send({
      email: "col-a@example.com",
      name: "Col User A",
      password: "supersecretpassword",
    });
    await userB.post("/api/auth/register").send({
      email: "col-b@example.com",
      name: "Col User B",
      password: "supersecretpassword",
    });

    // 401 when unauthenticated on all /api/collections endpoints
    const unauthList = await request(app).get("/api/collections");
    expect(unauthList.status).toBe(401);
    expect(unauthList.body.error.code).toBe("UNAUTHORIZED");
    expect((await request(app).post("/api/collections").send({ name: "X" })).status).toBe(401);
    expect((await request(app).patch("/api/collections/col_x").send({ name: "Y" })).status).toBe(401);
    expect((await request(app).delete("/api/collections/col_x")).status).toBe(401);

    // 400 on invalid name
    const invalidCreate = await userA.post("/api/collections").send({ name: "   " });
    expect(invalidCreate.status).toBe(400);
    expect(invalidCreate.body.error.code).toBe("VALIDATION_ERROR");

    // Create collections out of alphabetical order
    const sqlRes = await userA.post("/api/collections").send({ name: "SQL Runbooks" });
    expect(sqlRes.status).toBe(201);
    expect(sqlRes.body.collection).toMatchObject({
      name: "SQL Runbooks",
      snippetCount: 0,
    });
    expect(sqlRes.body.collection.userId).toBeUndefined();

    const dockerRes = await userA.post("/api/collections").send({ name: "Docker" });
    expect(dockerRes.status).toBe(201);
    const dockerId = dockerRes.body.collection.id as string;
    const sqlId = sqlRes.body.collection.id as string;

    // 409 CONFLICT on duplicate name for the same user
    const dupRes = await userA.post("/api/collections").send({ name: "Docker" });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe("CONFLICT");

    // Different user CAN create a collection with the same name
    const userBDocker = await userB.post("/api/collections").send({ name: "Docker" });
    expect(userBDocker.status).toBe(201);

    // Assign snippets to collections + create an uncategorized snippet
    const s1 = await userA.post("/api/snippets").send({
      title: "Docker Prune",
      language: "bash",
      content: "docker system prune -af",
      collectionId: dockerId,
      isPublic: true,
    });
    expect(s1.status).toBe(201);
    expect(s1.body.snippet.collectionId).toBe(dockerId);
    const shareId = s1.body.snippet.shareId as string;

    const s2 = await userA.post("/api/snippets").send({
      title: "Docker Stats",
      language: "bash",
      content: "docker stats --no-stream",
      isPinned: true,
      collectionId: dockerId,
    });
    expect(s2.status).toBe(201);

    const s3 = await userA.post("/api/snippets").send({
      title: "Loose Note",
      language: "bash",
      content: "echo uncategorized",
    });
    expect(s3.status).toBe(201);
    expect(s3.body.snippet.collectionId).toBeNull();

    // Public share MUST NOT leak private collectionId
    const pubRes = await request(app).get(`/api/public/${shareId}`);
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.snippet.collectionId).toBeUndefined();
    expect(pubRes.body.snippet.userId).toBeUndefined();

    // GET /api/collections sorted A-Z with accurate snippetCount
    const listRes = await userA.get("/api/collections");
    expect(listRes.status).toBe(200);
    expect(listRes.body.items.map((c: { name: string }) => c.name)).toEqual([
      "Docker",
      "SQL Runbooks",
    ]);
    expect(listRes.body.items[0].snippetCount).toBe(2);
    expect(listRes.body.items[1].snippetCount).toBe(0);

    // Cross-user ownership checks (403 FORBIDDEN) + missing ID (404 NOT_FOUND)
    const crossRename = await userB.patch(`/api/collections/${dockerId}`).send({ name: "Hijack" });
    expect(crossRename.status).toBe(403);
    expect(crossRename.body.error.code).toBe("FORBIDDEN");

    const crossDelete = await userB.delete(`/api/collections/${dockerId}`);
    expect(crossDelete.status).toBe(403);
    expect(crossDelete.body.error.code).toBe("FORBIDDEN");

    const crossAssignCreate = await userB.post("/api/snippets").send({
      title: "Cross Assign",
      language: "bash",
      content: "echo no",
      collectionId: dockerId,
    });
    expect(crossAssignCreate.status).toBe(403);
    expect(crossAssignCreate.body.error.code).toBe("FORBIDDEN");

    const userBSnippet = await userB.post("/api/snippets").send({
      title: "B Own Snippet",
      language: "bash",
      content: "echo ok",
    });
    const crossAssignPatch = await userB
      .patch(`/api/snippets/${userBSnippet.body.snippet.id}`)
      .send({ collectionId: dockerId });
    expect(crossAssignPatch.status).toBe(403);
    expect(crossAssignPatch.body.error.code).toBe("FORBIDDEN");

    const missingPatch = await userA
      .patch("/api/collections/nonexistent_col_id")
      .send({ name: "Missing" });
    expect(missingPatch.status).toBe(404);
    expect(missingPatch.body.error.code).toBe("NOT_FOUND");

    const missingDelete = await userA.delete("/api/collections/nonexistent_col_id");
    expect(missingDelete.status).toBe(404);
    expect(missingDelete.body.error.code).toBe("NOT_FOUND");

    const missingAssignCreate = await userA.post("/api/snippets").send({
      title: "Missing Col",
      language: "bash",
      content: "echo nope",
      collectionId: "nonexistent_col_id",
    });
    expect(missingAssignCreate.status).toBe(404);
    expect(missingAssignCreate.body.error.code).toBe("NOT_FOUND");

    // Reject literal "uncategorized" as an assignable collectionId -> 400
    const uncatAssign = await userA.post("/api/snippets").send({
      title: "Bad Col",
      language: "bash",
      content: "echo nope",
      collectionId: "uncategorized",
    });
    expect(uncatAssign.status).toBe(400);
    expect(uncatAssign.body.error.code).toBe("VALIDATION_ERROR");

    // Cross-user GET /api/collections isolation and empty filter for foreign collectionId
    const userBList = await userB.get("/api/collections");
    expect(userBList.status).toBe(200);
    expect(userBList.body.items.map((c: { name: string }) => c.name)).toEqual(["Docker"]);
    expect(userBList.body.items[0].id).not.toBe(dockerId);

    const userBForeignFilter = await userB.get(`/api/snippets?collectionId=${dockerId}`);
    expect(userBForeignFilter.status).toBe(200);
    expect(userBForeignFilter.body).toMatchObject({ items: [], total: 0 });

    // Filter snippets by collectionId + cursor pagination + pinned-first ordering
    const colPage1 = await userA.get(`/api/snippets?collectionId=${dockerId}&lang=bash&limit=1`);
    expect(colPage1.status).toBe(200);
    expect(colPage1.body.total).toBe(2);
    expect(colPage1.body.hasMore).toBe(true);
    expect(colPage1.body.items[0].id).toBe(s2.body.snippet.id);

    const colPage2 = await userA.get(
      `/api/snippets?collectionId=${dockerId}&lang=bash&cursor=${colPage1.body.nextCursor}&limit=1`
    );
    expect(colPage2.status).toBe(200);
    expect(colPage2.body.hasMore).toBe(false);
    expect(colPage2.body.items[0].id).toBe(s1.body.snippet.id);

    const uncatRes = await userA.get("/api/snippets?collectionId=uncategorized&lang=bash&q=Loose");
    expect(uncatRes.status).toBe(200);
    expect(uncatRes.body.items.map((item: { id: string }) => item.id)).toEqual([
      s3.body.snippet.id,
    ]);

    // Blank collectionId query param is treated as unset (matches all)
    const blankColRes = await userA.get("/api/snippets?collectionId=");
    expect(blankColRes.status).toBe(200);
    expect(blankColRes.body.total).toBe(3);

    // Self-rename returns 200 without raising 409 or bumping updatedAt
    const selfRenameBefore = listRes.body.items[0].updatedAt as string;
    const selfRename = await userA.patch(`/api/collections/${dockerId}`).send({ name: "Docker" });
    expect(selfRename.status).toBe(200);
    expect(selfRename.body.collection.updatedAt).toBe(selfRenameBefore);

    // Rename collection + duplicate rename -> 409 CONFLICT
    const dupRename = await userA.patch(`/api/collections/${sqlId}`).send({ name: "Docker" });
    expect(dupRename.status).toBe(409);
    expect(dupRename.body.error.code).toBe("CONFLICT");

    const renamed = await userA.patch(`/api/collections/${dockerId}`).send({ name: "Containers" });
    expect(renamed.status).toBe(200);
    expect(renamed.body.collection).toMatchObject({ name: "Containers", snippetCount: 2 });

    // Omitting collectionId on PATCH preserves existing collection assignment
    const preservedAssign = await userA
      .patch(`/api/snippets/${s2.body.snippet.id}`)
      .send({ title: "Docker Stats Updated" });
    expect(preservedAssign.status).toBe(200);
    expect(preservedAssign.body.snippet.collectionId).toBe(dockerId);

    // Move snippet to null (uncategorized) via PATCH
    const moved = await userA
      .patch(`/api/snippets/${s2.body.snippet.id}`)
      .send({ collectionId: null });
    expect(moved.status).toBe(200);
    expect(moved.body.snippet.collectionId).toBeNull();

    // Uncategorized cursor pagination
    const uncatPage1 = await userA.get("/api/snippets?collectionId=uncategorized&limit=1");
    expect(uncatPage1.status).toBe(200);
    expect(uncatPage1.body).toMatchObject({ total: 2, hasMore: true });
    const uncatPage2 = await userA.get(
      `/api/snippets?collectionId=uncategorized&cursor=${uncatPage1.body.nextCursor}&limit=1`
    );
    expect(uncatPage2.status).toBe(200);
    expect(uncatPage2.body).toMatchObject({ total: 2, hasMore: false });

    // Delete collection -> 204 & contained snippet preserved with collectionId: null (onDelete: SetNull)
    const deleted = await userA.delete(`/api/collections/${dockerId}`);
    expect(deleted.status).toBe(204);

    const preserved = await userA.get(`/api/snippets/${s1.body.snippet.id}`);
    expect(preserved.status).toBe(200);
    expect(preserved.body.snippet.collectionId).toBeNull();

    // Public share link remains accessible after collection deletion
    const pubAfterDelete = await request(app).get(`/api/public/${shareId}`);
    expect(pubAfterDelete.status).toBe(200);
    expect(pubAfterDelete.body.snippet.collectionId).toBeUndefined();
  });
});
