# GitHub Profile Analyzer — Developer Insights Platform

A full-stack application that turns **live public GitHub data** into a transparent developer profile: repositories, language distribution, recent public activity, explainable insights, side-by-side comparison, and downloadable reports.

Built with **React + Vite + TypeScript + Tailwind CSS** on the frontend and **Node.js + Express + TypeScript + MongoDB** on the backend.

> This is an independent project. It is not affiliated with, endorsed by, or sponsored by GitHub. The GitHub Activity Score measures public activity signals only — it is **not** a measure of coding ability, code quality, seniority, or employability.

---

## Highlights

- **Live GitHub REST API integration** — no mock or seeded production data.
- **Transparent 0–100 GitHub Activity Score** with per-component evidence, confidence level, and methodology notes.
- **Repositories** with search, language/type/archived filters, sorting, and server-side pagination.
- **Language analytics** that keep byte share and repository share as separate measures.
- **Public activity analysis** with explicit limitations (the public events feed is incomplete and not a contribution calendar).
- **Insights and comparison** built from the same real analysis data.
- **Optional accounts** with JWT httpOnly cookies, bcrypt hashing, saved profiles, and search history.
- **PDF and CSV exports** generated server-side from the analyzed data.
- **Responsive light/dark UI** with skeletons, empty states, error states, toasts, and keyboard-accessible controls.
- **Security and resilience**: Helmet, CORS allowlist, rate limiting, input validation, NoSQL-injection sanitization, centralized errors, request logging, caching, ETag revalidation, and single-flight de-duplication.

---

## Monorepo layout

```text
CommitScope/
├─ backend/                 Express + TypeScript API
│  ├─ src/
│  │  ├─ config/            environment + MongoDB connection
│  │  ├─ controllers/       HTTP controllers
│  │  ├─ middleware/        auth, validation, sanitization, errors, rate limits
│  │  ├─ models/            Mongoose models (User, SearchHistory, SavedProfile)
│  │  ├─ routes/            /api route definitions
│  │  ├─ services/          GitHub, analytics, scoring, auth, user, report services
│  │  ├─ types/             GitHub and analytics contracts
│  │  ├─ utils/             cache, mappers, API response/error helpers, JWT helpers
│  │  ├─ app.ts             Express app factory
│  │  └─ server.ts          startup + graceful shutdown
│  └─ tests/                unit + API + MongoDB integration tests
├─ frontend/                React + Vite application
│  ├─ src/
│  │  ├─ components/        UI primitives, layout, profile, repository, analytics, charts
│  │  ├─ context/           authentication context
│  │  ├─ hooks/             TanStack Query and UI hooks
│  │  ├─ lib/               formatting utilities and query keys
│  │  ├─ pages/             route-level pages
│  │  ├─ services/          Axios API clients
│  │  ├─ test/              Vitest + Testing Library tests
│  │  └─ types/             API response contracts
│  └─ vite.config.ts        dev proxy, alias, Vitest configuration
├─ README.md
├─ PROJECT_REPORT.md
├─ API_DOCUMENTATION.md
├─ DEPLOYMENT.md
├─ render.yaml              optional Render blueprint
└─ package.json             npm workspaces + root scripts
```

---

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, Vite 6, TypeScript, Tailwind CSS 3, shadcn-style primitives |
| UI | Lucide icons, Recharts, Sonner toasts, class-variance-authority |
| Data fetching | TanStack Query v5, Axios, React Hook Form, Zod |
| Backend | Node.js, Express 4, TypeScript (ESM / NodeNext) |
| Database | MongoDB + Mongoose |
| Auth | JWT in httpOnly cookies, bcryptjs |
| Security | Helmet, CORS allowlist, express-rate-limit, Zod validation, request sanitization |
| Reports | PDFKit (PDF), server-generated CSV |
| Logging | Pino + pino-http |
| Testing | Vitest, Supertest, Testing Library, mongodb-memory-server |

---

## Prerequisites

- **Node.js 20.19 or newer** (verified on Node 24)
- **npm 10 or newer**
- Optional: **MongoDB** (local or Atlas) for accounts, saved profiles, and search history
- Optional but strongly recommended: a **GitHub personal access token** with public read-only access

