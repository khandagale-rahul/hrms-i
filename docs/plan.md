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
  - `current_salary` is a denormalised copy of the latest salary change, kept in step inside one transaction, so the list can filter and sort without joining `salary_changes` (the salary sort joins the small currency table to compare in USD, see M4).
  - The rate belongs to the currency; USD figures are `amount * usd_rate`, computed when read.
- **Logic lives in POROs:** `Insights::*` query objects (SQL aggregation in exact `numeric`; see M8), `SalaryChanges::Record`, `Employees::MarkAsLeft`, `EmployeeCsv`. Controllers stay thin.
- **Frontend:** React + TypeScript + Vite, TanStack Query, React Router, Mantine. Four screens: login, employee list, employee detail/edit, insights.
- **Testing:** RSpec (models, services, request specs) and Vitest + Testing Library.

## Milestones

| #   | Milestone                     | Budget | Status |
| --- | ----------------------------- | ------ | ------ |
| M0  | Requirements and plan         | –      | done   |
| M1  | Walking skeleton              | 1.5 h  | done   |
| M2  | Authentication                | 0.5 h  | done   |
| M3  | Employee list and seed        | 1.5 h  | done   |
| M4  | Search, filter, sort          | 1 h    | done   |
| M5  | Create and edit employee      | 1 h    | done   |
| M6  | Salary changes and history    | 1 h    | done   |
| M7  | Mark as leaver                | 0.5 h  | done   |
| M8  | Insights: pay in a country    | 1 h    | done   |
| M9  | Insights: cross-country, cost | 1 h    | done   |
| M10 | CSV export                    | 0.5 h  | done   |
| M11 | Polish, docs, demo            | 1 h    | done   |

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

### M3 – Employee list and seed ✅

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
- **No `employments` table** for leaving and re-joining. Re-hiring is out of scope, and a table of employment periods would add a join to every list, filter and insight query. Adding it later is one migration: create `employments` from each employee's `hire_date`, `left_on` and `status`, and keep those columns on `employees` as a copy of the latest employment (like `current_salary`). Salary history already belongs to the employee, so it carries across a re-hire.

**Result:** HR logs in and sees all 10,000 seeded employees, 25 to a page, with salaries in local currency. The seed loads 10,000 employees and 20,023 salary changes in about 1.2 s, and the list API answers in about 8 ms per page locally (first, middle or last page). An API call that returns 401 sends the user to login and back to the same page afterwards.

**Deviations (during the milestone):**

- **The employee code is a stored generated column** built from `id` (`EMP-00001`, wider past 99,999), not a separate sequence with a column default. A custom sequence isn't recorded in `schema.rb`, and CI builds the test database with `db:schema:load`. The generated column is recorded, needs no locking, and bulk inserts get codes too.
- **Foreign keys use the PostgreSQL default**, not `on_delete: :restrict`. Both block deleting a referenced row, but Rails raises a restrict violation as a generic `StatementInvalid` instead of `ActiveRecord::InvalidForeignKey`. A spec caught this.
- **Case-insensitive uniqueness in the database too:** department and job title names and employee emails have unique indexes on `lower(...)`, matching the model validations. The leaving date has a check constraint (not before the hire date) with a matching validation, so bad input is a field error rather than a 500.
- **Salary amounts filtered from logs in M3**, not M11: `salary` (which also matches `current_salary`) and `amount` are in `filter_parameters`, and the seed silences SQL logging because bulk inserts write values into the SQL text.
- **An invalid `?page=` returns 400.** Pagy 43 quietly treats a bad page as page 1, so `ApplicationController#paginate` checks it and `rescue_from` returns the error. A page past the end returns an empty list with the page details.
- **Salaries cross the API as two-decimal strings** (`"54000.50"`). The UI formats the string with `Intl.NumberFormat` and never converts it to a JS number.
- **Mantine, light theme only.** Following the system's dark mode without a flash needs an extra script in `index.html`; left for later. The login page and header were restyled with Mantine, and the placeholder home page and its health call were removed (the health endpoint stays for uptime checks).
- **401 handling counts sessions.** Each request remembers the session it was sent in, so a late 401 from before a new login can't log the user out again. Code review found this race.
- **Deferred to the milestones that own them:** salary change dates between the hire date and today (M6), leaving dates not in the future (M7), and keeping `current_salary` in step with the latest salary change through services (M5, M6; the seed already does). "Today" is the server's UTC date, so a same-day hire entered early in the morning east of UTC can be rejected as "in the future"; noted for M11.
- **Extra commit:** `docs: data model and architecture diagram` (`ARCHITECTURE.md`), before the M3 code.

