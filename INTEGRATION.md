Careerspace — Backend Integration Contract
This document defines the API the Careerspace React Native app expects. It is written so a backend team can build against it without reading the app, and so a frontend dev can see exactly which screen consumes what.

Everything here is derived from the app's current hardcoded data layer (constants/index.ts) and the screens that render it. Where the current client shape is a poor fit for an API, this document says so and proposes the better shape — those are marked ⚠ Change from current client.

Table of contents
Principles
Base URL, versioning, environments
Request & response conventions
Authentication
Errors
Rate limiting
Pagination, filtering, sorting
Caching
Idempotency
Endpoints
Data model reference
Enums — must match exactly
Field shape recommendations
File uploads
Push notifications
Security requirements
Wiring the client
Decisions still needed
1. Principles
Principle	Why
The backend owns data, the client owns presentation.	Colours, spacing and formatting live in constants/theme.ts. The API should not send hex codes — see §13.
Send machine-readable values, not display strings.	"2 days ago" and "147 Hours" cannot be localised, sorted, or compared. Send ISO timestamps and numbers.
Every list is paginated from day one.	Retrofitting pagination breaks clients. See §7.
Every mutating endpoint is idempotent.	Mobile networks retry. See §9.
Enums are a contract.	The client renders filter pills directly from these values. A new enum member is a breaking change unless the client is told to ignore unknowns.
2. Base URL, versioning, environments
Production   https://api.careerspace.app/v1
Staging      https://api.staging.careerspace.app/v1
Local        http://localhost:3000/v1
Version in the path (/v1), not a header. Simple to read in logs and to pin per build.
Breaking changes require /v2. Additive fields do not — the client must tolerate unknown fields.
The client reads the base URL from EXPO_PUBLIC_API_URL (see §17).
Health check — for uptime monitoring and for the app's "server unreachable" state.

GET /health  →  200 { "status": "ok", "version": "1.4.2", "time": "2026-08-19T10:00:00Z" }
3. Request & response conventions
Headers the client sends
Header	Example	Notes
Authorization	Bearer eyJhbGc…	On every authenticated request.
Content-Type	application/json; charset=utf-8	Except uploads.
Accept	application/json	
Accept-Language	en-GB	For future localisation. Fall back to en.
X-Timezone	Africa/Kigali	Important — see the timezone note below.
X-Client-Version	careerspace-mobile/1.0.0 (android)	For debugging and forced-upgrade checks.
X-Request-Id	UUIDv4	Client-generated; echo it back in responses and logs.
Idempotency-Key	UUIDv4	On POST/PATCH/DELETE. See §9.
Timezone — read this one
The calendar groups tasks by local calendar day. constants/index.ts deliberately formats dates from local components rather than toISOString():

export const dateKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
This exists because toISOString() is UTC and puts a 22:00 local task on the wrong day for anyone behind or ahead of GMT.

The backend must therefore:

Store and return instants as ISO 8601 with offset (2026-08-19T09:00:00+02:00), never a bare YYYY-MM-DD for a timed event.
Accept X-Timezone (IANA name) and use it for any server-side grouping or filtering by day.
Return a precomputed localDate field ("2026-08-19") on task objects, resolved in the user's timezone, so the client does not have to re-derive it.
Casing & IDs
JSON keys: camelCase.
IDs: opaque strings. Do not assume the client can sort or parse them. The current prefixes (c1, l2, o1, j5, k12) are demo data — real IDs should be UUIDs or ULIDs. IDs must be unique across the whole catalog, because a single route (app/details/[id].tsx) resolves courses, lectures, on-top items and tasks by ID alone.
Booleans are never null. Use false.
Absent optional fields: omit the key, or send null — pick one and be consistent.
Timestamps
All timestamps are ISO 8601 with offset. The client formats them for display ("2 days ago" is computed client-side, not sent).