Without `MONGODB_URI`, public analysis still works and account endpoints return `503 DATABASE_UNAVAILABLE`.
Without `GITHUB_TOKEN`, GitHub allows roughly **60 requests per hour per IP**; one analysis can use several requests, so a token is strongly recommended.

---

## Quick start

```bash
# 1. Install all workspace dependencies
npm install

# 2. Create local environment files
#    Windows PowerShell:
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
#    macOS/Linux:
# cp backend/.env.example backend/.env
# cp frontend/.env.example frontend/.env
```

Edit `backend/.env`:

```env
NODE_ENV=development
PORT=4000
MONGODB_URI=mongodb://127.0.0.1:27017/github_profile_analyzer
JWT_SECRET=replace-with-a-long-random-secret-at-least-32-chars
GITHUB_TOKEN=ghp_your_optional_token
FRONTEND_URL=http://localhost:5173
```

`frontend/.env` can stay empty in development because Vite proxies `/api` to `http://localhost:4000`.

```bash
# 3. Run both apps
npm run dev
```

- Frontend: <http://localhost:5173>
- API: <http://localhost:4000>
- Health: <http://localhost:4000/api/health>

### Run apps separately

```bash
npm run dev -w backend
npm run dev -w frontend
```

### Production-style local run

```bash
npm run build
npm start                 # backend from backend/dist
npm run preview -w frontend
```

---

## Environment variables

### Backend (`backend/.env`)

| Variable | Required | Description |
| --- | --- | --- |
| `NODE_ENV` | No | `development`, `test`, or `production` (default `development`) |
| `PORT` | No | API port (default `4000`) |
| `MONGODB_URI` | For accounts | MongoDB connection string. Public analysis works without it. |
| `JWT_SECRET` | **Production** | At least 32 characters. Generated ephemeral secret is used only outside production. |
| `GITHUB_TOKEN` | No | Raises GitHub rate limits from ~60 to ~5,000 requests/hour. |
| `FRONTEND_URL` | No | Comma-separated allowed frontend origins (default `http://localhost:5173`). |
| `GITHUB_API_BASE_URL` | No | Defaults to `https://api.github.com`. |
| `LOG_LEVEL` | No | Pino level (default `info`). |

Generate a secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

### Frontend (`frontend/.env`)

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_API_BASE_URL` | Production | Full API base including `/api`, e.g. `https://api.example.com/api`. Leave empty locally to use the Vite proxy. |

Never commit `.env` files. Only `.env.example` templates belong in version control.

---

## Root scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Run backend and frontend together with `concurrently` |
| `npm run build` | Type-check and build backend, then build frontend |
| `npm start` | Start the compiled backend |
| `npm run typecheck` | Type-check both workspaces |
| `npm test` | Run backend and frontend test suites |

Backend-only:

```bash
npm run dev -w backend
npm run build -w backend
npm run start -w backend
npm run test -w backend
npm run typecheck -w backend
```

Frontend-only:

```bash
npm run dev -w frontend
npm run build -w frontend
npm run test -w frontend
npm run typecheck -w frontend
```

---

## How the GitHub Activity Score works

The score is intentionally **not** a repository-count leaderboard. Every component is capped and documented in the API response alongside its evidence.

| Component | Max | How it is calculated |
| --- | ---: | --- |
| Stars received | 20 | Log-scaled total stars (saturates at 300) |
| Forks received | 10 | Log-scaled total forks (saturates at 100) |
| Repository activity | 20 | Log-scaled original repo count (15) + commits pushed in the last 30 days from public push events (5) |
| Repository maintenance | 15 | Share of original repos pushed within 180 days (12) + absence of archived repos (3) |
| Language diversity | 15 | Distinct languages from repository language bytes; seven languages reach the maximum |
| Recent public activity | 20 | Distinct days with public events in the last 30 days; ten active days reach the maximum |

- Forked repositories are excluded from activity, maintenance, and language calculations.
- Archived repositories reduce the maintenance component.
- Confidence is `high`, `medium`, or `insufficient` depending on available repositories, language bytes, and public events.
- The response includes methodology notes and limitations. The score measures **public GitHub activity signals**, not skill or quality.

---

## Data sources and honest limitations

