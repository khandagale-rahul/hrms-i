# Salary Management

[![CI](https://github.com/khandagale-rahul/hrms-i/actions/workflows/ci.yml/badge.svg)](https://github.com/khandagale-rahul/hrms-i/actions/workflows/ci.yml)

A web app for ACME's HR Manager to manage salary data for 10,000 employees across several countries and to answer "how does the organisation pay its people?", replacing a set of Excel sheets.

**Live:** https://hrms.accruett.com

> **Status:** M2 done: the app is behind a login. Employee data arrives in M3. See [progress](#progress).

## Features

- **Login:** the HR Manager logs in with email and password. Every API endpoint except the health check and login itself requires a session; the React app sends logged-out users to the login page. One seeded account, no sign-up or password reset (see [what's left out](docs/REQUIREMENTS.md#5-deliberately-left-out-and-why)).

## Docs

| Document                                    | What it covers                                                         |
| ------------------------------------------- | ---------------------------------------------------------------------- |
| [Requirements](docs/REQUIREMENTS.md)        | Goal, scope, assumptions, what is deliberately left out and why        |
| [Clarification Q&A](docs/QnA.md)            | Questions asked to the hiring team and their answers                   |
| [Delivery plan](docs/plan.md)               | Milestones, architecture at a glance, definition of done, cut lines    |
| [AI prompt log](docs/AI_PROMPTS.md)         | How AI was used: prompts, decisions, and how prompting improved        |

## Stack

- **Backend** (`backend/`): Ruby 4.0, Rails 8 API, PostgreSQL 17
- **Frontend** (`frontend/`): React + TypeScript (Vite), Node 26
- **Deploy:** one service. Rails serves the built frontend, so it's one origin with no CORS.
- **Tests:** RSpec, Vitest + Testing Library
- **CI:** GitHub Actions: a backend job (RuboCop, Brakeman, bundler-audit, RSpec) and a frontend job (ESLint, Vitest, build)
- **Hosting:** an AWS EC2 instance on our own domain, deployed with Kamal (Docker). HTTPS comes from kamal-proxy with Let's Encrypt, and PostgreSQL runs on the same instance as a Kamal accessory.

## How this is built

- **Requirements first**, with clarifying questions answered before any code was written.
- **Walking skeleton, then vertical slices:** each milestone delivers one feature end to end (database → API → UI).
- **TDD** with small, incremental commits. The commit history shows how the app grew.
- **AI-assisted** (Claude Code), with every key prompt and decision logged.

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
bin/rails db:prepare   # creates the database and seeds the HR Manager login
bin/rails server

# Frontend: app on http://localhost:5173 (in a second terminal)
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 and log in as **hr@example.com** / **password** (the development seed's default). If `HR_MANAGER_EMAIL` / `HR_MANAGER_PASSWORD` are set in your shell, for example after sourcing `backend/.env` to deploy, the seed uses those instead. For a database that already existed before M2, run `bin/rails db:seed` once. Vite proxies `/api` to Rails, so the home page shows "API: ok" while Rails is running.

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

The first boot against a new database runs the seed automatically (`db:prepare`). For a database that already exists, such as one created before M2, create the HR Manager login once (safe to run again; it won't change an existing user):

```bash
bin/kamal app exec "bin/rails db:seed"
```

Then open `https://<your-domain>`, log in with `HR_MANAGER_EMAIL` / `HR_MANAGER_PASSWORD`, and the home page should show "API: ok".

Useful commands: `bin/kamal logs` (app logs), `bin/kamal console` (Rails console), `bin/kamal accessory logs db` (PostgreSQL logs).

## Progress

- [x] M0 – Requirements and plan
- [x] M1 – Walking skeleton (CI + deploy)
- [x] M2 – Authentication
- [ ] M3 – Employee list and seed
- [ ] M4 – Search, filter, sort
- [ ] M5 – Create and edit employee
- [ ] M6 – Salary changes and history
- [ ] M7 – Mark as leaver
- [ ] M8 – Insights: pay in a country
- [ ] M9 – Insights: cross-country and cost
- [ ] M10 – CSV export
- [ ] M11 – Polish, docs, demo

Features, setup notes and a demo video are added as each milestone lands.
