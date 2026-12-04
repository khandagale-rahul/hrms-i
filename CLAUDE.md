# CLAUDE.md

Instructions for AI assistants working on this repo.

## Project

Salary management app for an HR Manager (10,000 employees, several countries). It's a take-home assessment: keep the app simple while showing good engineering — TDD, clean architecture, incremental commits, product thinking.

Read before starting work:
- `docs/REQUIREMENTS.md`: scope and what is deliberately left out (don't add features outside it)
- `docs/plan.md`: milestones, architecture, definition of done, and deviations so far. Find the current milestone in the README progress list.
- `docs/ARCHITECTURE.md`: data model, table constraints, request flow and deployment, and the decisions behind them. Read it before changing tables.

## Current status

- **All milestones (M0–M11) are done; v1 is complete.** Live at https://hrms.accruett.com; CI is green.
- **Left for the user:** record the demo video and replace "_link to be added_" in the README. Any later work is outside the v1 plan: agree its scope first (see "Trade-offs and future work" in the README).

## Layout

- `backend/`: Rails 8 API on Ruby 4.0.10 + PostgreSQL, RSpec, RuboCop (omakase + rubocop-rspec)
- `frontend/`: React + TypeScript (Vite) on Node 26, Vitest + Testing Library
- One origin: Vite proxies `/api` to Rails in development. In production, the root `Dockerfile` builds `frontend/` into the Rails image's `public/`, and `FrontendController` serves `index.html` for non-API HTML requests.
- CI: `.github/workflows/ci.yml` with a backend job (rubocop, brakeman, bundler-audit, rspec on Postgres 17) and a frontend job (lint, test, build).
- Deploy: Kamal from `backend/` to EC2 (user `ubuntu`), local registry, PostgreSQL 17 as an accessory (`hrms-db`). The server IP and domain come from the gitignored `backend/.env` (template: `backend/.env.example`), never from committed files.

## How we work

- **Plan, approve, then change.** For every step: present a short plan (goal, changes, checks, what's out of scope) and wait for the user's approval. Then make the changes, run the checks, and suggest a commit message. The user reviews and commits. If the work turns up something outside the approved plan, stop and ask before doing it.
- **Vertical slices.** Each milestone delivers one feature end to end (DB → API → UI).
- **TDD.** Write the failing spec first, then make it pass, then refactor. Backend logic goes in POROs (query objects, services); keep controllers thin. React only displays data and the errors Rails returns.
- **The user runs generators and makes all commits.** Give the commands; don't run `rails g`, `rails new`, `npm create` or `git commit` yourself.
- **Code review after each change.** After the checks pass, run the `code-review` skill on the diff before handing over a commit message. Fix real findings (ask first if a fix is outside the approved plan), and list the ones deliberately left with a reason. Stop when a round finds only nits, and after **2 rounds at most**: fix round 2's real findings, rerun the checks, and hand over without a third round.
- **Small steps.** Stop at each commit point and hand over a commit message.
- **Milestone end.** Update the docs below, update this file (status, conventions), and tell the user clearly that the milestone is complete.
- **Keep instructions simple:** the plainest steps, no git history rewriting.

## Commit messages

- Run `git diff --staged` (or check `git status`) **before** writing a message. Never write one from memory.
- Describe **only the changes in the diff**: no reasons, goals or narrative.
- Format: a type-prefixed subject (`feat`, `fix`, `test`, `chore`, `docs`, `ci`, `perf`, with an optional scope like `feat(api):`), then a few plain bullets saying what the commit does. Don't name each file.
- Don't list what a generator creates by default (e.g. Kamal, RuboCop from `rails new`); list only what was added or changed on top of it.

## Every milestone also updates

- `README.md`: progress checklist, features, setup steps, live URL
- `docs/AI_PROMPTS.md`: key prompts, AI output, decision, lesson
- `docs/plan.md`: tick the milestone; note any deviation and why
- `CLAUDE.md`: current status and any new conventions

## Conventions

- **Backend specs:** request specs need `type: :request` (spec types aren't inferred from folders). Use `:aggregate_failures` when an example has several expectations (rubocop-rspec).
- **Local database:** `config/database.yml` reads `DATABASE_HOST`, `DATABASE_USERNAME` and `DATABASE_PASSWORD` from ENV. The user's shell sets them.
- **Ruby via rvm:** use `rvm use ruby-4.0.10` (the full name) if the shell isn't already on it.
- **API routes:** under `namespace :api { namespace :v1 }`; controllers in `app/controllers/api/v1/`.
- **Authentication:** API controllers inherit from `ApplicationController`, which requires login (cookie session, `Authentication` concern). Opt out only with `allow_unauthenticated_access`. A missing session gets `401 { error: "Not logged in" }`. `FrontendController` inherits from `ActionController::API` on purpose, outside the API stack. `Current.user` is the logged-in user.
- **JSON only:** `ApplicationController` rejects POST/PUT/PATCH/DELETE without `Content-Type: application/json` (415). This is the CSRF defence, so don't loosen it. Request specs send `as: :json`; `src/api/client.ts` sets the header on every non-GET request.
- **API errors:** Rails returns `{ error: "..." }`, or `422 { errors: { field: [...] } }` for validation, built by `ValidationErrorsSerializer` (keys are param names: `country_id`, not `country`). `ApplicationController` turns `RecordNotFound` into 404 and `ParameterMissing` into 400. React shows Rails' messages as is; it writes its own text only when the network fails or the response is unusable.
- **Services:** writes that touch more than one row go through POROs in `app/services/` (e.g. `Employees::Create`, `Employees::Update`, `SalaryChanges::Record`, `Employees::MarkAsLeft`): `call` returns true/false and leaves errors on the record. A service that changes an employee's salary or dates locks the employee row (`lock!`) first. Write a denormalised column with `update_columns` so unrelated validations can't fail it. Turn a unique index violation into a field error (`Employee.duplicate_email?`). Request bodies are nested (`{ employee: {...} }`) and read with `params.expect`. Put each error on a field the form shows, or on `base` (shown as an alert); a state action that changes the employee (e.g. `POST /employees/:id/leaving`) is a nested singular resource returning 200 with the employee. A new top-level `app/` folder needs a dev server restart.
- **Frontend API calls:** go through `src/api/client.ts` (`getJson`, `postJson`, `patchJson`, `deleteJson`; `ApiError` with status, Rails' message and `fieldErrors`). One small module per resource with its types (e.g. `src/api/employees.ts`). Data is fetched with TanStack Query (`useQuery`); the retry rule is in `src/queryClient.ts` (no retry on 4xx). After a save, `await queryClient.cancelQueries(...)` before `setQueryData` for the same key, so an in-flight refetch can't put old data back. Tests stub `fetch` with `stubApi` from `src/test/stubApi.ts` (keyed by `"METHOD /path?query"`, the exact URL) and build data with `src/test/fixtures.ts`.
- **Frontend auth:** `useAuth()` (`src/auth/context.ts`) gives `user`, `login`, `logout`. New logged-in pages go as child routes under `RequireAuth` → `AppShell` in `App.tsx`. A 401 from any non-session call runs the `onUnauthorized` handler in `client.ts` once per session (a session generation counter ignores late 401s), which clears the user and the query cache.
- **Frontend UI:** Mantine components (light theme), no custom CSS beyond `index.css`. List state (page, search, filters, sort) lives in the URL (`useSearchParams`); any change other than the page drops `page`. Component tests render with `renderWithProviders` (`src/test/render.tsx`), which runs Mantine with `env="test"` (no transitions or portals). Mantine adds " *" to required labels, so tests find inputs with `getByLabelText(/^Email/)`; a `Select` is `getByRole('combobox', { name })`, then `findByRole('option', { name })`. Pages that load filter options need `'GET /api/v1/reference_data': referenceData()` in `stubApi`.
- **Forms:** Rails validates everything: fields use `withAsterisk` (no `required`), the form has `noValidate`, and `fieldErrors` show under each field (see `src/components/EmployeeForm.tsx`). React may only limit what can be picked or typed: date inputs get `max={today()}` (`src/inputRules.ts`, Kolkata's date), and amount fields go through `useDecimalInput` (`src/useDecimalInput.ts`: digits and one point, up to 2 decimals), which shows a hint when it refuses input. Never drop input silently. Dates show with `formatDate` (`"1 March 2024"`). Employee pages are `/employees/new`, `/employees/:id`, `/employees/:id/edit`; tests render them with `renderEmployeeRoute` and read request bodies with `requestBody` (`src/test/employeeRoutes.tsx`).
- **Request specs:** `spec/support` is loaded by `rails_helper`; `log_in` (logs in through the session API) and `count_queries` are available in request specs.
- **Time zone:** `config.time_zone = "Asia/Kolkata"` (the HR Manager's zone), so `Date.current` in date rules is Kolkata's date; timestamps are stored in UTC. `APP_TIME_ZONE` in `src/inputRules.ts` must match it. Date specs use `travel_to` (`TimeHelpers` is included in `rails_helper`).
- **Errors in the UI:** `AppShell` wraps each page in `ErrorBoundary` (`resetKey` is the URL), so a render crash shows a message and a Reload button.
- **Seed:** `db/seeds.rb` is idempotent. The HR Manager comes from `HR_MANAGER_EMAIL` / `HR_MANAGER_PASSWORD` (dev default `hr@example.com` / `password`). Reference data (currencies with USD rates, countries, departments, job titles) is upserted from `db/seeds/reference_data.rb`; job titles map to departments in `lib/seeds/employees.rb`. `Seeds::Employees` (in `lib/seeds/`, autoloaded and specced) builds the 10,000 demo employees from a fixed random seed and as-of date and bulk-inserts them; `db/seeds/employees.rb` skips it when employees exist. Reset locally with `bin/rails db:seed:replant`.
- **Data model:** reference data lives in tables with foreign keys, not config. Give every database rule a matching model validation (so bad input is a field error, never a 500), and back rules that must hold for bulk inserts with a database constraint. Uniqueness that ignores case uses a `lower(...)` index. Use the default foreign key (not `on_delete: :restrict`), so Rails raises `ActiveRecord::InvalidForeignKey`. The employee code is a generated column; don't write it.
- **Money:** `decimal(12,2)` amounts, `decimal(20,10)` rates. The API sends amounts as two-decimal strings (`"54000.50"`); React formats them with `formatMoney` (`src/format.ts`) and never turns them into JS numbers. `filter_parameters` has `salary` (matching `current_salary`) and `amount`; silence SQL logging around bulk inserts of salaries.
- **Queries:** plain Rails (`where(key: value)`, `order(:col)`, `joins`) or raw SQL strings with bound params (`where("full_name ILIKE :pattern", pattern:)`). No Arel node building (`arel_table`, `.matches`). `Arel.sql` only around a fixed string where Rails requires it (raw SQL in `order`), never with interpolation. List filtering and sorting goes through query objects in `app/queries/` (e.g. `Employees::Search`); controllers pass `params.permit(...)`.
- **Insights:** read-only query objects in `app/queries/insights/`, aggregated in SQL in exact `numeric` (no `percentile_cont`: it works in floats). `Insights::PayStats` holds the pay stats SQL grouped by country (optional country and job title), used by `PayDistribution` (one country) and `CountryComparison` (every country); `CostBreakdown` is one `GROUPING SETS` query. Round to the cent only after converting to USD (`amount * usd_rate`), and round totals once from exact sums. Endpoints live under `namespace :insights` (`pay_distribution`, `country_comparison`, `cost_breakdown`, singular `show`); figures in a currency carry its `usd_rate` and `rate_date`, groups carry their headcount and `small_group` (decided by Rails), amounts are two-decimal strings (`null` when nobody matches), formatted by `InsightsFormat`. Read ids with `params.expect` so a list-valued id is a 400. The page is `/insights` with tabs in `?view=` (`pay`, `compare`, `cost`; switching drops the other params); each tab is a component in `src/components/insights/` sharing cells from `shared.tsx`. API module `src/api/insights.ts`; fixtures `payDistribution()`, `countryComparison()`, `costBreakdown()`.
- **CSV export:** `GET /api/v1/employees.csv` is the list's `index` in CSV format (`request.format.csv?`, not `respond_to`: API controllers don't include `MimeResponds`). It runs the same `Employees::Search` with no pagination and sends `EmployeeCsv` (`app/serializers/`) with `send_data`: UTF-8 BOM (written as `"\uFEFF"`, never a literal), two-decimal amounts, ISO dates, and a `'` before text starting with `= + - @`, tab or CR. Built in memory, not streamed (see M10 in `docs/plan.md`). React downloads it with `downloadEmployeesCsv(params)` (`src/api/employees.ts`) through `getFile` in `client.ts` (same error and 401 handling as the JSON calls; returns the blob and the `Content-Disposition` filename) and saves it with `saveFile` (`src/saveFile.ts`). Downloads never bypass the client with a plain `<a href>` to the API. Tests stub `URL.createObjectURL` and `HTMLAnchorElement.prototype.click` (jsdom can't save files).
- **Reference data:** `GET /api/v1/reference_data` (`ReferenceDataSerializer`) returns countries (with currency), departments and job titles by name, for dropdowns; the frontend module is `src/api/referenceData.ts`.
- **Lists:** controllers call `paginate(scope)` from `ApplicationController` (Pagy offset, 25 per page, `per_page` up to 100, `meta` with page details; an invalid `page` raises `InvalidPage` → 400). Eager-load what the serializer reads; request specs check the query count with `count_queries`. JSON shapes live in `app/serializers/` (plain Ruby, `as_json`). Single-employee responses use `EmployeeSerializer.new(employee, with_history: true)` (adds `salary_history`, newest first); the list doesn't.
- **Checks before handing over:** backend `bundle exec rspec`, `bin/rubocop`, `bin/brakeman --no-pager --exit-on-warn`; frontend `npm test`, `npm run lint`, `npm run build`.
- **Deploy:** from `backend/`: `set -a; source .env; set +a` then `bin/kamal deploy`. Boot runs `db:prepare`: migrations always, seeds only when it creates the database. For an existing database, seed with `bin/kamal app exec "bin/rails db:seed"`. The user runs deploys.

## Guardrails

- Never commit secrets: `backend/config/master.key`, `.env*`, `.kamal/secrets` values. Note that `rails new --skip-git` also skips `.gitignore`.
- Money is `decimal`, never float. Keep salary amounts out of logs.
- Design for extensibility (more roles, employee login later) without building it now.
