# Careerspace backend — setup

Everything needed to go from a fresh clone to a seeded database serving the
contract in [INTEGRATION.md](./INTEGRATION.md).

**Stack:** NestJS 11 · TypeORM 0.3 · PostgreSQL · Clerk (auth)

---

## 0. What is already done

These are committed — you do not need to redo them:

| Path | What it is |
|---|---|
| `src/common/enums.ts` | Every enum, with values matching the client's wire strings |
| `src/database/entities/*.entity.ts` | 20 entities covering the whole contract |
| `src/database/data-source.ts` | TypeORM DataSource used by the CLI and the app |
| `src/database/seed.ts` | Seeds the app's fixture data |
| `src/main.ts` | Bootstrap: /v1 prefix, validation, CORS, binds 0.0.0.0 |
| `src/auth/` | Clerk session verification: guard, @Public(), @CurrentUser() |
| `.env`, `.env.example` | Every variable, documented (JWT secrets already generated) |

Dependencies are installed. `npm run build` passes.

---

## 1. Prerequisites

Everything runs on this machine. No Docker, no cloud services, no containers.

| Tool | Version | Check |
|---|---|---|
| Node | 20+ | `node -v` |
| PostgreSQL | 14+ | `psql --version` |

Already present on this PC: **PostgreSQL 18**, running as the Windows service
`postgresql-x64-18` on port 5432.

---

## 2. Create the database

```bash
psql -U postgres -c "CREATE DATABASE careerspace;"
```

You will be prompted for the password you set when installing PostgreSQL.

If `psql` is not on your PATH:

```powershell
& "C:/Program Files/PostgreSQL/18/bin/psql.exe" -U postgres -c "CREATE DATABASE careerspace;"
```

Verify it exists:

```bash
psql -U postgres -l
```

If the service is not running:

```powershell
Get-Service postgresql*
Start-Service postgresql-x64-18
```

---

## 2b. Clerk (authentication)

Already done — the CLI is installed, this project is linked to the Clerk app
**Careerspace**, and the keys are pulled:

```bash
clerk whoami        # confirms login + linked app
clerk doctor        # health check, should be all green
clerk env pull --file .env.local   # re-pull keys if they ever go missing
```

Clerk is the identity provider. It owns credentials, sessions, rotation, MFA and
social login; this API only **verifies** session tokens
(`src/auth/clerk.guard.ts`). That is why there are no JWT secrets, no password
hashing and no refresh-token table here.

`ClerkAuthGuard` is registered globally, so **every route requires a valid Clerk
session unless marked `@Public()`** — forgetting a guard closes a route rather
than opening one.

```ts
@Public()                       // no session needed
@Get('health')
health() { ... }

@Get('me')                      // session required (the default)
me(@CurrentUser() auth: ClerkAuth) {
  return this.users.findByClerkId(auth.userId);
}
```

**`CLERK_SECRET_KEY` must never reach the client.** It lives only in `.env` /
`.env.local`, both gitignored.

---

## 3. Configure

`.env` already exists (copied from `.env.example`, with JWT secrets generated).
**One value is missing** — your Postgres password:

```ini
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=          # <-- set this
DB_NAME=careerspace
```

Discrete fields, not a connection URL, on purpose: a URL requires the password
to be percent-encoded, so a password containing `@ : / ? #` fails with nothing
but "password authentication failed" to go on.

Uploaded files are written to `./uploads` and served by the API itself at
`/uploads` — there is no S3 bucket and no CDN:

```ini
UPLOAD_DIR=./uploads
PUBLIC_BASE_URL=http://localhost:3000
```

---

## 4. Generate the tables

This is the part you asked about. TypeORM does **not** create tables from the
entities at runtime — `synchronize` is deliberately `false` everywhere,
including development, because TypeORM's auto-sync silently drops columns it
believes are unused. Migrations are the only path to a schema change.

**Step 1 — generate a migration by diffing the entities against the database:**

```bash
npm run migration:generate -- src/database/migrations/InitialSchema
```

This inspects the live database, compares it to the 20 entity classes, and
writes a timestamped file such as
`src/database/migrations/1755600000000-InitialSchema.ts` containing the `CREATE
TABLE` and `CREATE TYPE` statements. **Read it before running it** — that file
is the reviewable artefact.

**Step 2 — apply it:**

```bash
npm run migration:run
```

**Step 3 — confirm the tables exist:**

```bash
psql -U postgres -d careerspace -c "\dt"
```

You should see 20 tables: `users`, `social_accounts`, `refresh_tokens`, `cvs`,
`cv_views`, `devices`, `categories`, `popular_tags`, `catalog_items`, `lessons`,
`lesson_progress`, `tasks`, `companies`, `jobs`, `applications`, `favorites`,
`notifications`, `portfolio_projects`, `reviews`, `idempotency_keys`.

### Migration commands reference