4. Authentication
Bearer JWT with a refresh token. Access token short-lived, refresh token rotated.

Token	Lifetime	Storage on client
Access	15 min	In-memory only
Refresh	30 days, rotating	expo-secure-store (Keychain / Keystore)
The app currently has no auth state — app/(auth)/sign-in.tsx calls router.replace('/(tabs)/home') directly. Wiring these endpoints means adding an auth context alongside the existing context/FavoritesContext.tsx.

POST /auth/register
Consumed by app/(auth)/sign-up.tsx.

// Request
{
  "email": "bertrand@example.com",
  "username": "bertrand",
  "password": "hunter2hunter2"
}
Validation must mirror the client's (sign-up.tsx), and re-check server-side: email RFC-5322-ish, username ≥ 3 chars, password ≥ 6 chars. Recommend raising the server minimum to 10 chars and rejecting breached passwords (k-anonymity range query against HIBP).

// 201 Created
{
  "accessToken": "eyJhbGc…",
  "refreshToken": "def50200…",
  "expiresIn": 900,
  "user": { /* User, §11 */ }
}
Status	When
409	Email or username already taken. error.code: email_taken / username_taken
422	Validation failed. Field-level detail — see §5
POST /auth/login
Consumed by app/(auth)/sign-in.tsx. Same response shape as register.

{ "email": "bertrand@example.com", "password": "hunter2hunter2" }
401 with code invalid_credentials for both wrong email and wrong password — never reveal which.
Rate limited hard: see §6.
POST /auth/social
Consumed by the Google / Apple buttons in app/(auth)/sign-in.tsx.

{
  "provider": "google" | "apple",
  "idToken": "eyJhbGc…",     // from the native SDK
  "nonce": "…"                // Apple requires this
}
Backend verifies the token against the provider's JWKS, then returns the standard auth payload. Apple only returns the user's name on first authorisation — persist it then, or it is lost forever.

POST /auth/refresh
{ "refreshToken": "def50200…" }
Returns a new access and refresh token (rotation). The old refresh token is invalidated immediately. If a already-used refresh token is presented, treat it as theft: revoke the whole family and return 401 token_reuse_detected.

The client refreshes on 401 and retries the original request once. If the refresh also fails, it clears storage and routes to /(auth)/welcome.

POST /auth/logout
{ "refreshToken": "def50200…" }   //  → 204
Consumed by the "Log out" row in app/settings.tsx.

POST /auth/password/forgot · POST /auth/password/reset
{ "email": "…" }                              // → 204 always, even if unknown
{ "token": "…", "password": "newpassword" }   // → 204
Always 204 on forgot, regardless of whether the account exists — otherwise it is an account-enumeration oracle.

5. Errors
One envelope for every non-2xx. Modelled on RFC 9457 but flattened for ease of use.

{
  "error": {
    "code": "validation_failed",         // stable, machine-readable, snake_case
    "message": "Password must be at least 6 characters.",  // human, safe to display
    "requestId": "6f1c…",                // echo of X-Request-Id
    "fields": {                          // only for 422
      "password": "Must be at least 6 characters.",
      "email": "Enter a valid email address."
    }
  }
}
Rules

code is the contract; message is for humans and may change freely.
fields keys must match the client's form field names exactly (email, username, password) so sign-in.tsx / sign-up.tsx can drop them straight into their existing errors state.
Never leak stack traces, SQL, or internal hostnames in message.
Status codes
Code	Meaning	Client behaviour
400	Malformed request	Generic error toast
401	Missing/expired/invalid token	Attempt refresh, then sign out
403	Authenticated but not allowed	Generic error, no retry
404	Not found	details/[id].tsx renders its "We could not find that item" state
409	Conflict (duplicate, version mismatch)	Contextual message
422	Validation failed	Field-level inline errors
429	Rate limited	Back off per Retry-After
5xx	Server fault	Retry with backoff, then error state
6. Rate limiting
Token bucket per identity. Authenticated requests key on user ID; unauthenticated on IP + device ID.

