# Delivery Plan (v1)

Scope comes from [REQUIREMENTS.md](REQUIREMENTS.md). Time box: **1 day**, AI-assisted.

## How we work

- **Vertical slices.** After the skeleton, each milestone delivers one feature end to end (DB → API → UI) that the HR Manager can use.
- **TDD.** Backend first in every slice: a failing spec, then code to pass it, then a refactor. React gets a few component tests for behaviour, not markup.
- **Small commits.** One slice is usually 2–4 commits (model → endpoint → UI → docs). Every commit leaves CI green.
- **Definition of done for every milestone:**
  1. Specs pass and lint is clean (locally and in CI).
  2. The feature works in the browser against seeded data.
  3. `README.md` is updated for what now exists (features, setup, decisions).
  4. `docs/AI_PROMPTS.md` gains an entry for the milestone's key prompts.
  5. Deployed (from M1 on, every milestone is pushed and live).

## Architecture at a glance

- **Repo layout:** `backend/` (Rails 8 API + PostgreSQL) and `frontend/` (React + Vite), each with its own tooling and its own CI job.
- **One origin:** in development, Vite proxies `/api` to Rails. In production, the React build is copied into `backend/public` and Rails serves it with a fallback route for React pages. One service, cookie session, no CORS.
- JSON endpoints under `/api/v1`.
- **Data model** (diagram and constraints in [ARCHITECTURE.md](ARCHITECTURE.md))
  - Reference tables, seeded: `currencies` (`code`, `usd_rate` decimal(20,10), `rate_date`), `countries` (`code`, `name`, → currency), `departments`, `job_titles`
  - `employees`: `employee_code` (unique, `EMP-00001`), `full_name`, `email` (unique), → country, → department, → job title, `hire_date`, `status` (active/left), `left_on`, `current_salary` (decimal 12,2)
  - `salary_changes`: `employee_id`, `amount` (decimal 12,2), `effective_on` (unique per employee)
  - `current_salary` is a denormalised copy of the latest salary change, kept in step inside one transaction, so the list can filter and sort without a join.
  - The rate belongs to the currency; USD figures are `amount * usd_rate`, computed when read.
- **Logic lives in POROs:** `Insights::*` query objects (SQL aggregation, `percentile_cont`), `SalaryChanges::Record`, `Employees::MarkAsLeft`, `EmployeeCsv`. Controllers stay thin.
- **Frontend:** React + TypeScript + Vite, TanStack Query, React Router, Mantine. Four screens: login, employee list, employee detail/edit, insights.
- **Testing:** RSpec (models, services, request specs) and Vitest + Testing Library.

## Milestones

| #   | Milestone                    | Budget |
| --- | ---------------------------- | ------ |
| M0  | Requirements and plan        | done   |
| M1  | Walking skeleton             | done   |
| M2  | Authentication               | done   |
| M3  | Employee list and seed       | 1.5 h  |
| M4  | Search, filter, sort         | 1 h    |
| M5  | Create and edit employee     | 1 h    |
| M6  | Salary changes and history   | 1 h    |
| M7  | Mark as leaver               | 0.5 h  |
| M8  | Insights: pay in a country   | 1 h    |
| M9  | Insights: cross-country, cost| 1 h    |
| M10 | CSV export                   | 0.5 h  |
| M11 | Polish, docs, demo           | 1 h    |

Total ≈ 10.5 h. If time runs short, cut in this order: M10 → M9 cost-by-department → M7 (and move each cut item into "left out" in REQUIREMENTS.md).

---

### M0 – Requirements and plan ✅

- `docs/QnA.md`, `docs/REQUIREMENTS.md`, `docs/plan.md`, `docs/AI_PROMPTS.md`
- Commit: `docs: add requirements, Q&A and delivery plan`

### M1 – Walking skeleton ✅

**Goal:** an empty app is live and CI is green, so deployment risk is retired on day one.

- `backend/`: `rails new backend --api` (PostgreSQL), RSpec, RuboCop
- `frontend/`: Vite React + TypeScript template, ESLint, Vitest + Testing Library; dev proxy for `/api`
- `GET /api/v1/health` with a request spec; React renders an app shell that calls it
- Rails fallback route that serves `public/index.html` for non-API paths
- GitHub Actions: separate backend and frontend jobs (lint + test)
- Deploy to EC2 with Kamal:
  - One multi-stage Dockerfile: a Node stage builds `frontend/`, and its output is copied into the Rails image's `public/`
  - kamal-proxy serves the domain with Let's Encrypt HTTPS
  - PostgreSQL runs as a Kamal accessory with a persistent volume
  - Secrets come from `.kamal/secrets` via ENV and are never committed
- README: purpose, stack, local setup, how to run tests, live URL

Commits: `chore(backend): rails api with rspec and rubocop` · `feat(api): health endpoint` · `chore(frontend): react + vite + vitest` · `feat(ui): app shell calls health` · `ci: backend and frontend jobs` · `chore: kamal deploy to ec2` · `docs: readme setup`