### M4 – Search, filter, sort ✅

- `Employees::Search` query object: name or code search (`ILIKE`), filters for country, department, job title and status, sort by name or salary (whitelisted)
- Specs per filter and combination; an unknown sort falls back to the default
- React: search box (debounced), filter selects, sortable columns, filter state kept in the URL

Commits: `feat: employee search query object` · `feat(api): list filters and sort` · `feat(ui): search, filters and sort`

**Result:** HR searches by name or code, filters by country, department, job title and status, and sorts by name or salary. Everything is in the URL, so links, refresh and Back work. Every list request answers in under 20 ms locally on the 10,000 seeded employees (README has the timings).

**Deviations:**

- **Salary sorts by its USD value**, not the stored local amount: sorting the raw column would put ¥10,580,000 above £54,000. The query joins `countries` and `currencies` and orders by `current_salary * usd_rate`; filtered to one country, the order is the same as sorting by the local amount. The list shows "Salaries are sorted by their value in USD" while this sort is on. This is the one list query with a join (the plan said the list "sorts without a join"; it still never joins `salary_changes`); it takes about 20 ms on 10,000 rows.
- **New endpoint `GET /api/v1/reference_data`** (countries with currency, departments, job titles, each by name) for the filter dropdowns. Not in the plan, but the dropdowns need it, and the M5 employee form reuses it.
- **Queries are plain Rails or plain SQL**, not Arel node building: `where(country_id: …)`, `where("full_name ILIKE :pattern OR …", pattern:)`, and `Arel.sql` only for the fixed salary order strings (Rails requires it for raw SQL in `order`). One fixed string per direction, so nothing is interpolated into SQL and Brakeman stays clean.
- **Lenient params:** blank filters, an unknown status, sort or direction are ignored; the controller's `params.permit` drops lists and objects (`?country_id[x]=1`). The default order is employee code, and every sort ends with the id so pages are stable.
- **No new indexes.** `ILIKE '%…%'` can't use a b-tree index, but scanning 10,000 rows takes milliseconds. A `pg_trgm` index is the step for a much larger table.
- **"Clear filters" clears the search and filters but keeps the sort.**
- **Mantine runs with `env="test"` in component tests** (`renderWithProviders`), which turns off transitions and portals so dropdown options can be clicked.
- **Code review fixes:** the search box follows Back and Forward, and a search still being typed can't undo a Back; a trailing space doesn't jump to page 1; a loading sign (not a wrong "no results" message) shows while new results load; an error shows if the filter options fail to load.
- **Not done (future work):** the job title dropdown lists every title whatever department is chosen. Titles have no department in the database (only the seed pairs them), so some combinations always return nothing. Linking titles to departments is a data model change for later.

### M5 – Create and edit employee ✅

- `POST` / `PATCH /api/v1/employees`; the creation salary becomes the first salary change; the code is generated
- Errors returned as `{ errors: { field: [...] } }`; request specs for the happy path and each validation
- React: create/edit form showing errors next to fields; employee detail page

Commits: `feat(api): create and update employee` · `feat(ui): employee form and detail page`

**Result:** HR adds an employee (the code is generated and the salary becomes the first salary change), opens any employee's page from the list, and edits their details. Rails' errors show under each field.

**Deviations:**