Headers on every response
RateLimit-Limit: 120
RateLimit-Remaining: 118
RateLimit-Reset: 42            # seconds until the bucket refills
On 429, additionally:

Retry-After: 42
{ "error": { "code": "rate_limited", "message": "Too many requests. Try again in 42 seconds.", "requestId": "…" } }
Buckets
Bucket	Limit	Window	Applies to
auth:login	5	15 min per email and per IP	/auth/login, /auth/social
auth:register	3	1 hour per IP	/auth/register
auth:password	3	1 hour per email	/auth/password/forgot
auth:refresh	60	1 hour per user	/auth/refresh
read	120	1 min per user	All GET
search	30	1 min per user	/catalog/search, /jobs with q
write	60	1 min per user	POST/PATCH/DELETE
upload	10	1 hour per user	/me/cv, /me/avatar
apply	20	1 day per user	POST /jobs/{id}/apply
Login is the one that matters. Use exponential lockout on repeated failures for the same email (5 fails → 15 min, 10 → 1 h, 15 → 24 h) and count failures per-email independently of per-IP, so a distributed attack against one account still trips.

Client behaviour: the client retries 429 and 5xx with full-jitter exponential backoff (base 500 ms, cap 30 s, max 3 attempts). It never retries 4xx other than 429. Search input is debounced 300 ms client-side — the search bucket is a backstop, not the primary defence.

7. Pagination, filtering, sorting
Cursor-based. Offset pagination duplicates and skips rows when the underlying list changes, which it will (new jobs, new notifications).

GET /jobs?limit=20&cursor=eyJpZCI6Imo1In0
Param	Default	Max	Notes
limit	20	50	Clamp server-side; do not error on over-max, just clamp
cursor	—	—	Opaque. Client never constructs or parses it
Every list response:

{
  "data": [ /* … */ ],
  "page": {
    "nextCursor": "eyJpZCI6Imo1In0",   // null when there are no more
    "hasMore": true,
    "total": 137                        // optional; omit if expensive to compute
  }
}
Sorting — ?sort=field:direction, e.g. sort=postedAt:desc. Whitelist per endpoint; reject unknown fields with 422 rather than ignoring them silently.

Filtering — repeatable params are AND across different keys, OR within the same key: ?type=Hybrid&type=Remotely&level=Senior means (Hybrid OR Remotely) AND Senior. This matches how app/(tabs)/jobs.tsx composes its filter pills.

8. Caching
The catalog changes rarely; the client should not re-download it on every launch.

GET /catalog/sections
→ 200
  ETag: "a1b2c3"
  Cache-Control: private, max-age=300, stale-while-revalidate=3600
The client stores the ETag and sends If-None-Match on the next request; 304 Not Modified with an empty body is expected and handled.

