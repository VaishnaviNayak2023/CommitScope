# API Documentation — GitHub Profile Analyzer

Base URL (local): `http://localhost:4000/api`

All responses are JSON except PDF and CSV downloads.

> Public analysis endpoints read live data from the GitHub REST API. Responses can vary as GitHub data changes. Account endpoints require MongoDB.

---

## 1. Response conventions

### Success

```json
{
  "success": true,
  "data": { },
  "meta": { }
}
```

`meta` is optional and is used for pagination, cache/analysis metadata, and generation timestamps.

### Error

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed.",
    "details": [{ "path": "username", "message": "..." }]
  }
}
```

`details` is optional and is usually an array of field-level validation issues.

### Common status codes

| Status | Meaning |
| ---: | --- |
| 200 | Success |
| 201 | Resource created |
| 307 | Redirect (`/health` → `/api/health`) |
| 400 | Invalid input, malformed JSON, or invalid identifier |
| 401 | Missing/invalid session or invalid credentials |
| 403 | Forbidden |
| 404 | Route, user, saved profile, or history entry not found |
| 409 | Duplicate account |
| 429 | Application or GitHub rate limit |
| 502 | GitHub upstream failure |
| 503 | Account features unavailable because MongoDB is disconnected |
| 504 | GitHub timeout |

### Error codes

`VALIDATION_ERROR`, `INVALID_JSON`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `BAD_REQUEST`, `RATE_LIMITED`, `ROUTE_NOT_FOUND`, `INVALID_IDENTIFIER`, `DATABASE_VALIDATION_ERROR`, `DUPLICATE_RESOURCE`, `DATABASE_UNAVAILABLE`, `SERVICE_UNAVAILABLE`, `INTERNAL_ERROR`.

GitHub-specific codes: `GITHUB_USER_NOT_FOUND`, `GITHUB_NOT_FOUND`, `GITHUB_RATE_LIMITED`, `GITHUB_TIMEOUT`, `GITHUB_UNREACHABLE`, `GITHUB_AUTH_FAILED`, `GITHUB_FORBIDDEN`, `GITHUB_INVALID_REQUEST`, `GITHUB_UPSTREAM_ERROR`, `GITHUB_ERROR`.

### Rate limits

| Scope | Limit |
| --- | --- |
| Global per IP | 600 requests / 15 minutes |
| GitHub analysis endpoints | 40 requests / minute |
| Auth endpoints | 20 requests / 15 minutes |
| Report downloads | 30 requests / 15 minutes |

Rate limiting is disabled in `NODE_ENV=test`. GitHub's own limits still apply upstream.

---

## 2. Health

### `GET /api/health`

Returns API status and whether optional integrations are configured.

**Response 200**

```json
{
  "success": true,
  "data": {
    "status": "ok",
    "uptimeSeconds": 123,
    "environment": "development",
    "database": "disconnected",
    "githubTokenConfigured": false,
    "githubOauthConfigured": false,
    "graphqlEnabled": false,
    "cache": { "backend": "memory", "redisConnected": false },
    "version": "1.0.0",
    "timestamp": "2026-12-14T03:50:37.143Z"
  }
}
```

`database` is `connected` or `disconnected`. Public analysis works while disconnected; account endpoints return `503`.

`GET /health` redirects with `307` to `/api/health`.

---

## 3. GitHub analysis

All endpoints below are public. `GET /api/github/:username/dashboard` also accepts an optional session cookie or Bearer token and records search history for authenticated users.

### Username rules

- 1–39 characters.
- Letters, digits, and single hyphens.
- Cannot start or end with a hyphen.
- Normalized to lowercase.

Invalid usernames return `400 VALIDATION_ERROR`.

### 3.1 `GET /api/github/:username/dashboard`

Main dashboard bundle used by the profile page.

**Response 200**

```json
{
  "success": true,
  "data": {
    "profile": {
      "login": "octocat",
      "id": 583231,
      "name": "The Octocat",
      "avatarUrl": "https://avatars.githubusercontent.com/u/583231?v=4",
      "bio": "...",
      "location": "San Francisco",
      "company": "@github",
      "blog": "https://github.blog",
      "twitterUsername": null,
      "htmlUrl": "https://github.com/octocat",
      "publicRepos": 8,
      "publicGists": 8,
      "followers": 18000,
      "following": 9,
      "createdAt": "2011-01-25T18:44:36Z",
      "updatedAt": "2026-01-01T00:00:00Z",
      "accountAge": {
        "createdAt": "2011-01-25T18:44:36Z",
        "totalDays": 5800,
        "years": 15,
        "months": 10,
        "days": 19,
        "label": "15 years, 10 months"
      },
      "completeness": {
        "percentage": 86,
        "filled": 6,
        "total": 7,
        "missing": ["Social handle"]
      }
    },
    "statistics": {
      "followers": 18000,
      "following": 9,
      "publicRepos": 8,
      "total": 8,
      "originals": 6,
      "forks": 2,
      "archived": 0,
      "activeLast30Days": 1,
      "activeLast90Days": 2,
      "updatedLast180Days": 3,
      "originalActiveRatio": 0.333,
      "totalStars": 22948,
      "totalForks": 172000,
      "totalOpenIssues": 300,
      "totalSizeKb": 5000,
      "averageStarsPerOriginal": 3824.67,
      "averageForksPerOriginal": 28666.67,
      "mostStarred": { },
      "mostForked": { },
      "recentlyUpdated": { }
    },
    "score": { },
    "insights": [],
    "languages": { },
    "activity": { },
    "topRepositories": [],
    "recentRepositories": [],
    "limitations": [],
    "generatedAt": "2026-12-14T03:50:37.143Z",
    "meta": {
      "repositoriesTruncated": false,
      "languagesPartial": false,
      "languageWarnings": [],
      "eventWarning": null,
      "githubTokenConfigured": false,
      "repositoryCount": 8
    }
  }
}
```

The `score`, `languages`, and `activity` objects are documented below.

### 3.2 `GET /api/github/:username/profile`

Returns the mapped profile plus repository summary.

```json
{
  "success": true,
  "data": {
    "profile": { },
    "repositories": { },
    "meta": {
      "repositoriesTruncated": false,
      "languagesPartial": false,
      "languageWarnings": [],
      "eventWarning": null,
      "githubTokenConfigured": false,
      "repositoryCount": 8,
      "generatedAt": "2026-12-14T03:50:37.143Z"
    }
  }
}
```

### 3.3 `GET /api/github/:username/repositories`

Returns a filtered, sorted, paginated page of repositories.

**Query parameters**

| Name | Type | Default | Rules |
| --- | --- | --- | --- |
| `page` | integer | `1` | 1–100 |
| `perPage` | integer | `12` | 1–60 |
| `sort` | enum | `updated` | `stars`, `forks`, `updated`, `created`, `name` |
| `order` | enum | `desc` | `asc`, `desc` |
| `language` | string | — | max 50 chars, case-insensitive exact match |
| `type` | enum | `all` | `all`, `sources`, `forks` |
| `archived` | enum | `all` | `all`, `active`, `only` |
| `q` | string | — | max 100 chars; matches name, description, topics |

Unknown query keys are rejected.

**Response 200**

```json
{
  "success": true,
  "data": {
    "repositories": [
      {
        "id": 18221276,
        "name": "Spoon-Knife",
        "fullName": "octocat/Spoon-Knife",
        "description": "This repo is for demonstration purposes only.",
        "htmlUrl": "https://github.com/octocat/Spoon-Knife",
        "homepage": null,
        "language": "HTML",
        "stars": 14342,
        "forks": 162249,
        "openIssues": 17,
        "watchers": 14342,
        "sizeKb": 1,
        "createdAt": "2014-03-27T18:30:31Z",
        "updatedAt": "2026-01-01T00:00:00Z",
        "pushedAt": "2026-01-01T00:00:00Z",
        "defaultBranch": "main",
        "archived": false,
        "fork": false,
        "topics": [],
        "license": null,
        "owner": {
          "login": "octocat",
          "avatarUrl": "https://avatars.githubusercontent.com/u/583231?v=4",
          "htmlUrl": "https://github.com/octocat"
        }
      }
    ],
    "filters": { "languages": ["CSS", "HTML", "JavaScript"] }
  },
  "meta": {
    "page": 1,
    "perPage": 5,
    "total": 6,
    "totalPages": 2,
    "hasNextPage": true,
    "hasPreviousPage": false,
    "fetchedRepositoryCount": 8,
    "repositoriesTruncated": false,
    "sort": "stars",
    "order": "desc"
  }
}
```

### 3.4 `GET /api/github/:username/languages`

```json
{
  "success": true,
  "data": {
    "username": "octocat",
    "languages": {
      "totalBytes": 19336,
      "languages": [
        {
          "language": "CSS",
          "bytes": 14950,
          "percentage": 77.32,
          "repositories": 2,
          "repositoryPercentage": 33.3
        }
      ],
      "byBytes": [],
      "byRepositoryCount": [],
      "primaryLanguage": "CSS",
      "repositoriesAnalyzed": 6,
      "repositoriesSkipped": 0,
      "partial": false,
      "warnings": [],
      "diversity": {
        "distinctLanguages": 3,
        "normalizedEntropy": 32.1,
        "level": "Moderate"
      },
      "methodologyNote": "Byte distribution is calculated from GitHub's repository languages endpoint..."
    },
    "meta": {
      "generatedAt": "2026-12-14T03:50:37.143Z",
      "repositoryCount": 8
    }
  }
}
```

`percentage` is byte share. `repositoryPercentage` is the share of analyzed repositories containing the language. They are intentionally separate.

### 3.5 `GET /api/github/:username/activity`

```json
{
  "success": true,
  "data": {
    "username": "octocat",
    "activity": {
      "windowDays": 90,
      "totalEvents": 0,
      "byType": [],
      "pushes": 0,
      "pullRequests": 0,
      "issues": 0,
      "repositoryCreations": 0,
      "watches": 0,
      "forks": 0,
      "releases": 0,
      "otherEvents": 0,
      "commitsPushedLast30Days": 0,
      "activeDaysLast30": 0,
      "activeDaysLast90": 0,
      "eventsLast7Days": 0,
      "lastEventAt": null,
      "mostActiveDay": null,
      "byDay": [],
      "recentEvents": [],
      "note": "GitHub's public events API exposes a limited recent feed...",
      "limitations": []
    },
    "meta": {
      "generatedAt": "2026-12-14T03:50:37.143Z",
      "eventWarning": null
    }
  }
}
```

`totalEvents: 0` means GitHub returned no public events. It does **not** mean the developer was inactive.

### 3.6 `GET /api/github/:username/analytics`

Returns the full analytics result (repository summary, languages, activity, score, insights, top repositories, limitations) plus `meta`.

### 3.7 `GET /api/github/:username/score`

```json
{
  "success": true,
  "data": {
    "username": "octocat",
    "score": {
      "score": 47,
      "grade": "Developing",
      "band": "30-49",
      "confidence": "medium",
      "confidenceLabel": "Medium confidence: some signals ...",
      "components": [
        {
          "key": "stars",
          "label": "Stars received",
          "score": 20,
          "max": 20,
          "description": "Log-scaled stars across public repositories...",
          "evidence": "22,948 stars"
        }
      ],
      "notes": [],
      "methodology": {
        "version": "1.0.0",
        "summary": "A weighted, log-scaled 0-100 score of public GitHub activity...",
        "weights": [
          { "key": "stars", "label": "Stars received", "max": 20 }
        ]
      }
    },
    "generatedAt": "2026-12-14T03:50:37.143Z"
  }
}
```

Score scale: 0–100. Grades: `Excellent` (85–100), `Strong` (70–84), `Moderate` (50–69), `Developing` (30–49), `Early` (0–29). Confidence: `high`, `medium`, `insufficient`.

### 3.8 `GET /api/github/compare?user1=:username&user2=:username`

Both usernames are required and must be different after normalization.

**Response 200**

```json
{
  "success": true,
  "data": {
    "user1": {
      "username": "octocat",
      "profile": {
        "login": "octocat",
        "name": "The Octocat",
        "avatarUrl": "...",
        "htmlUrl": "https://github.com/octocat",
        "bio": "...",
        "location": "...",
        "company": "...",
        "followers": 18000,
        "following": 9,
        "publicRepos": 8,
        "createdAt": "2011-01-25T18:44:36Z"
      },
      "accountAge": { },
      "totalStars": 22948,
      "totalForks": 172000,
      "originalRepositories": 6,
      "totalRepositories": 8,
      "score": { },
      "languages": [],
      "topRepositories": [],
      "activity": {
        "eventsLast30Days": 0,
        "activeDaysLast30": 0,
        "totalEvents": 0
      }
    },
    "user2": { },
    "generatedAt": "2026-12-14T03:50:37.143Z",
    "note": "Comparison metrics describe public GitHub activity and repository signals..."
  }
}
```

Both analyses run in parallel.

### 3.9 `GET /api/github/:username/contributions`

Last-year contribution analysis from the GitHub GraphQL API (`contributionsCollection`). Requires a server-side `GITHUB_TOKEN`; without one the response still returns 200 with `"available": false` and an explanatory `reason` (numeric fields are `null`, never fabricated). Also included as `contributions` in the dashboard response. Disable with `GITHUB_GRAPHQL_ENABLED=false`.

**Response 200 (available)**

```json
{
  "success": true,
  "data": {
    "username": "octocat",
    "contributions": {
      "username": "octocat",
      "available": true,
      "reason": null,
      "period": "last-year",
      "totalCommitContributions": 120,
      "totalIssueContributions": 10,
      "totalPullRequestContributions": 25,
      "totalPullRequestReviewContributions": 4,
      "totalRepositoriesWithContributions": 6,
      "calendarTotalContributions": 159,
      "calendarActiveDays": 142,
      "repositoriesContributedTo": ["octocat/Hello-World"],
      "limitations": ["..."]
    },
    "generatedAt": "2026-12-15T00:00:00.000Z"
  }
}
```

### 3.10 `GET /api/github/orgs/:org/dashboard` and `/members`

Organization/team analysis: the same dashboard bundle as §3.1 (profile, statistics, score, languages, activity, top repositories, contributions) plus:

- `members`: public members (`login`, `id`, `avatarUrl`, `htmlUrl`, `type`, up to 300 across 3 pages), `memberCount`, and `memberWarning` (non-null when members could not be loaded).
- `GET .../members` returns `{ organization, members, memberCount, memberWarning, generatedAt }`.

Errors: unknown login → `404 GITHUB_ORG_NOT_FOUND`; a personal user account → `404 GITHUB_ORG_NOT_FOUND` with a hint to use `/u/:username` instead.

---

## 4. Reports

### `GET /api/reports/:username/pdf`

Generates a multi-section PDF from the same analysis bundle.

- `Content-Type: application/pdf`
- `Content-Disposition: attachment; filename="github-analysis-<username>.pdf"`
- `Cache-Control: no-store`

Sections: profile summary, score breakdown, repository statistics, language distribution, top repositories, recent public activity, insights, limitations and methodology.

### `GET /api/reports/:username/csv`

- `Content-Type: text/csv; charset=utf-8`
- `Content-Disposition: attachment; filename="github-repositories-<username>.csv"`
- UTF-8 BOM for spreadsheet compatibility
- Formula injection neutralized
- One row per analyzed repository

Columns:

```text
name,full_name,description,url,language,stars,forks,open_issues,size_kb,
created_at,updated_at,pushed_at,default_branch,archived,fork,topics,license
```

### 4.1 `POST /api/snapshots`

Creates an immutable snapshot of the current dashboard analysis for a username. The stored payload is frozen at generation time and never changes afterwards.

**Request**

```json
{ "username": "octocat" }
```

**Response 201** `{ snapshotId, username, generatedAt, createdAt, persistent, url }` where `url` is `/snapshots/<snapshotId>` (frontend route) and `persistent` is `true` when stored in MongoDB (`false` for the in-memory fallback used while the database is disconnected).

### 4.2 `GET /api/snapshots/:snapshotId`

Returns `{ snapshotId, username, generatedAt, createdAt, persistent, data }` where `data` is the frozen dashboard bundle. `:snapshotId` must be 32 lowercase hex characters (400 otherwise); unknown ids → `404 NOT_FOUND`.

---

## 5. Authentication

Sessions use the httpOnly cookie `gpa_session` (7-day JWT). API clients may alternatively send:

```http
Authorization: Bearer <token>
```

Cookie properties:

- `httpOnly`
- `secure` in production
- `sameSite=lax` in development, `sameSite=none` in production (requires HTTPS)
- `path=/`
- `maxAge=7 days`

The token is never returned in the JSON body.

### `POST /api/auth/register`

**Body**

```json
{
  "name": "Ada Lovelace",
  "email": "ada@example.com",
  "password": "analytical1"
}
```

Rules: name 2–80 chars; valid email; password 8–72 chars with at least one letter and one digit. Unknown fields are rejected.

**Response 201**

```json
{
  "success": true,
  "data": {
    "user": {
      "id": "665f1c2a9d3e4b0012a34567",
      "name": "Ada Lovelace",
      "email": "ada@example.com",
      "createdAt": "2026-12-14T03:50:37.143Z"
    }
  }
}
```

Sets the session cookie. Duplicate email returns `409 CONFLICT`.

### `POST /api/auth/login`

**Body**

```json
{ "email": "ada@example.com", "password": "analytical1" }
```

**Response 200** — same `{ user }` shape; sets the cookie.

Invalid credentials return `401 INVALID_CREDENTIALS` without revealing which field was wrong.

### `POST /api/auth/logout`

Clears the cookie.

```json
{ "success": true, "data": { "loggedOut": true } }
```

### `GET /api/auth/me`

Requires authentication.

```json
{ "success": true, "data": { "user": { "id": "...", "name": "...", "email": "...", "githubLogin": "octocat", "createdAt": "..." } } }
```

### GitHub OAuth (optional)

Enabled only when `GITHUB_OAUTH_CLIENT_ID` and `GITHUB_OAUTH_CLIENT_SECRET` are configured on the server.

- `GET /api/auth/github/status` → `{ "configured": true|false }` (public; the frontend hides the button when false).
- `GET /api/auth/github` → sets a signed short-lived `state` cookie and `302`-redirects to GitHub (`read:user user:email`). Unconfigured → `503 GITHUB_OAUTH_NOT_CONFIGURED`.
- `GET /api/auth/github/callback?code=&state=` → validates state (cookie + signature), exchanges the code, loads the GitHub profile and its primary verified email, then finds/creates/links the local account (by GitHub id, else by verified email), sets the session cookie, and `302`-redirects to the frontend origin. Failures redirect to `/login?oauthError=<code>` (`invalid_state`, `GITHUB_OAUTH_NO_EMAIL`, `GITHUB_OAUTH_FAILED`, …).

OAuth-only accounts have no local password: password login always fails generically and `PATCH /api/users/password` returns `400 BAD_REQUEST`.

---

## 6. Account data

All routes require authentication. If MongoDB is not connected, they return:

```json
{
  "success": false,
  "error": {
    "code": "DATABASE_UNAVAILABLE",
    "message": "Account features are temporarily unavailable because the database is not connected."
  }
}
```

### `GET /api/users/saved`

```json
{
  "success": true,
  "data": {
    "profiles": [
      { "id": "665f...", "githubUsername": "octocat", "savedAt": "2026-12-14T03:50:37.143Z" }
    ]
  }
}
```

### `POST /api/users/saved`

**Body**

```json
{ "githubUsername": "octocat" }
```

Idempotent upsert per user. Maximum 100 saved profiles. Returns `201` with `{ profile }`.

### `DELETE /api/users/saved/:username`

Returns `{ "removed": true }`. Missing entry → `404 NOT_FOUND`.

### `GET /api/users/history`

Returns up to 50 recent entries, newest first:

```json
{
  "success": true,
  "data": {
    "history": [
      { "id": "665f...", "githubUsername": "octocat", "searchedAt": "2026-12-14T03:50:37.143Z" }
    ]
  }
}
```

Searches are recorded when an authenticated user opens `/api/github/:username/dashboard`. Duplicate searches within 10 minutes are collapsed, and history is pruned to 50 entries.

### `DELETE /api/users/history/:id`

`:id` must be a 24-character hexadecimal ObjectId. Returns `{ "removed": true }`; missing entry → `404`.

### `DELETE /api/users/history`

Clears all history for the user. Returns `{ "removed": <count> }`.

### `PATCH /api/users/profile`

**Body**

```json
{ "name": "Ada Byron" }
```

Returns `{ user }` with the updated name.

### `PATCH /api/users/password`

**Body**

```json
{ "currentPassword": "analytical1", "newPassword": "analytical2" }
```

Returns `{ "updated": true }`. Wrong current password → `401 INVALID_CREDENTIALS`; same password → `400 BAD_REQUEST`; validation failure → `400 VALIDATION_ERROR`.

---

## 7. Caching and freshness

GitHub responses are cached by default in-process, or in Redis when `REDIS_URL` is configured:

| Data | TTL |
| --- | ---: |
| Profile | 5 minutes |
| Repositories | 5 minutes |
| Languages | 60 minutes |
| Public events | 2 minutes |

Cache behavior:

- ETag revalidation with `If-None-Match`.
- Concurrent identical requests share one upstream promise.
- With `REDIS_URL` set, entries are written through to Redis (shared across instances and restarts) and read through on memory misses; any Redis failure degrades to memory-only operation. `GET /api/health` reports `{ backend, redisConnected }` under `cache`.
- Responses include `generatedAt` where relevant.
- Report downloads regenerate from the cached analysis and set `Cache-Control: no-store`.

---

## 8. Data limitations

- At most 300 recently updated public repositories are analyzed.
- At most 40 relevant original, non-archived repositories are sampled for language bytes (12 when the server has no `GITHUB_TOKEN`, with a warning in the response).
- Forked repositories are excluded from language, activity, and maintenance metrics.
- The public events feed is limited and may be empty; private activity is not visible.
- Counts can differ from GitHub profile pages because of sampling and recency.
- The score is not an objective measure of developer skill, quality, or employability.
