# Project Report — GitHub Profile Analyzer

## 1. Overview

The GitHub Profile Analyzer is a full-stack developer insights platform. A user enters a public GitHub username and receives a live analysis of:

- profile completeness and account age,
- repository portfolio composition,
- stars, forks, maintenance, and recency,
- language distribution by bytes and by repository count,
- recent public activity from GitHub's public events feed,
- a transparent 0–100 GitHub Activity Score,
- evidence-backed insights,
- side-by-side comparison with another developer,
- PDF and CSV exports.

The application is designed around one principle: **show what the data actually says, and be explicit about what it cannot say**. No profile data is seeded, mocked, or estimated in production. Empty or incomplete GitHub responses are surfaced as unavailable rather than converted into fabricated activity.

> The GitHub Activity Score measures public activity signals. It is not a skill, quality, seniority, or employability rating.

---

## 2. Problem statement

Public GitHub profiles contain a lot of raw data but little interpretation. A visitor can see repository counts and stars, but answering simple questions is slow:

- Which languages actually dominate the code, by bytes rather than by repository count?
- Is the account maintained, or are most repositories abandoned?
- What has the developer done publicly in the last 30 days?
- How do two profiles compare on the same measures?
- Which conclusions are supported by the public feed, and which are not?

Existing "GitHub score" tools often hide their formula or reward raw repository count. This project instead provides:

1. A **documented, reproducible score** with component-level evidence.
2. **Confidence labels** when source data is partial.
3. Explicit **limitations** in every relevant API response and UI section.
4. **Separate byte-share and repository-share** language metrics, because they answer different questions.
5. No fabricated contribution calendars or estimated private activity.

---

## 3. Scope and module mapping

| Module | Requirement | Implementation |
| --- | --- | --- |
| 1 | Landing page | `frontend/src/pages/Home.tsx` with hero, search, feature explanation, score methodology summary |
| 2 | Search | `SearchForm` with Zod validation, GitHub username normalization, route navigation, recent-search context |
| 3 | Profile dashboard | `pages/Dashboard.tsx`, `ProfileOverviewCard`, `DashboardSkeleton` |
| 4 | Repositories | `pages/Repositories.tsx`, `RepoCard`, `RepoFilters`, server-side filtering/sorting/pagination |
| 5 | Languages | `pages/Languages.tsx`, `LanguageDonut`, `LanguageBar`; byte share and repository share kept separate |
| 6 | Public activity | `pages/Activity.tsx`, `ActivityTimeline`, `ActivityChart`, `EventTypeChart`; explicit public-feed limitations |
| 7 | Top repositories | Dashboard/analytics sections for top-by-stars and top-by-engagement |
| 8 | Score | `ScorePanel`, `ScoreGauge`; component evidence, grade, band, confidence, methodology |
| 9 | Insights | `InsightsList`; generated server-side from the actual analysis |
| 10 | Comparison | `pages/Compare.tsx`, `CompareBar`; two users analyzed in parallel with distinct-username validation |
| 11 | Optional accounts | Register/login/logout, JWT httpOnly cookie, bcrypt, protected routes |
| 12 | Saved profiles and history | `pages/SavedProfiles.tsx`, `pages/Settings.tsx`; MongoDB models and account endpoints |
| 13 | Exports and sharing | PDF/CSV endpoints, `ReportActions`, copy-link/print support |
| 14 | Responsive UX | Tailwind responsive layouts, light/dark theme, skeletons, empty/error states, toasts |

---

## 4. Architecture

```text
┌──────────────────────────────┐
│ Browser                      │
│ React + Vite + TanStack Query│
│ Tailwind, Recharts, Sonner   │
└──────────────┬───────────────┘
               │ HTTPS / JSON, httpOnly cookie
               ▼
┌──────────────────────────────┐
│ Express API (TypeScript)     │
│ Helmet, CORS, rate limits    │
│ Zod validation, sanitization │
│ Controllers → Services       │
└───────┬──────────────┬───────┘
        │              │
        │              └──────────────► MongoDB / Mongoose
        │                               users, saved profiles, history
        ▼
┌──────────────────────────────┐
│ GitHub REST API              │
│ profile, repos, languages,   │
│ public events                │
└──────────────────────────────┘
```

### Request flow for an analysis

1. The frontend calls `GET /api/github/:username/dashboard`.
2. The controller validates the username and calls `analyzeUser`.
3. `GithubService` fetches the profile, up to three repository pages, and public events concurrently.
4. Repository languages are fetched for up to 40 relevant original, non-archived repositories (12 without a GitHub token, to conserve the shared quota) with bounded concurrency.
5. `analytics.service.ts` computes repository summary, language distribution, activity analysis, and score input.
6. `scoring.service.ts` produces the 0–100 score with evidence and confidence.
7. Insights and limitations are generated from the same result.
8. The bundle is returned as JSON. Dashboard sub-pages reuse the cached GitHub data.
9. PDF/CSV endpoints reuse the same analysis bundle.