Resource	Cache-Control
/catalog/**, /categories	private, max-age=300, stale-while-revalidate=3600
/jobs	private, max-age=60
/me/**, /favorites, /notifications	private, no-store
Media (images, CV PDFs)	public, max-age=31536000, immutable — content-hashed filenames
9. Idempotency
Every POST, PATCH and DELETE accepts an Idempotency-Key header (UUIDv4, client-generated per logical operation, reused across retries).

Store the key with the response for 24 hours.
A repeat with the same key returns the stored response, not a new side effect.
A repeat with the same key but a different body → 409 idempotency_key_reused.
This matters most for POST /jobs/{id}/apply — a retry on a flaky connection must not submit two applications.

10. Endpoints
10.1 Me / profile
Endpoint	Screen
GET /me	app/(tabs)/home.tsx header, app/(tabs)/profile.tsx, app/settings.tsx
// 200
{
  "id": "usr_01H…",
  "name": "Mucyo Bertrand",
  "firstName": "Bertrand",
  "title": "Product Designer",
  "avatarUrl": "https://cdn.careerspace.app/avatars/usr_01H.jpg",
  "email": "bertrand@example.com",
  "stats": {
    "rating": 4.8,
    "coursesCompleted": 12,
    "hoursLearned": 348
  },
  "cv": {
    "fileName": "CV_Bertrand.pdf",
    "url": "https://cdn.careerspace.app/cv/usr_01H.pdf",
    "views": 77,
    "updatedAt": "2026-07-02T11:00:00+02:00"
  },
  "preferences": {
    "pushEnabled": true,
    "emailDigestEnabled": false
  }
}
PATCH /me — partial update. Body accepts name, title, preferences. The two Switch toggles in app/settings.tsx map to preferences.

{ "preferences": { "pushEnabled": false } }   // → 200, full User
10.2 Catalog
The home screen renders three carousels — Courses, Lectures, On Top. One request, not three.

GET /catalog/sections → consumed by app/(tabs)/home.tsx

// 200
{
  "sections": [
    { "key": "course",  "title": "Courses",  "items": [ /* CatalogItem[] */ ] },
    { "key": "lecture", "title": "Lectures", "items": [ /* … */ ] },
    { "key": "ontop",   "title": "On Top",   "items": [ /* … */ ] }
  ],
  "popularTags": ["UX/UI", "Python", "Marketing", "Coding", "Game dev", "Java"]
}
popularTags drives the filter pills on Home. The client filters the already-loaded sections client-side when a tag is tapped (see matchesTag in home.tsx), so no round-trip is needed — but if the catalog grows past ~100 items, switch to GET /catalog/sections?tag=UX%2FUI.

GET /catalog/{id} → consumed by app/details/[id].tsx

Returns a single CatalogItem including its lessons array. 404 if unknown.

GET /catalog/search → consumed by app/(tabs)/search.tsx

Param	Type	Notes
q	string	Matches title, category, level, description
tag	string, repeatable	
kind	enum, repeatable	course / lecture / ontop
level	enum, repeatable	Beginner / Intermediate / Advanced
limit, cursor		§7
Returns a paginated list of CatalogItem.

GET /categories → consumed by the Categories list in search.tsx

{ "data": [ { "id": "1", "title": "UX/UI Design", "count": 42 } ] }
count is shown next to each row, so it must be the count of published, visible items — not the raw table count.

10.3 Lesson progress
app/details/[id].tsx lets the user tick lessons off. Currently local state only.

PUT /catalog/{itemId}/lessons/{lessonId}/progress
{ "done": true }    // → 200 { "done": true, "completedCount": 3, "totalCount": 5 }
Return the recomputed counts so the progress bar updates without a refetch.

10.4 Favorites
Backs context/FavoritesContext.tsx and app/favorites.tsx.

The client namespaces favorites as kind:id (job:j1, course:c1). Mirror that.

GET    /favorites                 → all favorites, grouped
POST   /favorites                 → add
DELETE /favorites/{kind}/{id}     → remove
// GET 200
{
  "jobs":     [ /* Job[] */ ],
  "courses":  [ /* CatalogItem[] */ ],
  "lectures": [ /* CatalogItem[] */ ],
  "ontop":    [ /* CatalogItem[] */ ]
}

// POST body
{ "kind": "job", "id": "j1" }     // → 201, or 200 if already favorited (idempotent)
Returning the full objects, not just IDs, lets the Favorites screen render in one request instead of N+1 lookups.

10.5 Calendar tasks
Backs app/(tabs)/calendar.tsx and components/MiniCalendar.tsx.