- Analysis covers at most **300 recently updated public repositories** (3 pages × 100).
- Language bytes are sampled from up to **40 of the most relevant original, non-archived repositories** to protect GitHub rate limits.
- GitHub's public events API exposes a limited recent feed (at most 300 events, typically about 90 days). It is **not** a complete contribution history and excludes private activity.
- No private, inferred, estimated, or fabricated data is used. Empty feeds are shown as unavailable — not as proof of inactivity.
- Stars and forks are cumulative community signals influenced by factors unrelated to code quality.
- Counts can differ from GitHub profile pages because of the repository and language sampling caps.

---

## Testing

```bash
npm test
```

Verified in this workspace:

- **Backend:** 101 tests across 8 files — scoring, analytics, validators, GitHub service (mocked Axios client), cache/mappers, PDF/CSV reports, database-unavailable behavior, and full auth/account integration against `mongodb-memory-server`.
- **Frontend:** 27 tests across 2 files — formatting utilities, search validation/routing, and core UI components.
- **Browser verification:** key routes (search, dashboard, repositories, languages, activity, compare, auth redirects, 404) were exercised in a real Chromium session against the live API; Lighthouse scored **100 accessibility, 100 best practices, 100 SEO** on the home, profile, repositories, languages, activity, compare, login, and 404 pages in both light and dark themes.
- **Dependency audit:** `npm audit` reports **0 vulnerabilities** across the full dependency tree after upgrading Mongoose 9, React Router 7, Zod 4, and Vitest 5.

The integration suite downloads a MongoDB binary on first run through `mongodb-memory-server`; subsequent runs use the local cache.

### Continuous integration

[`.github/workflows/ci.yml`](./.github/workflows/ci.yml) runs on every push to `main` and on pull requests:

1. `npm ci`
2. `npm audit --audit-level=high`
3. `npm run typecheck`
4. `npm run test`
5. `npm run build`

The MongoDB binary used by the integration tests is cached between runs.

---

## API summary

Full request/response documentation: [API_DOCUMENTATION.md](./API_DOCUMENTATION.md).

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Health, uptime, database and token status |
| `GET` | `/api/github/:username/dashboard` | Main profile dashboard bundle |
| `GET` | `/api/github/:username/profile` | Profile and repository summary |
| `GET` | `/api/github/:username/repositories` | Filtered, sorted, paginated repositories |
| `GET` | `/api/github/:username/languages` | Language byte/repository distribution |
| `GET` | `/api/github/:username/activity` | Public events analysis |
| `GET` | `/api/github/:username/analytics` | Full analytics result |
| `GET` | `/api/github/:username/score` | Activity score and components |
| `GET` | `/api/github/compare?user1=&user2=` | Two-user comparison |
| `GET` | `/api/reports/:username/pdf` | PDF report download |
| `GET` | `/api/reports/:username/csv` | Repository CSV download |
| `POST` | `/api/auth/register` | Create account and set session cookie |
| `POST` | `/api/auth/login` | Sign in and set session cookie |
| `POST` | `/api/auth/logout` | Clear session cookie |
| `GET` | `/api/auth/me` | Current user |
| `GET/POST` | `/api/users/saved` | List/save profiles |
| `DELETE` | `/api/users/saved/:username` | Remove a saved profile |
| `GET/DELETE` | `/api/users/history` | List/clear search history |
| `DELETE` | `/api/users/history/:id` | Delete a history entry |
| `PATCH` | `/api/users/profile` | Update display name |
| `PATCH` | `/api/users/password` | Change password |

---

## Deployment

See [DEPLOYMENT.md](./DEPLOYMENT.md) for MongoDB Atlas, Render/Railway, Vercel/Netlify, environment configuration, CORS/cookies, SPA rewrites, health checks, and a security checklist.

A starting Render blueprint is included at [`render.yaml`](./render.yaml), and [`frontend/vercel.json`](./frontend/vercel.json) configures the Vercel SPA rewrite.

---

## Project report

[PROJECT_REPORT.md](./PROJECT_REPORT.md) covers the problem statement, architecture, module mapping, algorithms, security decisions, verification evidence, limitations, and future work.

---

## License

Released under the [MIT License](./LICENSE).