- **Logic in services:** `Employees::Create` and `Employees::Update` (in `app/services/`) keep the controller thin. The plan only named services for M6 and M7.
- **Editing the hire date moves the starting salary.** The first salary change is dated the hire date, so a corrected hire date moves it too, in the same transaction. The new date must be before any later salary change ("must be before the salary change on 1 April 2025"). Chosen over leaving the salary in place, which would make a hire date entered too early impossible to fix.
- **A country change must keep the currency.** Code review found that changing the country (India → US) silently turned ₹1,200,000 into $1,200,000, history included, because amounts take their currency from the country. Edits now allow only a country with the same currency; moving someone to another currency is listed as left out in REQUIREMENTS.md.
- **The edit locks the employee row**, so two edits at once can't both move the starting salary from an old hire date (code review).
- **A duplicate email caught by the unique index** (two saves racing past the validation) is an email field error, not a 500.
- **Salary, status and leaving date are not editable here.** They belong to M6 and M7; the API ignores them on update.
- **Error keys match the params** (`country_id`, not `country`), via `ValidationErrorsSerializer`, so React puts each message under its field without a mapping. A blank field gets only "can't be blank" (not also "is invalid" or "is not a number"), and a future hire date says "can't be in the future".
- **`rescue_from` for `RecordNotFound` (404) and `ParameterMissing` (400)** in `ApplicationController`, as `{ error }`.
- **Rails is the only validator.** Form fields show an asterisk but have no browser validation (`noValidate`), so every rule and message comes from Rails.
- **The form's country list is not narrowed by currency on edit.** Rails' error explains the rule; React doesn't repeat it.
- **Code review fixes (UI):** errors for fields the form doesn't show are named ("Left on must be …"); leaving the form while a save is running no longer redirects afterwards; a failed background refresh doesn't put an error over a loaded page; `formatDate` doesn't roll impossible dates over.
- **Not done (future work):** after editing a leaver's hire date to after their leaving date, the error reads "Left on must be greater than or equal to …"; M7 owns leaving dates and will word it better. A new top-level `app/` folder (`app/services`) needs a Rails server restart in development.

### M6 – Salary changes and history ✅

- `SalaryChanges::Record`: validates the effective date (between hire date and today), inserts the change and updates `current_salary` to the latest effective date, all in one transaction
- Specs: a back-dated change does not overwrite a newer current salary; an invalid date is rejected
- `POST /api/v1/employees/:id/salary_changes`; history in the employee detail response
- React: "Record salary change" form and history table on the detail page

Commits: `feat: record salary change service` · `feat(api): salary change endpoint` · `feat(ui): salary history and change form`

**Result:** on the employee page, HR records a new salary with an effective date and sees the full history, newest first. The latest effective date sets `current_salary`, so a back-dated change corrects history without replacing a newer salary, and the list shows the new salary.

**Deviations:**