GET /tasks?from=2026-08-17&to=2026-08-23
Param	Notes
from, to	Inclusive local dates (YYYY-MM-DD), resolved using X-Timezone
unread	true to return only unread — backs the All/Unread pills
{
  "data": [
    {
      "id": "k1",
      "title": "Interface Design",
      "description": "Wireframe the onboarding flow and review the component inventory.",
      "startsAt": "2026-08-19T09:00:00+02:00",
      "endsAt": "2026-08-19T12:30:00+02:00",
      "localDate": "2026-08-19",
      "taskCount": 1,
      "mode": "Online",
      "unread": true,
      "accent": "periwinkle",
      "illustration": { "primary": "vector-1", "secondary": "vector-5" }
    }
  ],
  "datesWithTasks": ["2026-08-17", "2026-08-19", "2026-08-21"]
}
datesWithTasks is required. MiniCalendar renders a dot under every day that has tasks; without this it would need a request per visible week just to know where to put dots. Return the dates with tasks across a window generous enough to cover a few weeks either side of the requested range.

PATCH /tasks/{id} — { "unread": false } when the user opens a task.

10.6 Jobs
Backs app/(tabs)/jobs.tsx.

GET /jobs?q=designer&type=Hybrid&type=Remotely&level=Senior&limit=20&cursor=…
Param	Notes
q	Matches title, company, location, description
type	Repeatable. See §12
level	Repeatable
sort	postedAt:desc (default), salaryMin:desc
{
  "data": [
    {
      "id": "j2",
      "title": "QA Engineer",
      "company": { "name": "Apple", "logoUrl": null, "logoIcon": "logo-apple" },
      "location": "New York, USA",
      "description": "Our company is looking for a professional QA Engineer…",
      "type": "Hybrid",
      "level": "Middle+",
      "salary": { "min": 95000, "max": 130000, "currency": "USD", "period": "year" },
      "postedAt": "2026-08-15T09:00:00+02:00",
      "accent": "amber",
      "applied": false
    }
  ],
  "page": { "nextCursor": null, "hasMore": false }
}
On company.logoIcon: the client can render either a bitmap or an Ionicons glyph (components/JobCard.tsx). Prefer logoIcon for brands the icon set already covers (logo-apple, logo-google, logo-amazon…) — it avoids hosting brand artwork and sidesteps trademark-usage questions. Send logoUrl for everyone else. If both are present the client prefers logoIcon.

GET /jobs/{id} — single job.

POST /jobs/{id}/apply — backs the apply arrow on the job card.

{ "coverLetter": "optional string", "useStoredCv": true }
// → 201 { "applicationId": "app_…", "status": "submitted", "submittedAt": "…" }
Requires Idempotency-Key.
409 already_applied if the user already applied.
Rate limited by the apply bucket.
GET /applications — the user's applications. Not yet built in the app; include it so the screen can be added without an API change.

10.7 Notifications
Backs app/notifications.tsx and the unread badges on Home and Profile.

GET    /notifications?unread=true&limit=20&cursor=…
PATCH  /notifications/{id}          { "read": true }
POST   /notifications/read-all      → 204
DELETE /notifications/{id}          → 204
DELETE /notifications               → 204   (clear all)
{
  "data": [
    {
      "id": "1",
      "body": "Hi, Bertrand! Just a reminder that you have one unfinished lecture…",
      "type": "reminder",
      "read": false,
      "createdAt": "2026-08-19T09:58:00+02:00",
      "target": { "kind": "catalog", "id": "l1" }
    }
  ],
  "unreadCount": 3,
  "page": { "nextCursor": null, "hasMore": false }
}
unreadCount must be in every response — Home and Profile show a badge without loading the list.
target is optional and lets a notification deep-link into the app. kind is one of catalog / job / task / none.
⚠ The client field is currently named notifications (a string on each item), which is a naming accident in the demo data. The API should use body; rename in constants/index.ts when wiring.

10.8 Portfolio, reviews, analytics
Back the three tabs in app/(tabs)/profile.tsx.

GET /me/portfolio    → { "data": [ { "id", "title", "category", "year", "imageUrl", "accent" } ] }
GET /me/reviews      → { "data": [ { "id", "author", "role", "rating", "text", "createdAt" } ],
                         "summary": { "average": 4.8, "count": 4 } }