### Caching and upstream protection

- In-process TTL cache: profile 5 min, repositories 5 min, languages 60 min, events 2 min. With `REDIS_URL` set, a hybrid store writes through to Redis (shared across instances/restarts) and reads through on memory misses, falling back to memory on any Redis failure.
- ETag revalidation with `If-None-Match` for GitHub GETs.
- Single-flight de-duplication: concurrent identical requests share one upstream promise.
- Retries for transient network/5xx failures (up to 3 attempts).
- Repository pagination stops gracefully after the first page if later pages fail.
- Language failures degrade to partial data with warnings instead of failing the whole dashboard.
- Events failure degrades gracefully with `eventWarning`; the dashboard still loads.

---

## 5. Analytics and scoring design

### 5.1 Repository summary

Computed from the fetched repositories:

- total, originals, forks, archived,
- active in last 30 / 90 / 180 days,
- original active ratio,
- total stars, forks, open issues, size,
- average stars/forks per original repository,
- most-starred, most-forked, and most-recently-updated repositories.

### 5.2 Language distribution

Built from GitHub's per-repository language byte maps:

- **Byte share**: `language bytes / total bytes` — how much code volume the language represents.
- **Repository share**: `repositories containing language / analyzed repositories` — how broadly the language is used.
- Normalized entropy (0–100) describes spread across languages, not expertise.
- Up to 40 relevant original, non-archived repositories are sampled (12 without a GitHub token); partial results are marked.

### 5.3 Public activity

`analyzeActivity` counts only what the public events feed returns:

- events by type, pushes, pull requests, issues, repository creations, stars given, forks, releases,
- commits pushed in the last 30 days from `PushEvent` payloads,
- distinct active days in the last 30 and 90 days,
- events in the last 7 days,
- last event timestamp,
- 30-day daily series for charts,
- methodology note and limitations.

The UI never extrapolates this into a contribution calendar.

### 5.4 GitHub Activity Score

Formula (each component capped):

```text
stars              = min(1, log10(1 + totalStars) / log10(301)) * 20
forks              = min(1, log10(1 + totalForks) / log10(101)) * 10
repositoryActivity = min(1, log10(1 + originals) / log10(41)) * 15
                   + min(commitsPushed30d / 25, 1) * 5
maintenance        = originalActiveRatio180d * 12 + (1 - archivedRatio) * 3
languageDiversity  = min(distinctLanguages / 7, 1) * 15
recentActivity     = min(activeDays30d / 10, 1) * 20
score              = round(clamp(sum, 0, 100))
```

Grades: `Excellent` 85–100, `Strong` 70–84, `Moderate` 50–69, `Developing` 30–49, `Early` 0–29.

Design properties:

- Repository volume alone contributes at most 15 points.
- Stars/forks are log-scaled to require genuine traction.
- Forked repositories are excluded from originality-sensitive components.
- Archived repositories reduce maintenance.
- The score is zero with `insufficient` confidence when there is no public repository or event data.
- Confidence drops to `medium` when the events feed is empty or language data is partial.

### 5.5 Insights

Insights are generated from the actual analysis result, not hardcoded. Examples:

- primary language share,
- most-starred repository,
- portfolio composition,
- average popularity per original repository,
- language diversity level,
- maintenance signal,
- recent activity availability,
- account age and repository-per-year rate,
- strongest and weakest score signals,
- follower context (deliberately excluded from the score).

Missing activity produces a **caution** insight stating that no activity has been inferred or fabricated.

---

## 6. Security design

| Area | Approach |
| --- | --- |
| Passwords | bcryptjs, 12 rounds; password hash excluded from queries by default |
| Sessions | JWT `gpa_session` httpOnly cookie, 7-day expiry, SameSite=Lax in dev, SameSite=None + Secure in production |
| Token handling | Bearer tokens accepted for API clients; tokens never returned in JSON |
| Validation | Zod schemas for params, query, and body; strict objects reject unknown fields |
| NoSQL injection | Recursive removal of `$` and dotted keys from body and params |
| Headers | Helmet |
| CORS | Explicit allowlist from `FRONTEND_URL`; credentials enabled |
| Rate limits | Global 600/15 min, analysis 40/min, auth 20/15 min, reports 30/15 min |
| Errors | Centralized handler with stable codes; stack traces only outside production |
| Logging | Pino with redaction of authorization headers, cookies, passwords, and password hashes |
| CSV safety | Formula injection neutralized and fields quoted correctly |
| Secrets | Environment variables only; `.env` ignored by Git |

---

## 7. Frontend design