**Done when:** the live URL shows the shell and CI is green.

**Result:** live at https://hrms.accruett.com with CI green.

**Deviations:**

- **Ruby 4.0.1 → 4.0.10.** Brakeman (run with `--exit-on-warn`, as in CI) flagged a critical CVE in 4.0.1, so Ruby was upgraded before the CI commit.
- **`database.yml` reads `DATABASE_HOST`, `DATABASE_USERNAME` and `DATABASE_PASSWORD` from ENV.** The local server needs a password, and CI uses the same variables for its PostgreSQL service.
- **Extra lint commit:** `rubocop-rspec` was installed but not loaded, and the Gemfile had lint offenses.
- **Dockerfile moved to the repo root** so one build can see both `backend/` and `frontend/`. Kamal still runs from `backend/` with the build context set to `..`.
- **Fallback route in its own commit** (`feat: serve react app from rails`), test-first, before the deploy commit.
- **Server IP and domain come from ENV** (`backend/.env`, gitignored; template in `backend/.env.example`), not from `deploy.yml`. Kamal uses its local registry (no Docker Hub account) and the EC2 `ubuntu` user with sudo.
- **TanStack Query deferred to M3.** One health call doesn't need it; `src/api/client.ts` is the shared fetch helper.
- **Commit `c4e5c71`** is titled `feat(ui): app shell calls health` but contains the Ruby upgrade and the CI workflow (the planned `chore(backend): upgrade ruby to 4.0.10` and `ci: backend and frontend jobs`). It was already pushed, so history was left as is.
- **Not done (future work):** PostgreSQL runs in a container on the same instance with no automated backups. Production would use RDS or scheduled `pg_dump` to S3.

### M2 – Authentication ✅

**Goal:** nothing is visible without logging in.

- `bin/rails generate authentication`; seeded HR Manager user (credentials from ENV)
- Request specs: API returns 401 without a session; login/logout work
- React: login page, route guard, logout button

Commits: `feat(auth): session login for HR manager` · `feat(ui): login page and protected routes`

**Done when:** logged-out users are sent to login, and logged-in users see the shell.

**Result:** the session API (`GET`/`POST`/`DELETE /api/v1/session`) and the React login page, route guard and logout are live. Every API controller requires login by default.

**Deviations:**

- **Generator output trimmed for an API.** `bin/rails generate authentication` targets HTML apps. The concern now returns 401 JSON instead of redirecting, the session controller moved to `Api::V1` and returns JSON, and the generated password reset (controller, mailer, views) and Action Cable connection were removed: password reset is out of scope.
- **Cookies added back to the API stack** (`ActionDispatch::Cookies` middleware and `ActionController::Cookies`). The session cookie is signed, httponly and `SameSite=Lax`, and `Secure` in production through `force_ssl`. CSRF protection: state-changing API requests must be `Content-Type: application/json` (415 otherwise). An HTML form can't send JSON, and a cross-origin JSON request needs a CORS preflight that we never allow. `SameSite=Lax` alone wasn't enough: it is per site, so sibling subdomains count as same-site, and login needs no cookie at all (login CSRF). No CSRF token needed.
- **`FrontendController` inherits from `ActionController::API`**, not `ApplicationController`, so the login requirement and future API behaviour (JSON errors, pagination) never apply to the HTML fallback. `ApplicationController` stays "API, login required" with no exceptions; `HealthController` opts out explicitly.
- **Seed credentials:** production reads `HR_MANAGER_EMAIL` / `HR_MANAGER_PASSWORD` (passed through Kamal secrets) and stops if they are missing; development falls back to `hr@example.com` / `password`.
- **CI prepares the test database with `db:create db:schema:load`** instead of `db:prepare`, which also runs the seed on a new database. The seed aborted in CI, and seed rows would sit outside the specs' transactions.
- **Extra commits:** `fix(ui): handle auth edge cases in login and logout` came from code review (only a 401 means logged out, logout when the session had already ended, a disabled button while logging out, unexpected response bodies). `chore(deps): remove unused image_processing gem` removed a `rails new` default that nothing uses.
- **Moved to M3:** sending the user back to login when any later API call returns 401 (a session that expires while the app is open). M3 brings the first data endpoints and TanStack Query, where this belongs.
- **Not done (future work):** a retry button when the first session check fails ("Reload the page" for now); sessions don't expire on the server (the cookie is permanent until logout).

### M3 – Employee list and seed

**Goal:** HR sees all 10,000 employees, a page at a time.