GET /me/analytics?range=7d
// analytics — backs components/AnalyticsChart.tsx
{
  "range": "7d",
  "series": [ { "date": "2026-08-13", "views": 45 }, { "date": "2026-08-14", "views": 78 } ],
  "totals": { "views": 494, "changePercent": 55 }
}
range accepts 7d / 10d / 30d — matching the chart's range buttons. Return one point per day; the client handles the axis labelling.

summary.average and summary.count avoid the client computing an average over a paginated subset, which would be wrong.

10.9 Settings menu
The rows in app/settings.tsx are currently hardcoded. If they should be server-driven (useful for feature-flagging Payment, say):

GET /settings/menu
→ { "data": [ { "id": "1", "title": "Edit profile", "icon": "person-outline", "route": "/settings/profile", "enabled": true } ] }
Optional. If the menu stays static, skip this endpoint.

11. Data model reference
TypeScript mirroring what the client expects after the recommended changes in §13. These can be copied into a shared package.

type Accent =
  | 'lime' | 'limeSoft' | 'lilac' | 'purple' | 'periwinkle'
  | 'amber' | 'gold' | 'coral' | 'ember';

type CatalogKind = 'course' | 'lecture' | 'ontop';
type Level = 'Beginner' | 'Intermediate' | 'Advanced';

interface CatalogItem {
  id: string;
  kind: CatalogKind;
  title: string;
  imageUrl: string;
  price: { amount: number; currency: string };   // was "800$"
  durationMinutes: number;                        // was "147 Hours"
  rating: number;                                 // was "4.7"
  studentCount: number;                           // was "10k"
  accent: Accent;                                 // was backgroundColor: "#D2FF1F"
  category: string;
  level: Level;
  description: string;
  lessons: Lesson[];
}

interface Lesson {
  id: string;
  title: string;
  durationMinutes: number;                        // was "2h 10m"
  done: boolean;
}

type TaskMode = 'Online' | 'In person';

interface Task {
  id: string;
  title: string;
  description: string;
  startsAt: string;        // ISO 8601 with offset
  endsAt: string;
  localDate: string;       // YYYY-MM-DD in the user's timezone
  taskCount: number;
  mode: TaskMode;
  unread: boolean;
  accent: Accent;
  illustration: { primary: string; secondary: string };
}

type JobType  = 'Full-time' | 'Hybrid' | 'Remotely' | 'Part-time' | 'Contract';
type JobLevel = 'Junior' | 'Middle' | 'Middle+' | 'Senior';

interface Job {
  id: string;
  title: string;
  company: { name: string; logoUrl: string | null; logoIcon: string | null };
  location: string;
  description: string;
  type: JobType;
  level: JobLevel;
  salary: { min: number; max: number; currency: string; period: 'year' | 'month' | 'day' | 'hour' };
  postedAt: string;
  accent: Accent;
  applied: boolean;
}

type NotificationType = 'reminder' | 'message' | 'award' | 'job' | 'system';

interface AppNotification {
  id: string;
  body: string;
  type: NotificationType;
  read: boolean;
  createdAt: string;
  target?: { kind: 'catalog' | 'job' | 'task'; id: string };
}

interface User {
  id: string;
  name: string;
  firstName: string;
  title: string;
  avatarUrl: string;
  email: string;
  stats: { rating: number; coursesCompleted: number; hoursLearned: number };
  cv: { fileName: string; url: string; views: number; updatedAt: string } | null;
  preferences: { pushEnabled: boolean; emailDigestEnabled: boolean };
}
12. Enums — must match exactly
These strings are rendered verbatim as filter pills and chips. A mismatch shows up as a filter that silently matches nothing.

