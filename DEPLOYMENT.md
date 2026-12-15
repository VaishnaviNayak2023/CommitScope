# Deployment Guide — GitHub Profile Analyzer

This guide covers a production deployment with:

- **MongoDB Atlas** for accounts, saved profiles, and search history (optional for public-only mode).
- **Render / Railway / Fly.io / any Node host** for the Express API.
- **Vercel / Netlify / Cloudflare Pages** for the static React frontend.

The application is a standard npm workspace. The backend serves an API only; the frontend is a static SPA.

---

## 1. Production checklist

Before deploying:

- [ ] `JWT_SECRET` is at least 32 random characters and stored as a secret.
- [ ] `MONGODB_URI` points to a reachable MongoDB deployment with authentication.
- [ ] MongoDB Atlas network access allows the API host (or `0.0.0.0/0` for a quick test only).
- [ ] `GITHUB_TOKEN` is set server-side only and never exposed to the browser.
- [ ] `FRONTEND_URL` is the exact deployed frontend origin (no trailing slash), including `https://`.
- [ ] The frontend `VITE_API_BASE_URL` includes `/api`.
- [ ] HTTPS is enabled on both frontend and API. Production cookies use `SameSite=None; Secure` and will not work over plain HTTP.
- [ ] `.env` files are not committed.
- [ ] `npm run build` and `npm test` pass locally.
- [ ] Health check path is `/api/health`.
- [ ] (Optional) `REDIS_URL` is set if you run multiple API instances or want the cache to survive restarts.
- [ ] (Optional) GitHub OAuth App created with callback `<api-origin>/api/auth/github/callback`, and `GITHUB_OAUTH_CLIENT_ID` / `GITHUB_OAUTH_CLIENT_SECRET` set on the backend only.

---

## 2. MongoDB Atlas

1. Create a free or paid cluster at <https://www.mongodb.com/atlas>.
2. Create a database user with a strong password.
3. Add the API host IP to **Network Access**, or use a restricted CIDR range.
4. Copy the connection string and add a database name:

   ```text
   mongodb+srv://<user>:<password>@<cluster>/github_profile_analyzer?retryWrites=true&w=majority
   ```

5. URL-encode special characters in the password.
6. Set `MONGODB_URI` in the backend environment.

Notes:

- Public analysis works without MongoDB. Account endpoints return `503 DATABASE_UNAVAILABLE`.
- In production, if `MONGODB_URI` is set but unreachable, the server logs the failure and exits during startup. This is intentional to avoid silently losing account features.
- Indexes are created automatically outside production. For production, `autoIndex` is disabled; create the indexes in Atlas if you need them pre-created (the unique email index and user/profile indexes are defined in the schemas).

---

## 3. Deploy the backend

The backend builds to `backend/dist` and starts with `node dist/server.js`.

### Option A — Render (blueprint included)

The repository includes [`render.yaml`](./render.yaml). It defines a Node web service with:

- build command: `npm install --include=dev && npm run build -w backend`
- start command: `npm start -w backend`
- health check: `/api/health`

Steps:

1. Push the repository to GitHub.
2. In Render, choose **New → Blueprint** and select the repository.
3. Fill in the secret environment variables (`MONGODB_URI`, `JWT_SECRET`, `GITHUB_TOKEN`, `FRONTEND_URL`).
4. Deploy.
5. Open `https://<service>.onrender.com/api/health` and confirm `status: "ok"`.

> If your host installs dependencies from the repository root, use the root build command instead: `npm install && npm run build` and start with `npm start`. The root `start` script runs the backend workspace.

### Option B — Railway

1. Create a new project from the repository.
2. Set the service root to `backend` if the platform asks for a root directory.
3. Build command: `npm install && npm run build`
4. Start command: `npm start`
5. Add environment variables.
6. Generate a public domain and verify `/api/health`.

### Option C — Fly.io / Docker / VPS

Build locally or in CI:

```bash
npm install
npm run build
NODE_ENV=production \
PORT=4000 \
MONGODB_URI="..." \
JWT_SECRET="..." \
GITHUB_TOKEN="..." \
FRONTEND_URL="https://your-frontend.example" \
node backend/dist/server.js
```