- **History in every single-employee response**, not only `show`: create, update and the new `POST /api/v1/employees/:employee_id/salary_changes` return `salary_history` too, so the detail page's cached employee has the same shape whatever filled it. The list leaves it out.
- **Leavers can still get a back-dated change**, up to their leaving date, to correct history. A change after the leaving date is rejected.
- **History is append-only.** A second change on the same date is rejected ("already has a salary change on this date"), not replaced, and past changes can't be edited or deleted, so a wrongly entered starting salary can't be corrected in the app. Listed as left out in REQUIREMENTS.md.
- **The employee row is locked** while a change is recorded (as in `Employees::Update`), so two changes at once can't leave `current_salary` behind, and the dates are checked against the employee as saved. The unique `(employee_id, effective_on)` index still backs it: a violation is a field error, not a 500.
- **`current_salary` is written with `update_columns`**, so an unrelated employee rule that no longer holds on an old row can't turn a valid raise into a 500.
- **"Today" is the server's UTC date** for salary dates too (see M3).
- **Code review fixes (UI):** a background refetch that started before a save can no longer put the old salary back (queries are cancelled before the saved employee is cached; the same fix went into the employee edit form as a separate commit); the change form starts empty for each employee; the date hint names the leaving date for a leaver.
- **One code review round per step** in this milestone (the user's call), instead of up to two.
- **Not done (future work):** an impossible date sent straight to the API (`2025-02-30`) reads "can't be blank"; the form's date picker can't send one. The date range rules live in the service, so a direct `SalaryChange` write (console) skips them.

### M7 – Mark as leaver ✅

- `Employees::MarkAsLeft`: leaving date between hire date and today; status becomes left; no delete
- Specs, endpoint, and a React action on the detail page

Commits: `feat: mark employee as left` · `feat(ui): mark as leaver action`

**Result:** on an active employee's page, HR clicks "Mark as leaver", picks a leaving date and confirms. The status becomes "left", the leaving date shows on the page, and the row and its salary history are kept.

**Deviations:**

- **Endpoint is a nested resource:** `POST /api/v1/employees/:employee_id/leaving` (`{ leaving: { left_on } }`), like `salary_changes`, not a `mark_as_left` member route. It returns 200 with the employee and history: it changes the employee rather than creating a row.
- **The leaving date can't be before the latest salary change.** M6 refuses salary changes after the leaving date, so this keeps a raise from appearing after someone left ("must be on or after the latest salary change (1 April 2025)").
- **Marking a leaver twice is refused** ("This employee has already left", a `base` error). Undoing a leaver stays out, with re-hiring.
- **`status` and `left_on` are written with `update_columns`** under a row lock, as in M6, so an unrelated rule that no longer holds on an old row can't block leaving. The database check constraints still back the leaving rules.
- **M5's wording fixed:** a leaver's hire date edited past the leaving date now reads "must be on or before the leaving date (31 January 2025)" under the hire date, not "Left on must be …". When a later salary change also blocks the date, only that message shows.
- **The confirmation is a dialog** with the date field, not a separate "are you sure" step. Errors other than the date (such as "already left" from another tab) show in the dialog and reload the employee.
- **Code review fixes:** no `left_on` error the edit form can't show; the rejected date isn't left on the employee object; the page reloads when the employee already left elsewhere; the dialog can't be closed while a save runs.
- **Not done (future work):** the employee page caches data under the URL's id but saves write under the numeric id, so `/employees/07` wouldn't update after a save (also in the edit and salary forms; for M11). "Today" is still the server's UTC date (see M3). An impossible date sent straight to the API reads "can't be blank", as in M6.

### M8 – Insights: pay in a country ✅

- `Insights::PayDistribution` (country, optional job title): headcount, min, P25, median, average, P75, max in local currency and USD; active employees only
- Specs against small hand-built datasets with known answers (including an odd/even median and the single-employee case)
- React: insights page with country and job title selectors and a stats card; small headcount flagged

Commits: `feat: pay distribution insight` · `feat(api): insights endpoint` · `feat(ui): pay distribution view`

**Result:** an "Insights" link in the header opens "Pay in a country". HR picks a country and optionally a job title (both kept in the URL) and sees the headcount, then min, 25th percentile, median, average, 75th percentile and max in local currency and USD, with the rate and its date. Groups of fewer than 5 are flagged; an empty group says so.

**Deviations:**

- **Two commits, not three:** the query and the endpoint went in one (`feat: pay distribution insight`), and the UI went in with the docs.
- **Percentiles in exact decimals, not `percentile_cont`.** PostgreSQL's `percentile_cont` works in double precision, so it could round a half cent the wrong way. The query sorts the salaries into an array and interpolates the same way, in `numeric`. One raw SQL string (`find_by_sql`, bound params only), with a worked example in its comment. On the seed data it gives the same quartiles as `percentile_cont`.
- **USD figures come from the exact values,** rounded to the cent once, after converting. Rounding the local figure first could make the USD one a cent off; a spec pins the case.
- **It's a query object** (`app/queries/insights/`), as it only reads.
- **The endpoint is `GET /api/v1/insights/pay_distribution?country_id=&job_title_id=`.** A missing or list-valued id is a 400, an unknown one a 404, and a blank job title means every job title. Rails decides `small_group` (under 5); React only shows it.
- **No country is picked by default:** the page asks for one first.
- **Not done:** a composite index on `(country_id, status, job_title_id)`; the query takes ~1 ms on the largest country (2,793 people), so M11 can decide. An id like `1abc` is read as `1`, as on every Rails endpoint.

### M9 – Insights: cross-country and cost ✅

- `Insights::CountryComparison`: the same stats per country in USD
- `Insights::CostBreakdown`: headcount and total cost by country and by department, in USD
- Rates and their "as of" date returned with every USD figure and shown in the UI
- Specs with hand-built data, plus a conversion-consistency spec

Commits: `feat: country comparison insight` · `feat: cost breakdown insight` · `feat(ui): comparison and cost views`

**Result:** the Insights page has three tabs (kept in the URL as `?view=`): "Pay in a country" (M8), "Compare countries" and "Cost". The comparison shows every country's min, quartiles, average and max in USD, optionally for one job title, with each country's rate and small groups flagged. Cost shows the headcount and annual salary cost by country (local and USD) and by department (USD), with the total. Both queries take ~1 ms on the seed.

**Deviations:**

- **Two commits, not three:** both insights went into one backend commit; the UI went in with the docs.
- **The M8 query now groups by country (`Insights::PayStats`).** The same SQL serves one country (M8) and every country (M9), so the comparison is one query, not one per country. The M8 specs pass unchanged.
- **The comparison takes an optional job title.** Comparing whole countries mixes their job mix; "Software Engineer in each country" is the like-for-like question. It sends USD only (local figures are on the M8 view) and sorts by USD median, highest first.
- **Cost uses one `GROUPING SETS` query** for the by-country, by-department and overall rows. USD totals are exact sums rounded once, so rounded rows may not add up to the rounded total to the cent; the page says so. A country's USD total is worked out from the rate the response shows (review finding), so the two always agree.
- **Rates sit on the country rows.** The total and department costs mix currencies, so they carry no single rate; the page points to the per-country rates and their date.
- **Small groups are flagged, not hidden,** as in M8: a country with one person in a job title shows that salary, which the HR Manager can see anyway.

### M10 – CSV export ✅

- `EmployeeCsv` reuses `Employees::Search`, so the export equals the filtered list; cells starting with `= + - @` are escaped
- Specs for the columns, filter parity and formula injection
- React: "Export CSV" button that passes the current filters

Commits: `feat: employee CSV export` · `feat(ui): export button`

**Result:** `GET /api/v1/employees.csv` takes the list's query params and returns every matching employee, in the list's order, as `employees-YYYY-MM-DD.csv`. The employee list has an "Export CSV" button that downloads it with the current search, filters and sort. All 10,000 employees export in ~0.5 s (1.2 MB).

**Deviations:**

- **Same URL as the list, in CSV format,** not a separate `export` route. The controller branches on `request.format.csv?` instead of `respond_to`: API controllers don't include `MimeResponds`, and adding it would turn requests without an `Accept` header into 406s. The JSON list is unchanged.
- **Cells starting with tab and carriage return are escaped too**, as the OWASP CSV-injection guidance lists them. A UTF-8 byte order mark makes Excel read accented names correctly.
- **`EmployeeCsv` lives in `app/serializers/`**, next to `EmployeeSerializer`: it is another shape of the same data.
- **The button downloads through the API client, not a plain link** (review finding). The first version was an `<a download>`: on an expired session or a server error the browser saved the error body as the CSV and the app didn't notice. Now `getFile` in `client.ts` shares the JSON calls' error handling (a 401 ends the session, Rails' message shows in an alert), the button shows a loading state while the file is built, and the blob is saved under the server's filename.
- **Not streamed (decided).** The file is built in memory and sent with `send_data`. Streaming was considered and dropped:
  - At 10,000 rows the file is 1.2 MB and takes ~0.5 s, so memory and time are not a problem.
  - Streaming only saves memory if rows are read in batches, and `find_each` / `in_batches` force id order, which breaks "same sort as the list". Keeping the sort needs offset or keyset batching over the search order, which can skip or repeat a row if employees change during the download.
  - Once a stream starts the 200 is sent, so an error halfway gives a truncated file that looks complete; today an error is a proper error response.
  - kamal-proxy and Thruster may buffer the response anyway.
  - If headcount grows by an order of magnitude, the next step is a background job that writes the file and offers a download link, rather than streaming inside the request.

### M11 – Polish, docs, demo ✅

- Check timings against the ~300 ms goal and add any missing index (salary params are already filtered from logs since M3)
- Empty and error states in the UI
- README final pass: features, architecture, trade-offs, performance notes, how AI was used (link to `AI_PROMPTS.md`)
- `docs/ARCHITECTURE.md`: add the request flow and deployment next to the data model
- Time zone for "today" in date validations (see M3 deviations)
- Record the demo video and link it in the README

Commits: `perf: ...` · `chore: ui empty and error states` · `docs: architecture and trade-offs` · `docs: demo link`

**Result:** date rules use Kolkata's date, the date pickers stop at today, salary fields take only decimal amounts, and a page that fails to render shows a message with a Reload button. `ARCHITECTURE.md` has the request flow and deployment diagrams, and the README has a final pass with trade-offs and future work.

**Deviations:**

- **Two commits:** `fix: kolkata time zone, input limits and page error boundary` and `docs: architecture, trade-offs and final readme`. No `perf` commit (see indexes below).
- **"Today" is Kolkata's date** (`config.time_zone = "Asia/Kolkata"`), where the HR Manager works, instead of the server's UTC date. Before, a hire entered before 05:30 IST on the day was refused as "in the future". Considered "today anywhere on Earth" (UTC+14), which needs no setting but lets a date through up to a day early; the HR Manager's zone is the plain answer for one user. No database constraint uses `CURRENT_DATE`, and the API sends no timestamps, so nothing else changes. With users in several zones, the zone would move to the user.
- **React now limits input, Rails still validates.** Asked for during this milestone: the date pickers stop at today in Kolkata (`src/inputRules.ts` repeats the zone; at the leaving date for a leaver's salary change), and salary fields take only digits and one point with up to 2 decimals (10 digits, as `decimal(12,2)`). A refused keystroke or paste shows a hint under the field, so a dropped comma can't turn `54000,50` into `5400050` unnoticed; commas are not stripped, because a comma can be a thousands or a decimal separator. Rails' validations are unchanged and remain the source of truth.
- **Empty and error states:** every list, page and insight already had them (added milestone by milestone). The gap was a render crash, which showed a blank page; an error boundary around the page now shows a message and a Reload button. It tries again when the URL changes (another page, tab or filter) without remounting the page on every search keystroke (review finding).
- **No new indexes.** Every list and insight request is between 1 and 20 ms on 10,000 employees, far under the ~300 ms goal. The composite `(country_id, status, job_title_id)` index left open in M8 would save under a millisecond, so it isn't worth the write cost and the extra schema; a trigram index for search is the step if the table grows by orders of magnitude.
- **The `/employees/07` cache key (M7) was already fixed** (`fix(ui): one cache key for an employee whatever the URL id`).
- **Not done:** a form left open past midnight keeps yesterday as the pickers' limit (Rails accepts the new day); a salary typed with a trailing point (`54000.`) gets Rails' "is not a number"; on a leaver's edit page the hire date picker stops at today, not at the leaving date (Rails' error covers it); phones whose keyboard has only a decimal comma can't type cents.

## Living documents

| File                    | Updated when                                                   |
| ----------------------- | -------------------------------------------------------------- |
| `README.md`             | Every milestone: feature list, setup, decisions, live URL      |
| `docs/AI_PROMPTS.md`    | Every milestone: key prompts, what was accepted/changed, lessons |
| `docs/REQUIREMENTS.md`  | Only if scope changes (moving an item into "left out")          |
| `docs/plan.md`          | Tick milestones off; note any deviation and why                  |