| Command | What it does |
|---|---|
| `npm run migration:generate -- src/database/migrations/Name` | Diff entities vs database, write a migration |
| `npm run migration:create -- src/database/migrations/Name` | Empty migration, for data changes you write by hand |
| `npm run migration:run` | Apply all pending migrations |
| `npm run migration:revert` | Roll back the most recent migration |
| `npm run migration:show` | List migrations and which have run |

**Workflow from here on:** change an entity → `migration:generate` → read the
generated SQL → `migration:run`. Never edit a migration that has already run on
a database you care about; write a new one.

---

## 5. Seed the data

```bash
npm run db:seed
```

This loads the same fixture data the mobile app currently hardcodes in
`constants/index.ts`, so the API serves exactly what the app already renders:

```
→ seeding…
  categories 11 · popular tags 6
  user bertrand@example.com
  catalog items 18
  companies 4 · jobs 12
  tasks 16
  notifications 8
  portfolio 4 · reviews 4

✓ seed complete
  sign in with  bertrand@example.com / careerspace123
```

The seed is **idempotent** — run it as often as you like. Content tables are
cleared and rewritten; the demo user is upserted.

**Tasks are generated relative to today**, exactly as the app does, so the
calendar always has content regardless of when you seed.

### Reset everything

```bash
npm run db:reset      # drops the schema, re-runs migrations, re-seeds
```

---

## 6. Run it

```bash
npm run start:dev     # watch mode, http://localhost:3000/v1
```

Verify:

```bash
curl http://localhost:3000/v1
```

---

## 7. Point the mobile app at it

In the **app** directory (not `backend/`), create `.env`:

```ini
EXPO_PUBLIC_API_URL=http://localhost:3000/v1
```

**On a physical Android device `localhost` is the phone, not your computer.**
Use your machine's LAN IP:

```bash
# Windows
ipconfig | findstr IPv4
```

```ini
EXPO_PUBLIC_API_URL=http://192.168.1.42:3000/v1
```

Android also blocks cleartext HTTP by default on API 28+. For local development
add to `app.json`:

```jsonc
"android": {
  "usesCleartextTraffic": true    // development only — remove before release
}
```

---

## 8. Command cheat sheet

```bash
# database
psql -U postgres -c "CREATE DATABASE careerspace;"   # once
npm run migration:generate -- src/database/migrations/Name
npm run migration:run
npm run migration:revert
npm run migration:show
npm run db:seed
npm run db:reset

# development
npm run start:dev        # watch mode
npm run build            # compile to dist/
npm run lint             # eslint --fix
npm run format           # prettier
npm test                 # unit tests
npm run test:e2e         # e2e tests

```

---

## 9. Build order from here

The entities and seed exist; the HTTP layer does not. Suggested order — each
step is independently testable and unblocks a real screen:

1. **Exception filter** — `main.ts` already sets the `/v1` prefix, the
   `ValidationPipe` and CORS. Still to add: a global filter emitting the error
   envelope from INTEGRATION.md §5.
2. **Auth** (`/auth/*`) — register, login, refresh with rotation, logout.
   Do this first: it proves errors, validation and the token flow on the two
   screens that already have error states wired.
3. **Me** (`/me`) — the app's Home and Profile headers read from it.
4. **Catalog** (`/catalog/sections`, `/catalog/:id`, `/catalog/search`,
   `/categories`) — unblocks Home, Search and Details.
5. **Jobs**, **Tasks**, **Favorites**, **Notifications**.
6. **Cross-cutting** — rate-limit buckets (§6), idempotency middleware (§9),
   ETag support (§8).

### Two things that will bite if skipped

**Serialise DTOs, never entities.** Returning an entity leaks `passwordHash`
and every relation TypeORM happens to have loaded. Map to an explicit response
DTO in each service.

**Timezone.** `GET /tasks` groups by *local* calendar day. Read the `X-Timezone`
header and use `localDateKey()` from `src/common/enums.ts` — it is the
server-side twin of `dateKey()` in the app. Using UTC instead files a 22:00 task
under the wrong day for anyone east of GMT, and the calendar dots go subtly
wrong in a way that is hard to trace.

---

## 10. Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `password authentication failed for user "postgres"` | Wrong `DB_PASSWORD` in `.env` | Check the password you set when installing PostgreSQL |
| `database "careerspace" does not exist` | Step 2 skipped | `psql -U postgres -c "CREATE DATABASE careerspace;"` |
| `No changes in database schema were found` | Entities already match the database | Nothing to generate — the schema is current |
| `QueryFailedError: type "..._enum" already exists` | A partial migration ran | `npm run db:reset` in development |
| `Cannot find module 'src/database/data-source.ts'` | Run from the wrong directory | Run npm scripts from `backend/` |
| `ECONNREFUSED 127.0.0.1:5432` | Postgres not running | `Get-Service postgresql*` — start it if stopped |
| App can't reach the API from a phone | `localhost` resolves to the phone | Use your LAN IP — see §7 |