- **Routing**: React Router with lazy-loaded pages, protected account routes, and a custom 404.
- **Data fetching**: TanStack Query with shared query keys and cached dashboard data.
- **Forms**: React Hook Form + Zod with inline validation and accessible error messages.
- **UI primitives**: Hand-built shadcn-style button, card, input, textarea, label, badge, tabs, select, skeleton, spinner, empty/error state, pagination, score gauge, stat card, copy button, avatar, and theme toggle.
- **Charts**: Recharts donut/bar/area/event charts with responsive containers and accessible labels.
- **Theme**: Light/dark tokens in CSS variables, persisted preference, no flash-of-wrong-theme in `index.html`.
- **States**: Loading skeletons, empty states with actions, retryable error states, and toast feedback.
- **Print**: Print styles for clean profile/report printing.
- **Accessibility**: Labels, focus styles, semantic landmarks, keyboard-friendly controls, `aria-label` on gauges and charts where appropriate.

---

## 8. Testing and verification

### 8.1 Automated tests

**Backend — 134 tests / 14 files**

- `scoring.test.ts` — log scaling, caps, confidence, repository-volume resistance, fork exclusion.
- `analytics.test.ts` — account age, completeness, totals, language distribution, repository summary, activity analysis, insights, full analytics build.
- `validators.test.ts` — username, repository query, comparison, saved profile, history id, password, auth schemas.
- `github.service.test.ts` — caching, single-flight, 404 mapping, retries, rate limits, pagination, language sampling, partial failures, rate-limit check.
- `utils.test.ts` — TTL cache, API error factories, mappers.
- `report.test.ts` — CSV header/rows/quoting/formula neutralization; PDF magic bytes and empty-data rendering.
- `database-unavailable.test.ts` — health, redirects, 404s, validation, auth requirements, `503 DATABASE_UNAVAILABLE`.
- `auth.integration.test.ts` — real MongoDB via `mongodb-memory-server`: registration, duplicate protection, bcrypt storage, login, cookies, logout, profile update, password change, saved profiles, history, database health.
- `cache-store.test.ts` — in-memory async store, Redis write-through/read-through with a fake client, Redis-outage fallback, clear semantics.
- `graphql.test.ts` — contributions mapping (calendar active-day sums), token-gated availability, request shape, graceful degradation.
- `github-oauth.test.ts` — authorize URL, signed state round-trip/tampering, token exchange, verified-email identity selection.
- `github-oauth.integration.test.ts` — GitHub identity creation, repeat sign-in, verified-email linking, password-change guard for OAuth-only accounts.
- `organization.test.ts` — organization profile assertion, `/orgs/:org` + members endpoints, 404 mapping.
- `snapshots.test.ts` — snapshot id generation, immutability (mutating returned data never affects the stored copy), API validation.

**Frontend — 31 tests / 3 files**

- Formatting, username validation, language colors, timestamps, pluralization.
- Search form validation/routing.
- Score gauge, empty state, and badge rendering.
- `i18n.test.tsx` — locale key parity, empty-value checks, interpolation, provider switching + persistence.

**E2E — 8 Playwright browser tests (`e2e/app.spec.ts`)**

- Home validation, dashboard render + snapshot creation, organization search → dashboard with members, frozen snapshot page, language switching, compare page, 404 page, and a real backend health check. Browser API calls are fixture-mocked for determinism; the servers and UI are real.

### 8.2 Build verification

```bash
npm run typecheck   # backend + frontend pass
npm run build       # backend tsc + frontend Vite production build pass
npm test            # backend (134) + frontend (31) suites pass
npm run test:e2e    # 8 Playwright browser tests pass (boots dev servers)
npm audit           # 0 vulnerabilities across the dependency tree
```

The frontend production build code-splits route pages and UI dependencies. A chunk-size warning may appear for the shared vendor bundle; it does not block deployment.

### 8.3 Browser and accessibility verification

Critical journeys were exercised in a real Chromium session against the running dev stack:

- landing search → `/u/torvalds`,
- profile overview with live GitHub data,
- repository filters and pagination,
- language byte/repository charts,
- public activity page,
- two-user comparison → normalized metric breakdown,
- protected route redirect to `/login`,
- auth failure surfaced as an explicit database-unavailable message,
- custom 404 route.

Lighthouse on the home, profile, repositories, languages, activity, compare, login, and 404 pages reported **100 Accessibility, 100 Best Practices, 100 SEO** in both light and dark themes, after fixing contrast ratios, definition-list markup, heading order, decorative chart semantics, accessible-name mismatches, and serving `robots.txt`.

### 8.4 Live API verification

Run against the local API and live GitHub REST API:

- `GET /api/health` returned `200` with `database: "disconnected"` when no MongoDB was configured.
- `GET /api/github/octocat/dashboard` returned live profile, repository, language, activity, score, insight, and limitation data in about 1.5 seconds (cold, unauthenticated GitHub request).
- Repository pagination, sorting, language bytes, and activity endpoints returned consistent cached data.
- `GET /api/github/compare?user1=octocat&user2=torvalds` returned both live analyses.
- PDF download returned `application/pdf` with `%PDF` magic bytes; CSV returned `text/csv` with a BOM, header row, and repository rows.
- Invalid usernames, invalid sort values, same-user comparison, unknown routes, and missing auth returned structured errors.
- A nonexistent GitHub user returned `404 GITHUB_USER_NOT_FOUND`.
- Login/register with MongoDB disconnected returned `503 DATABASE_UNAVAILABLE`.
- Malformed JSON returned `400 INVALID_JSON`.

Scores and activity counts are live and change over time; the verification focused on endpoint behavior and data integrity, not on freezing volatile values.

---

## 9. Limitations

1. GitHub's public events API is a recent, limited feed (at most 300 events, typically about 90 days). It is not a full contribution graph.
2. Private repository activity is invisible.
3. Analysis covers at most 300 recently updated public repositories and up to 40 language samples (12 without a GitHub token).
4. Language byte counts include vendored, generated, and documentation files as reported by GitHub.
5. Stars and forks are cumulative and influenced by non-code factors.
6. Accounts and history require MongoDB; without it those endpoints return `503`.
7. Unauthenticated GitHub access is limited to roughly 60 requests per hour.
8. The score is a public-signal summary, not an objective developer rating.
9. Snapshots persist in MongoDB when connected; without a database they live in process memory and are lost on restart (the API reports `persistent: false`).
10. GraphQL contributions cover roughly the last year visible to the configured token and require `GITHUB_TOKEN`.

---

## 10. Completed extensions (formerly future work)

All items previously listed as future work are now implemented:

- **OAuth sign-in with GitHub** — optional, config-gated (`GITHUB_OAUTH_CLIENT_ID/SECRET`). Signed short-lived `state` (JWT + httpOnly cookie), code exchange, primary verified-email selection, account creation/linking by GitHub id or verified email. OAuth-only accounts have no local password; password change is rejected with guidance. The UI button appears only when `GET /api/auth/github/status` reports configured.
- **Persistent Redis cache** — `createCacheStore` selects a Redis write-through/read-through hybrid cache when `REDIS_URL` is set (memory-first, Redis on miss, registry-tracked clear), and silently falls back to memory when Redis is unreachable. ETag revalidation against GitHub continues to apply.
- **GraphQL contribution analysis** — `contributionsCollection` totals (commits, issues, PRs, reviews) and calendar totals/active days. Requires `GITHUB_TOKEN`; otherwise returns `available: false` with an explicit reason — never fabricated zeros. Disable with `GITHUB_GRAPHQL_ENABLED=false`.
- **Organization/team dashboards** — `/org` + `/org/:org` UI and `/api/github/orgs/:org/dashboard|members` endpoints reusing the user analysis pipeline with organization type validation and public-member loading (degrades with a warning).
- **Shareable immutable snapshots** — `POST /api/snapshots` freezes the dashboard payload under a random 32-hex id with its generation timestamp; `GET /api/snapshots/:id` serves deep copies so stored data can never be mutated through the API. Persisted in MongoDB when connected; process-local memory fallback otherwise (response reports `persistent`).
- **Internationalization** — lightweight typed i18n (EN/ES/HI) covering navigation, landing page, auth pages, footer, and organization/snapshot headings, with browser-language detection, `localStorage` persistence, and a navbar switcher. Locale parity is enforced by unit tests. Detailed analytics prose remains English.
- **End-to-end browser tests** — Playwright suite (8 tests) wired into CI after installing Chromium.

Remaining deployment step (not code): the repository is published at <https://github.com/VaishnaviNayak2023/CommitScope.git> and GitHub Actions CI (including Playwright E2E) passes on `main`. The app is deployed live — frontend at <https://commitscope-web.vercel.app> (Vercel project `commitscope-web`) and backend at <https://commitscope-api.onrender.com> (Render service `commitscope-api`), verified end-to-end (bundle API URL, CORS, health). Still optional, requiring the account holder's own credentials entered in provider dashboards: a MongoDB Atlas `MONGODB_URI` (accounts + persistent snapshots), a `GITHUB_TOKEN` (higher GitHub quota — without it the shared unauthenticated limit can return `429 GITHUB_RATE_LIMITED` — and GraphQL contributions), `REDIS_URL`, and GitHub OAuth App secrets. See `DEPLOYMENT.md` §14.

---

## 11. Conclusion

The project delivers a complete, deployable, full-stack profile analysis platform with live data, transparent scoring, honest limitations, optional accounts, exports, automated tests, and production-oriented security. The emphasis is not on producing a flattering number, but on making every number explainable and every gap visible.