Use a process manager (systemd, PM2, or the platform's supervisor). Terminate TLS at the reverse proxy. Forward the original protocol so Express `trust proxy` and secure cookies work correctly.

### Backend environment variables

| Variable | Production value |
| --- | --- |
| `NODE_ENV` | `production` |
| `PORT` | Usually provided by the host (`4000` locally) |
| `MONGODB_URI` | Atlas connection string |
| `JWT_SECRET` | 32+ random characters, secret |
| `GITHUB_TOKEN` | Fine-grained token with public read-only access (also enables GraphQL contributions) |
| `REDIS_URL` | Optional `redis://` / `rediss://` URL for the shared cache |
| `GITHUB_OAUTH_CLIENT_ID` / `GITHUB_OAUTH_CLIENT_SECRET` | Optional; enables "Continue with GitHub" sign-in |
| `GITHUB_OAUTH_CALLBACK_URL` | Optional full callback URL override |
| `GITHUB_GRAPHQL_ENABLED` | Optional; `true` (default when token set) or `false` to disable |
| `FRONTEND_URL` | `https://your-frontend.example` (comma-separated for multiple origins) |
| `GITHUB_API_BASE_URL` | `https://api.github.com` unless using a proxy |
| `LOG_LEVEL` | `info` |

Generate a secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

---

## 4. Deploy the frontend

### Vercel

The repository includes [`frontend/vercel.json`](./frontend/vercel.json) with an SPA rewrite.

1. Import the repository into Vercel.
2. Set **Root Directory** to `frontend`.
3. Framework preset: **Vite**.
4. Build command: `npm run build`
5. Output directory: `dist`
6. Add environment variable:

   ```text
   VITE_API_BASE_URL=https://your-api.example/api
   ```

7. Deploy.

### Netlify

1. New site from the repository.
2. Base directory: `frontend`
3. Build command: `npm run build`
4. Publish directory: `frontend/dist`
5. Add `VITE_API_BASE_URL=https://your-api.example/api`.
6. Add an SPA redirect:

   ```toml
   [[redirects]]
     from = "/*"
     to = "/index.html"
     status = 200
   ```

### Any static host

```bash
npm run build -w frontend
# upload frontend/dist
```

Configure the host to rewrite unknown paths to `index.html` so React Router routes work on refresh.

---

## 5. CORS and cookies

The backend allowlist comes from `FRONTEND_URL` (comma-separated). In development it also allows localhost ports. In production, only the configured origins are allowed.

Example:

```env
FRONTEND_URL=https://my-analyzer.vercel.app,https://www.my-analyzer.dev
```

Requirements:

- Origins must include the scheme and must not have a trailing slash.
- `credentials: true` is enabled; the frontend uses `withCredentials: true`.
- Production cookies use `SameSite=None; Secure`. Both sites must be HTTPS.
- If the frontend and API share a site (for example `app.example.com` and `api.example.com`), `SameSite=None` still works, but HTTPS is mandatory.

If login succeeds but subsequent requests are unauthenticated:

1. Confirm the API response has `Set-Cookie: gpa_session=...`.
2. Confirm the browser sends the cookie on the next request.
3. Confirm both sites use HTTPS.
4. Confirm the frontend origin is exactly in `FRONTEND_URL`.
5. Check for third-party cookie blocking when the frontend and API are on unrelated domains.

---

## 6. GitHub API rate limits

Unauthenticated GitHub API access is limited to roughly **60 requests per hour per IP**. A single analysis can use:

- 1 profile request,
- up to 3 repository pages,
- up to 40 language requests,
- 1 public events request.

Set `GITHUB_TOKEN` in production. Use a fine-grained token with public read-only access. Never expose the token through `VITE_*` variables or client code.

The API caches GitHub responses and de-duplicates concurrent requests, but a shared cache is per process. Multiple instances will each maintain their own cache once warmed.

When GitHub limits are exhausted, the API returns `429 GITHUB_RATE_LIMITED` with reset information when available.

---

## 7. Build and start commands summary

### Root workspace

```bash
npm install
npm run typecheck
npm test
npm run build
npm start
```

### Backend only

```bash
cd backend
npm install
npm run build
npm start
```

### Frontend only

```bash
cd frontend
npm install
npm run build
npm run preview
```

---

## 8. Health checks and monitoring

- Health endpoint: `GET /api/health`
- Expect `200` with `data.status === "ok"`.
- `data.database` should be `"connected"` when account features are expected.
- `data.githubTokenConfigured` should be `true` in production.
- Use the health endpoint as the platform health check (Render blueprint already does).
- Watch logs for:
  - `MongoDB connected` / `Unable to connect to MongoDB`
  - `GitHub API request failed`
  - `Degrading analysis because the public events feed failed`
  - rate-limit warnings from Pino.

### Graceful shutdown

The server handles `SIGTERM` and `SIGINT`:

1. Stops accepting new connections.
2. Disconnects MongoDB.
3. Exits cleanly.
4. Forces exit after 10 seconds if shutdown stalls.

---

## 9. Security hardening

- Use a long, unique `JWT_SECRET`; rotate it to invalidate all sessions.
- Restrict MongoDB network access.
- Use a GitHub token with the minimum scope (public read-only).
- Keep `NODE_ENV=production` so stack traces are hidden and cookies are secure.
- Keep Helmet enabled; it sets standard security headers.
- Do not disable CORS restrictions to work around an origin typo.
- Do not add `VITE_GITHUB_TOKEN` or any secret to frontend env files.
- Serve both apps over HTTPS.
- Back up MongoDB if saved profiles/history matter.
- Monitor rate-limit responses and GitHub usage.
- Review dependency updates with `npm audit` and test before deploying.

---

## 10. Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Frontend shows "Could not reach the API" | Wrong `VITE_API_BASE_URL` or API down | Verify the API URL includes `/api` and `/api/health` responds |
| Login returns 200 but `/auth/me` is 401 | Cookie blocked or CORS mismatch | Check HTTPS, `FRONTEND_URL`, and browser cookie settings |
| Account routes return 503 | MongoDB disconnected | Check `MONGODB_URI`, Atlas IP allowlist, credentials |
| Analysis returns 429 | GitHub rate limit | Set `GITHUB_TOKEN`; wait for the reset window |
| GitHub user returns 404 | Username does not exist or was renamed | Verify the username on GitHub |
| Blank page after refresh on a route | SPA rewrite missing | Add a catch-all rewrite to `index.html` |
| PDF/CSV download is slow on first request | Cold analysis | Subsequent requests reuse the in-process cache |
| Build fails on `tsc` | Type error or dependency mismatch | Run `npm run typecheck` locally with the same Node version |
| Integration tests fail on first run | MongoDB binary download blocked | Allow network access to `fastdl.mongodb.org` or run with a local MongoDB |

---

## 11. Scaling notes

- The GitHub cache is in-process by default; set `REDIS_URL` to share it across instances and survive restarts (it degrades to memory automatically if Redis is unreachable).
- Report generation is CPU-bound; move it to a worker queue if traffic grows.
- MongoDB indexes are defined in the models; create them explicitly in production if `autoIndex` is disabled.
- Rate limits are per process in the default `express-rate-limit` memory store. Use a shared store (Redis) for multiple instances.
- Keep GitHub request concurrency and language sampling caps in place to protect upstream limits.

---

## 12. Rollback

1. Redeploy the previous build artifact or Git commit.
2. Keep the previous environment variables available; schema changes in this project are additive.
3. Rotating `JWT_SECRET` logs all users out; communicate this if sessions matter.
4. Verify `/api/health` and a sample dashboard/profile request after rollback.

---

## 13. GitHub OAuth App setup (optional)

1. Go to <https://github.com/settings/developers> → **New OAuth App**.
2. Homepage URL: your deployed frontend origin.
3. Authorization callback URL: `https://<your-api-origin>/api/auth/github/callback` (locally: `http://localhost:4000/api/auth/github/callback`).
4. Copy the Client ID and generate a Client Secret; set `GITHUB_OAUTH_CLIENT_ID` / `GITHUB_OAUTH_CLIENT_SECRET` on the backend only.
5. Restart/redeploy the backend. `GET /api/auth/github/status` should return `{ "configured": true }` and the login page will show **Continue with GitHub**.

---

## 14. Publishing this repository and deploying

**Live deployment (deployed 2026-12-15):**

- Frontend: <https://commitscope-web.vercel.app> (Vercel project `commitscope-web`, root directory `frontend`, production env `VITE_API_BASE_URL=https://commitscope-api.onrender.com/api`)
- Backend: <https://commitscope-api.onrender.com> (Render web service `commitscope-api`, auto-deploy on `main`, `FRONTEND_URL=https://commitscope-web.vercel.app`, `NODE_ENV=production`, JWT secret set)
- Repository: <https://github.com/VaishnaviNayak2023/CommitScope.git> — pushes to `main` auto-deploy both services and run CI.

Optional activations (enter real values in the Render dashboard; the app degrades gracefully without them): `MONGODB_URI` (Atlas — accounts/persistent snapshots), `GITHUB_TOKEN` (GitHub quota + GraphQL), `REDIS_URL`, `GITHUB_OAUTH_CLIENT_ID/SECRET`. Until `GITHUB_TOKEN` is set, analysis runs on the shared unauthenticated GitHub quota and can return `429 GITHUB_RATE_LIMITED`.

```bash
git remote add origin https://github.com/VaishnaviNayak2023/CommitScope.git
git push -u origin main
```

Pushing to `main` runs [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) (audit → typecheck → unit tests → Playwright E2E → production build).

To go live:

1. **Backend (Render):** New → Blueprint from the repository (uses [`render.yaml`](./render.yaml)), or a web service with build `npm install --include=dev && npm run build -w backend` and start `npm start -w backend`. Set `MONGODB_URI`, `JWT_SECRET`, `GITHUB_TOKEN`, `FRONTEND_URL`, and optionally `REDIS_URL` + OAuth secrets. Verify `https://<service>.onrender.com/api/health`.
2. **MongoDB:** create an Atlas cluster and set `MONGODB_URI` (needed for accounts and persistent snapshots).
3. **Frontend (Vercel):** Import the repository, set Root Directory to `frontend`, and `VITE_API_BASE_URL=https://<service>.onrender.com/api`. [`frontend/vercel.json`](./frontend/vercel.json) provides the SPA rewrite.
4. Set the backend `FRONTEND_URL` to the exact Vercel origin and redeploy the backend so CORS/cookies match.
