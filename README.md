# JobHunt — Job Search & Application Tracking Platform

A full-stack, security-focused job search, map discovery, and application tracking platform built with **Vue 3**, **Node.js + Express**, **MySQL 8**, and **Elasticsearch 8**.

## Tech Stack

- **Frontend:** Vue 3 (Composition API, `<script setup lang="ts">`), TypeScript, Vite, Pinia, Vue Router, Tailwind CSS v4, Axios
- **Backend:** Node.js, Express, TypeScript (`routes / controllers / services / middleware`), Zod, Helmet, CORS
- **Database:** MySQL 8 (`mysql2` parameterized queries, least-privilege DB user)
- **Search:** Elasticsearch 8 (synced from MySQL, fuzzy matching, facets, `geo_distance`)
- **Integrations:** Leaflet + OpenStreetMap (Phase 7), LinkedIn OpenID Connect (Phase 8)
- **Infrastructure & Tooling:** Docker Compose, ESLint 9, Prettier, Postman/Thunder Client

## Repository Structure

```text
jobhunt/
├── client/                     # Vue 3 + Vite + Pinia + Tailwind frontend
│   ├── src/
│   │   ├── router/             # Vue Router configuration
│   │   ├── services/           # Axios API client & endpoint modules
│   │   ├── stores/             # Pinia state stores
│   │   └── views/              # Page-level Vue views
│   ├── index.html
│   ├── tsconfig.json
│   └── vite.config.ts          # Proxies /api -> Express in development
├── server/                     # Node.js + Express REST API
│   └── src/
│       ├── config/             # Zod-validated environment configuration
│       ├── controllers/        # HTTP request/response handlers
│       ├── middleware/         # Security headers, CORS, error handler, auth
│       ├── routes/             # Versioned API routes (/api/v1/*)
│       ├── services/           # Business logic & external integrations
│       └── utils/              # Structured logger, AppError, asyncHandler
├── docker/
│   └── mysql/init/             # Least-privilege MySQL user bootstrap
├── docs/
│   └── postman/                # Postman / Thunder Client collection
├── docker-compose.yml          # MySQL 8 + Elasticsearch 8 (bound to 127.0.0.1)
├── eslint.config.mjs           # ESLint 9 flat config (TS + Vue + Prettier)
└── .env.example                # Environment variable template
```

## Prerequisites

- Node.js 20+ (or 22 LTS) and npm
- Docker & Docker Compose v2

## Getting Started (Phase 0)

1. **Configure environment variables:**

   ```bash
   cp .env.example .env
   ```

   Update the placeholder secrets in `.env` before running in production.

2. **Start MySQL 8 and Elasticsearch 8 via Docker:**

   ```bash
   docker compose up -d
   docker compose ps
   ```

   Both services bind strictly to `127.0.0.1` so they are never exposed on public interfaces.

3. **Install dependencies, run migrations + seed data, and start dev servers:**

   ```bash
   npm install
   npm run db:setup
   npm run search:reindex
   npm run dev
   ```

   - Frontend: `http://localhost:3000`
   - Backend API: `http://127.0.0.1:4000/api/v1/health` (liveness) and `/api/v1/health/ready` (MySQL + Elasticsearch readiness)
   - OpenAPI / Swagger Docs: `http://127.0.0.1:4000/api/v1/docs` (JSON spec at `/api/v1/openapi.json`)
   - Seeded development accounts (password: `Password123!`):
     - Admin: `admin@jobhunt.lk`
     - Employer: `hr@lankafintech.lk`
     - Seeker: `seeker1@jobhunt.lk`

4. **Lint, type-check, test, and build:**
   ```bash
   npm run lint
   npm run format:check
   npm test
   npm run build
   ```

## Phased Build Roadmap

- [x] **Phase 0:** Project structure, Docker Compose, env files, ESLint/Prettier, README skeleton
- [x] **Phase 1:** MySQL 8 schema design, SQL migrations, and realistic seed data (56 jobs across Sri Lanka & remote)
- [x] **Phase 2:** Auth (Argon2id, JWT + rotated httpOnly refresh cookies, CSRF, lockout, RBAC, Vitest + Supertest suite)
- [x] **Phase 3:** Companies & Jobs CRUD with Zod validation, ownership checks, XSS sanitization, pagination, and OpenAPI/Swagger docs
- [x] **Phase 4:** MySQL FULLTEXT search, facet counts, geo radius filtering, and Vue search/detail UI
- [x] **Phase 5:** Applications, Kanban tracker, event timeline, saved jobs, and secure resume uploads
- [x] **Phase 6:** Elasticsearch 8 index mapping, sync service, reindex script, facets, geo search
- [x] **Phase 7:** Interactive Leaflet map view with marker clustering synced to filters
- [x] **Phase 8:** LinkedIn OpenID Connect login (`openid profile email` with state/nonce/PKCE)
- [x] **Phase 9:** Employer dashboard & Admin moderation panel with audit logging
- [x] **Phase 10:** OWASP Top 10 security review, full test suite, deployment guide