Enum	Values	Rendered by
CatalogKind	course, lecture, ontop	Section keys, favorites namespacing
Level	Beginner, Intermediate, Advanced	sectionCard.tsx, details/[id].tsx
JobType	Full-time, Hybrid, Remotely, Part-time, Contract	jobs.tsx filter pills
JobLevel	Junior, Middle, Middle+, Senior	jobs.tsx filter pills
TaskMode	Online, In person	calendar.tsx card footer
NotificationType	reminder, message, award, job, system	Icon per row in notifications.tsx
Accent	see §11	Mapped to hex via constants/theme.ts
Note the capitalisation and the + in Middle+. Remotely (not Remote) is what the client's pill list uses.

Forward compatibility: the client must ignore enum values it does not recognise rather than crashing. The backend should still treat adding a value as a minor breaking change and coordinate it.

13. Field shape recommendations
These are places where the current client shape would be wrong for an API. Each needs a matching change in constants/index.ts when the app is wired up.

Field	Current (client)	Should be	Why
backgroundColor	"#D2FF1F"	accent: "lime"	Hex from the backend hard-codes design into data. A token maps through constants/theme.ts and survives a re-theme or a light mode.
typeColor, levelColor, typeBackgroundColor, levelBackgroundColor	hex per job	drop entirely	Pure presentation, derivable from level. The client already has levelPalette.
price	"800$"	{ amount: 800, currency: "USD" }	Cannot localise, sort or convert a string. Also "800$" is the wrong order for most locales.
duration	"147 Hours"	durationMinutes: 8820	Sortable, formattable, localisable.
students	"10k"	studentCount: 10000	"10k" cannot be compared or summed.
rating	"4.7"	4.7 (number)	
posted	"2 days ago"	postedAt: ISO	Relative strings go stale in a cached response and cannot be localised.
time (task)	"09:00-12:30"	startsAt / endsAt ISO	Needed for reminders, sorting, and correct timezone handling.
tasks (task)	"1" (string)	taskCount: 1	
notifications (field name)	notifications	body	The current name is a demo-data accident.
logo	bundled require()	logoUrl + logoIcon	The client cannot require() a remote asset.
image	bundled require()	imageUrl	Same.
Image URLs must be absolute HTTPS, and should be content-hashed so they can be cached immutably. Send a single URL — the client uses expo-image, which handles sizing. If you want to serve responsive variants, use a query param convention (?w=280) rather than an array of sizes.

14. File uploads
Two uploads: CV (PDF) and avatar (image). Both use presigned direct-to-storage uploads rather than proxying bytes through the API.

POST /me/cv/upload-url
{ "fileName": "CV_Bertrand.pdf", "contentType": "application/pdf", "sizeBytes": 284120 }

→ 200
{
  "uploadUrl": "https://storage.…/…?X-Amz-Signature=…",
  "method": "PUT",
  "headers": { "Content-Type": "application/pdf" },
  "assetId": "asset_01H…",
  "expiresIn": 900
}
The client PUTs the bytes to uploadUrl, then confirms:

POST /me/cv    { "assetId": "asset_01H…" }   → 200, full User
Constraint	CV	Avatar
Max size	10 MB	5 MB
Types	application/pdf	image/jpeg, image/png, image/webp
Validation	Verify the magic bytes server-side, not just Content-Type	Same, plus re-encode to strip EXIF
Re-encoding avatars server-side matters — EXIF can carry GPS coordinates from the original photo.

15. Push notifications
The app uses Expo, so push goes through Expo's service unless you build bare.

POST /me/devices
{ "expoPushToken": "ExponentPushToken[…]", "platform": "android", "appVersion": "1.0.0" }
→ 201

