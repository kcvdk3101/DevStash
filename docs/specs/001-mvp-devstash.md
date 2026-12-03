# Feature Spec: DevStash MVP

- **Status:** Approved
- **Date:** 2026-12-01

## 1. Problem & Goal
Provide a focused developer snippet & runbook manager with:
- Email/password authentication + persistent `HttpOnly` JWT cookie session
- CRUD for code snippets/runbooks with language & tags
- Search/filter by keyword, language, and tag
- Public read-only share links (`/s/:shareId`)

## 2. Non-Goals
- Team workspaces, billing, real-time collaboration, or in-app LLM calls.

## 3. Data Model
- `User`: `id`, `email` (unique), `passwordHash`, `name`, `createdAt`
- `Snippet`: `id`, `title`, `language`, `content`, `notes`, `tags` (JSON string), `isPublic`, `shareId` (unique, nullable), `userId`, `createdAt`, `updatedAt`

## 4. API Contract
- `GET /api/health` -> `200 { ok: true, service: "devstash-api" }`
- `POST /api/auth/register` -> `201 { user }` + sets `devstash_token` cookie
- `POST /api/auth/login` -> `200 { user }` + sets `devstash_token` cookie
- `POST /api/auth/logout` -> `200 { ok: true }` + clears cookie
- `GET /api/auth/me` -> `200 { user }` (or `401`)
- `GET /api/snippets?q=&lang=&tag=&page=&limit=` -> `200 { items, total, page, limit }`
- `POST /api/snippets` -> `201 { snippet }`
- `PATCH /api/snippets/:id` -> `200 { snippet }`
- `DELETE /api/snippets/:id` -> `204`
- `GET /api/public/:shareId` -> `200 { snippet }` (only when `isPublic === true`)
