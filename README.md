# Salary Management

[![CI](https://github.com/khandagale-rahul/hrms-i/actions/workflows/ci.yml/badge.svg)](https://github.com/khandagale-rahul/hrms-i/actions/workflows/ci.yml)

A web app for ACME's HR Manager to manage salary data for 10,000 employees across several countries and to answer "how does the organisation pay its people?", replacing a set of Excel sheets.

**Live:** https://hrms.accruett.com · **Demo video:** _link to be added_

> **Status:** v1 complete (M0–M11). HR adds, views and edits employees, records salary changes, sees each employee's salary history, marks leavers, sees what a country pays, compares pay across countries in USD, sees the salary cost by country and department, and exports the list as CSV. See [progress](#progress).

## Features

- **Login:** the HR Manager logs in with email and password. Every API endpoint except the health check and login itself requires a session; the React app sends logged-out users to the login page. If the session ends while the app is open, the next API call sends HR to login and back to the same page afterwards. One seeded account, no sign-up or password reset (see [what's left out](docs/REQUIREMENTS.md#5-deliberately-left-out-and-why)).
- **Employee list:** all employees, 25 to a page, with code, name, job title, department, country, salary in the employee's local currency (e.g. £54,000.00, ¥10,580,000) and status (active or left). The page number is in the URL, so links, refresh and Back work.
- **Search, filter and sort:** search by name or employee code (as you type), filter by country, department, job title and status, and sort by name or salary. Salary sorts by its value in USD, so ¥10,580,000 and £54,000 compare fairly; the page says so when that sort is on. Search, filters, sort and page all live in the URL, so a link or a refresh shows the same list, and Back undoes a change. Any change starts again from page 1.
- **Add, view and edit employees:** an "Add employee" button opens a form for name, email, country, department, job title, hire date and salary (labelled with the country's currency). Each name in the list opens the employee's page, with an Edit button. The employee code is generated; the salary entered becomes the first salary change, dated the hire date. Rails validates everything and its errors show under each field (required fields, valid and unique email, hire date not in the future, salary above 0).
- **Safe edits:** correcting the hire date moves the starting salary with it, and can't move past a later salary change. The country can only change to one with the same currency, because salary amounts are stored in the country's currency. The salary itself is not edited here; it changes through salary changes.
- **Salary changes and history:** the employee page lists every salary change, newest first, and has a "Record salary change" form (new salary in the employee's currency, effective date). The latest effective date is the current salary, so a back-dated change joins the history without replacing a newer salary. The date must be between the hire date and today (the leaving date, for a leaver), and only one change per day; Rails' errors show under each field. History is append-only: past changes are not edited or deleted.
- **Leavers:** an active employee's page has a "Mark as leaver" button that asks for the leaving date. The date must be between the hire date and today, and not before the latest salary change; Rails' errors show under the field. The employee is kept (never deleted): the status becomes "left" and the leaving date shows on their page, and the list's status filter finds them.
- **Pay in a country (Insights):** pick a country and optionally a job title to see the headcount and the min, 25th percentile, median, average, 75th percentile and max of current salaries, for active employees, in local currency and in USD, with the rate and its date. Groups of fewer than 5 are flagged, so their figures are read with care. Figures are worked out in the database in exact decimals (never floats); the choice is in the URL, so a link shows the same figures.
- **Compare countries (Insights):** the same figures for every country side by side in USD, optionally for one job title, highest median first, each with its rate. Countries with nobody active in the group are left out; small groups are flagged.
- **Cost (Insights):** headcount and annual salary cost of active employees by country (local currency and USD) and by department (USD), with the total. Each salary converts at its country's rate; totals are summed exactly and rounded to the cent once, so a column of rounded rows can differ from the total by a few cents (the page says so).
- **CSV export:** an "Export CSV" button on the employee list downloads every employee matching the current search, filters and sort (all pages, not just the one shown) as `employees-YYYY-MM-DD.csv`. It has the code, name, email, country, department, job title, currency, salary (two decimals, local currency), status, hire date and leaving date. The file starts with a UTF-8 byte order mark so Excel shows accented names correctly, and text starting with `=`, `+`, `-`, `@`, tab or carriage return gets a leading apostrophe so a spreadsheet can't run it as a formula.
- **Dates and amounts:** "today" is the HR Manager's date in India (`Asia/Kolkata`), so a hire entered early in the morning isn't refused as "in the future". Date pickers stop at today, and salary fields take only a decimal amount (digits and one point, up to 2 decimals); anything else typed or pasted is refused with a hint under the field. Rails still validates everything.
- **Errors:** every list, page and insight shows a loading sign, an empty state and Rails' error message. If a page fails to render, it shows "Something went wrong on this page" with a Reload button instead of a blank screen, and the header stays usable.
- **Demo data:** 10,000 realistic employees across 10 countries, 8 departments and 15 job titles, each with 1–3 salary changes. The seed is deterministic: the same data every time.
- **Reference data:** countries, their currencies and fixed USD rates (ECB reference rates of 1 December 2026), departments and job titles live in database tables, so every employee points to a valid entry. See the [data model](docs/ARCHITECTURE.md).

## Docs

| Document                                    | What it covers                                                         |
| ------------------------------------------- | ---------------------------------------------------------------------- |
| [Requirements](docs/REQUIREMENTS.md)        | Goal, scope, assumptions, what is deliberately left out and why        |
| [Clarification Q&A](docs/QnA.md)            | Questions asked to the hiring team and their answers                   |
| [Delivery plan](docs/plan.md)               | Milestones, architecture at a glance, definition of done, cut lines    |
| [Architecture](docs/ARCHITECTURE.md)        | Data model, request flow and deployment diagrams, and the decisions behind them |
| [AI prompt log](docs/AI_PROMPTS.md)         | How AI was used: prompts, decisions, and how prompting improved        |

## Stack

- **Backend** (`backend/`): Ruby 4.0, Rails 8 API, PostgreSQL 17, Pagy for pagination
- **Frontend** (`frontend/`): React + TypeScript (Vite), Node 26, Mantine (UI components), TanStack Query (API data)
- **Deploy:** one service. Rails serves the built frontend, so it's one origin with no CORS.
- **Tests:** RSpec, Vitest + Testing Library
- **CI:** GitHub Actions: a backend job (RuboCop, Brakeman, bundler-audit, RSpec) and a frontend job (ESLint, Vitest, build)
- **Hosting:** an AWS EC2 instance on our own domain, deployed with Kamal (Docker). HTTPS comes from kamal-proxy with Let's Encrypt, and PostgreSQL runs on the same instance as a Kamal accessory.

## Architecture

```text
Browser (React) ──HTTPS──▶ kamal-proxy ──▶ Thruster ──▶ Rails 8
                                                         ├─ public/ (React build) and index.html for app pages
                                                         └─ /api/v1 ─▶ thin controllers ─▶ query objects / services ─▶ PostgreSQL
```

- **Rails owns the rules:** validation, aggregation, CSV. Logic lives in plain Ruby objects: query objects for lists and insights (`Employees::Search`, `Insights::*`) and services for writes that touch more than one row (`Employees::Create`, `SalaryChanges::Record`, `Employees::MarkAsLeft`). Controllers stay thin.
- **React displays:** it shows data and the errors Rails returns, and keeps list and insight state in the URL. It only limits what can be picked or typed (date pickers, amount fields); Rails still validates everything.
- **Money is exact:** `decimal` in the database, two-decimal strings in JSON, insights aggregated in SQL in `numeric`, never floats.

Diagrams of the data model, request flow and deployment are in [ARCHITECTURE.md](docs/ARCHITECTURE.md).

## How this is built

- **Requirements first**, with clarifying questions answered before any code was written.
- **Walking skeleton, then vertical slices:** each milestone delivers one feature end to end (database → API → UI).
- **TDD** with small, incremental commits. The commit history shows how the app grew.
- **AI-assisted** (Claude Code), with every key prompt and decision logged in the [AI prompt log](docs/AI_PROMPTS.md): what I asked, what the AI proposed, what I accepted or changed, and the lesson. Every change went through a plan I approved, tests first, and up to two rounds of AI code review before I committed it.

## Trade-offs and future work

What v1 chose, and what comes next. Scope left out on purpose (CSV import, more roles, live rates, ...) is in [REQUIREMENTS.md](docs/REQUIREMENTS.md#5-deliberately-left-out-and-why); the reasons for each choice are in the milestone notes in [plan.md](docs/plan.md).

| Choice in v1 | Why | Next step |
| --- | --- | --- |
| `current_salary` copied onto the employee | Lists filter and sort without joining the history | Already kept in step by services under a row lock |
| One fixed USD rate per currency | Same data always gives the same numbers | An `exchange_rates` table by date: one migration |
| Percentiles worked out in `numeric`, not `percentile_cont` | `percentile_cont` uses floats and can be a cent off | – |
| CSV built in memory, not streamed | 1.2 MB in ~0.5 s; streaming breaks the list's sort and hides late errors | A background job that writes the file, for much larger exports |
| "Today" is Kolkata's date | One HR Manager, working in India | The user's own time zone, once there are users in several |
| No extra indexes | Every request takes 1–20 ms on 10,000 employees | A trigram index for search if the table grows by orders of magnitude |
| PostgreSQL on the app instance | Simple and cheap for a demo | RDS or scheduled `pg_dump` backups to S3 |
| Sessions don't expire on the server | One user, logout ends the session | Session expiry and password reset, with more users |
| Job titles aren't linked to departments | Only the seed pairs them | A department on each job title, to narrow the dropdown |
| Past salary changes can't be edited | History stays a trustworthy record | Corrections with an audit trail of who changed what |

## Local setup

### Prerequisites

- Ruby 4.0.10 (see `backend/.ruby-version`)
- Node 26 and npm
- PostgreSQL. If your server needs a host, user or password, export them before running Rails:

  ```bash
  export DATABASE_HOST=localhost DATABASE_USERNAME=<user> DATABASE_PASSWORD=<password>
  ```

### Install and run

```bash
# Backend: API on http://localhost:3000
cd backend
bundle install
bin/rails db:prepare   # creates the database and seeds the HR Manager, reference data and 10,000 employees
bin/rails server

# Frontend: app on http://localhost:5173 (in a second terminal)
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 and log in as **hr@example.com** / **password** (the development seed's default). If `HR_MANAGER_EMAIL` / `HR_MANAGER_PASSWORD` are set in your shell, for example after sourcing `backend/.env` to deploy, the seed uses those instead. Vite proxies `/api` to Rails, and after logging in you land on the employee list.

**Seed data:** `bin/rails db:seed` is safe to run again: reference data is upserted, and the 10,000 employees are only added when there are none. For a database created before M3, run it once. To start the data over, run `bin/rails db:seed:replant` (it empties every table, then seeds; employee codes continue from the previous numbers rather than restarting at EMP-00001).

### Tests and lint

```bash
# Backend
cd backend
bundle exec rspec
bin/rubocop
bin/brakeman --no-pager

# Frontend
cd frontend
npm test
npm run lint
npm run build   # type-checks and builds
```

CI runs the same checks on every push to `main` and on pull requests.

## Deployment

The app runs as one Docker image on an AWS EC2 instance, deployed with [Kamal](https://kamal-deploy.org). The root `Dockerfile` builds `frontend/` and copies it into the Rails app's `public/`. kamal-proxy handles HTTPS (Let's Encrypt), and PostgreSQL 17 runs on the same instance as a Kamal accessory. Images go to the server through Kamal's local registry, so no Docker Hub account is needed.

### Prerequisites

- An EC2 instance (amd64, at least 2 GB RAM) with a static IP, running Ubuntu. Inbound ports 22, 80 and 443 are open. Nothing else needs to be installed: `kamal setup` installs Docker.
- You can `ssh ubuntu@<server-ip>` without a password prompt. With a `.pem` key, run `ssh-add path/to/key.pem` first.
- A domain whose DNS A record points at the server IP. Let's Encrypt needs this.
- Docker running locally, to build the image.
- `backend/config/master.key` present locally (it is never committed).

### Configuration

The server IP, domain and database password are read from the environment, so they are never committed. Create `backend/.env` from the example and fill in the values (`.env` is gitignored and excluded from the Docker image):

```bash
cd backend
cp .env.example .env
```

| Variable                    | Value                                                  |
| --------------------------- | ------------------------------------------------------ |
| `KAMAL_HOST`                | EC2 static IP                                          |
| `APP_DOMAIN`                | Domain whose A record points at the server             |
| `BACKEND_DATABASE_PASSWORD` | Long random password, e.g. from `openssl rand -hex 32` |
| `HR_MANAGER_EMAIL`          | The HR Manager's login email                           |
| `HR_MANAGER_PASSWORD`       | The HR Manager's password (long and random)            |

### Deploy

From `backend/`:

```bash
set -a; source .env; set +a   # load the variables into this shell

bin/kamal setup    # first time: installs Docker, starts kamal-proxy and PostgreSQL, deploys the app
bin/kamal deploy   # every release after that
```

The first boot against a new database runs the seed automatically (`db:prepare`). For a database that already exists, such as one created before M3, run the seed once. It adds the HR Manager login, the reference data and the 10,000 demo employees, and is safe to run again (it won't change an existing user or add employees twice):

```bash
bin/kamal app exec "bin/rails db:seed"
```

Then open `https://<your-domain>`, log in with `HR_MANAGER_EMAIL` / `HR_MANAGER_PASSWORD`, and the employee list should show 10,000 employees.

Useful commands: `bin/kamal logs` (app logs), `bin/kamal console` (Rails console), `bin/kamal accessory logs db` (PostgreSQL logs).

## Performance

Goal: list and insight requests under ~300 ms with 10,000 employees. Measured on a development machine:

| What                                            | Time                                      |
| ----------------------------------------------- | ----------------------------------------- |
| Seed 10,000 employees and 20,023 salary changes | ~1.2 s (bulk inserts in batches of 1,000) |
| `GET /api/v1/employees` (25 rows)               | ~8–10 ms (first, middle and last page)    |
| Search by name or code (`q=an`)                 | ~15 ms                                    |
| Filter by country and status                    | ~10 ms                                    |
| Sort by name / by salary in USD                 | ~10 ms / ~20 ms                           |
| Search + filters + salary sort together         | ~16 ms                                    |
| `GET /api/v1/reference_data`                    | ~7 ms                                     |
| Pay in a country: SQL for the largest (2,793)   | ~1 ms (~0.4 ms narrowed to a job title)   |
| Compare countries / cost breakdown (8,996 active) | ~1 ms / ~1.5 ms (one SQL query each)    |
| CSV export of all 10,000 employees (1.2 MB)     | ~0.5 s to build, in memory                |
| Next page in the browser                        | ~110 ms, including rendering              |

The CSV export is a file download rather than a page request, so it sits outside the ~300 ms goal; it is built in memory and not streamed (see the [M10 notes](docs/plan.md#m10--csv-export-)).

The list runs a fixed number of SQL queries per page, for every sort (specs check this). Status, salary, country, department and job title are indexed. The name/code search (`ILIKE '%…%'`) and the USD salary sort scan the 10,000 rows, which takes milliseconds; a trigram index is the next step if the table grows by orders of magnitude. The final check (M11) added no index: a composite `(country_id, status, job_title_id)` index would save under a millisecond on the insights.

## Progress

- [x] M0 – Requirements and plan
- [x] M1 – Walking skeleton (CI + deploy)
- [x] M2 – Authentication
- [x] M3 – Employee list and seed
- [x] M4 – Search, filter, sort
- [x] M5 – Create and edit employee
- [x] M6 – Salary changes and history
- [x] M7 – Mark as leaver
- [x] M8 – Insights: pay in a country
- [x] M9 – Insights: cross-country and cost
- [x] M10 – CSV export
- [x] M11 – Polish, docs, demo