- Migrations and models for `currencies`, `countries`, `departments` and `job_titles`, seeded idempotently (ECB rates of 1 December 2026)
- Migrations for `employees` and `salary_changes` with the foreign keys, indexes and check constraints in [ARCHITECTURE.md](ARCHITECTURE.md)
- Model validations with specs (required fields, uniqueness, salary > 0, hire date not in the future)
- Deterministic seed: fixed random seed, `insert_all`, 10,000 employees, each with 1–3 salary changes, finishing in seconds
- Carried over from M2: a 401 from any API call clears the user and sends them to login
- `GET /api/v1/employees` with pagination (Pagy) and a request spec
- React: paginated table (code, name, title, department, country, salary with currency, status)

Commits: `feat: currency, country, department and job title reference data` · `feat: employee and salary change models` · `feat: deterministic seed of 10k employees` · `feat(api): paginated employee list` · `feat(ui): employee list page`

**Done when:** the list loads quickly with 10k rows. Record timings in README.

**Deviations (decided before starting):**

- **Reference data in tables, not `config/compensation.yml`.** Countries, currencies (with their USD rate), departments and job titles are seeded tables with foreign keys from `employees`. Foreign keys keep values consistent, USD cost by department can join the rate in SQL, and filter dropdowns read small tables. HR picks departments and job titles from these fixed lists; managing them in the UI is left out of v1.
- **Rate as a column on `currencies`**, not a separate `exchange_rates` table: v1 has one fixed rate per currency.

### M4 – Search, filter, sort

- `Employees::Search` query object: name or code search (`ILIKE`), filters for country, department, job title and status, sort by name or salary (whitelisted)
- Specs per filter and combination; an unknown sort falls back to the default
- React: search box (debounced), filter selects, sortable columns, filter state kept in the URL

Commits: `feat: employee search query object` · `feat(api): list filters and sort` · `feat(ui): search, filters and sort`

### M5 – Create and edit employee

- `POST` / `PATCH /api/v1/employees`; the creation salary becomes the first salary change; the code is generated
- Errors returned as `{ errors: { field: [...] } }`; request specs for the happy path and each validation
- React: create/edit form showing errors next to fields; employee detail page

Commits: `feat(api): create and update employee` · `feat(ui): employee form and detail page`

### M6 – Salary changes and history

- `SalaryChanges::Record`: validates the effective date (between hire date and today), inserts the change and updates `current_salary` to the latest effective date, all in one transaction
- Specs: a back-dated change does not overwrite a newer current salary; an invalid date is rejected
- `POST /api/v1/employees/:id/salary_changes`; history in the employee detail response
- React: "Record salary change" form and history table on the detail page

Commits: `feat: record salary change service` · `feat(api): salary change endpoint` · `feat(ui): salary history and change form`

### M7 – Mark as leaver

- `Employees::MarkAsLeft`: leaving date between hire date and today; status becomes left; no delete
- Specs, endpoint, and a React action on the detail page

Commits: `feat: mark employee as left` · `feat(ui): mark as leaver action`

### M8 – Insights: pay in a country

- `Insights::PayDistribution` (country, optional job title): headcount, min, P25, median, average, P75, max in local currency and USD; active employees only
- Specs against small hand-built datasets with known answers (including an odd/even median and the single-employee case)
- React: insights page with country and job title selectors and a stats card; small headcount flagged

Commits: `feat: pay distribution insight` · `feat(api): insights endpoint` · `feat(ui): pay distribution view`

### M9 – Insights: cross-country and cost

- `Insights::CountryComparison`: the same stats per country in USD
- `Insights::CostBreakdown`: headcount and total cost by country and by department, in USD
- Rates and their "as of" date returned with every USD figure and shown in the UI
- Specs with hand-built data, plus a conversion-consistency spec

Commits: `feat: country comparison insight` · `feat: cost breakdown insight` · `feat(ui): comparison and cost views`

### M10 – CSV export

- `EmployeeCsv` reuses `Employees::Search`, so the export equals the filtered list; cells starting with `= + - @` are escaped
- Specs for the columns, filter parity and formula injection
- React: "Export CSV" button that passes the current filters

Commits: `feat: employee CSV export` · `feat(ui): export button`

### M11 – Polish, docs, demo

- Check timings against the ~300 ms goal and add any missing index; filter salary params out of logs
- Empty and error states in the UI
- README final pass: features, architecture, trade-offs, performance notes, how AI was used (link to `AI_PROMPTS.md`)
- `docs/ARCHITECTURE.md`: add the request flow and deployment next to the data model
- Record the demo video and link it in the README

Commits: `perf: ...` · `chore: ui empty and error states` · `docs: architecture and trade-offs` · `docs: demo link`

## Living documents

| File                    | Updated when                                                   |
| ----------------------- | -------------------------------------------------------------- |
| `README.md`             | Every milestone: feature list, setup, decisions, live URL      |
| `docs/AI_PROMPTS.md`    | Every milestone: key prompts, what was accepted/changed, lessons |
| `docs/REQUIREMENTS.md`  | Only if scope changes (moving an item into "left out")          |
| `docs/plan.md`          | Tick milestones off; note any deviation and why                  |