DELETE /me/devices/{token}   → 204   (on logout)
Register after login and on every app start (tokens rotate).
Honour preferences.pushEnabled from PATCH /me — check it server-side before sending, not just in the UI.
Include a target in the payload matching §10.7 so tapping a push deep-links correctly.
Delete the device row on DeviceNotRegistered from Expo's receipt API, or the token list rots.
16. Security requirements
TLS 1.2+ only. HSTS with a long max-age on the API domain.
Argon2id for password hashing (or bcrypt cost ≥ 12 if Argon2 is unavailable).
Never log Authorization headers, refresh tokens, or request bodies for auth endpoints.
Authorisation on every object. GET /catalog/{id} is public-ish; GET /me/**, favorites, tasks and applications must be scoped to the authenticated user. Check ownership on the object, not just the presence of a token — the most common bug in an API shaped like this is an IDOR on /tasks/{id}.
CORS: the mobile app does not need it, but app.json has "web": { "output": "static" }, so if the web build is deployed, allowlist that exact origin. Never * with credentials.
No secrets in the client. EXPO_PUBLIC_* variables are embedded in the bundle and are readable by anyone with the APK. Social login uses public client IDs only; token exchange happens server-side.
Account deletion — DELETE /me returning 202 with an async purge, for store compliance. Both Apple and Google require in-app account deletion.
17. Wiring the client
Environment
# .env
EXPO_PUBLIC_API_URL=https://api.careerspace.app/v1
EXPO_PUBLIC_ variables are inlined at build time and are not secret.

Suggested structure
lib/
  api/
    client.ts      # fetch wrapper: auth header, refresh-on-401, retry/backoff, X-Request-Id
    auth.ts        # login, register, social, refresh, logout
    catalog.ts     # sections, search, item, lesson progress
    jobs.ts
    tasks.ts
    favorites.ts
    notifications.ts
    me.ts
    types.ts       # the interfaces from §11
context/
  AuthContext.tsx  # sits beside the existing FavoritesContext
Migration path
The app currently imports data directly from constants/index.ts. Suggested order:

Add lib/api/client.ts and AuthContext; wire sign-in / sign-up first — that proves auth, errors and refresh end to end on the two screens that already have validation and error states.
Move constants/index.ts exports behind hooks (useCatalogSections(), useJobs(filters), …) returning { data, isLoading, error }, initially backed by the existing constants. Screens change once, then the hook body swaps to fetch.
Replace FavoritesContext's in-memory Set with optimistic writes against /favorites — the current toggleFavorite is already the right shape for an optimistic update with rollback.
Do the field-shape migrations from §13 at the same time as each hook, so the formatting helpers land in one place.
Consider TanStack Query for caching, stale-while-revalidate and retry — it maps cleanly onto §8 and removes most of the hand-rolled loading state.

Error handling contract
The client expects to distinguish:

class ApiError extends Error {
  code: string;                        // error.code
  status: number;
  fields?: Record<string, string>;     // error.fields — drop straight into form state
  requestId?: string;                  // surface in a "contact support" flow
}
18. Decisions still needed
Flagging these rather than assuming — each changes the API shape.

Are courses purchased? price is displayed everywhere but there is no checkout flow, no owned flag and no payments integration. If purchasing is real, this needs an entire payments section (and Apple/Google take a cut of digital goods bought in-app — that constrains the design significantly).
What is "On Top"? Editorially curated, algorithmic, or promoted/paid placement? It determines whether it is a static section or a personalised feed.
Who creates tasks? The calendar is read-only in the app. If users can add tasks, this needs POST/PATCH/DELETE /tasks and a conflict model.
Is Reviews about the user, or about courses? Currently reviews of the user from mentors, which implies a mentor role and a review-writing flow that does not exist yet.
Multi-tenant / organisations? "Sky", "Lsn Hayni" are employers. If employers get logins to post jobs, that is a second app surface and a different authorisation model.
Homework — details/[id].tsx has a "Home work" row that goes nowhere. Submissions need an upload + grading model if it is real.
Generated against the app at commit-time state: 5 tabs, 4 stack screens, 18 catalog items, 12 jobs, 16 tasks. See constants/index.ts for the current fixture data that these endpoints should replace.