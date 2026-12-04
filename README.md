# Salary Management

A web app for ACME's HR Manager to manage salary data for 10,000 employees across several countries and to answer "how does the organisation pay its people?", replacing a set of Excel sheets.

> **Status:** M0 – requirements and plan are done. The app hasn't been built yet. See [progress](#progress).

## Docs

| Document                                    | What it covers                                                         |
| ------------------------------------------- | ---------------------------------------------------------------------- |
| [Requirements](docs/REQUIREMENTS.md)        | Goal, scope, assumptions, what is deliberately left out and why        |
| [Clarification Q&A](docs/QnA.md)            | Questions asked to the hiring team and their answers                   |
| [Delivery plan](docs/plan.md)               | Milestones, architecture at a glance, definition of done, cut lines    |
| [AI prompt log](docs/AI_PROMPTS.md)         | How AI was used: prompts, decisions, and how prompting improved        |

## Planned stack

- **Backend** (`backend/`): Ruby on Rails 8 API, PostgreSQL
- **Frontend** (`frontend/`): React + TypeScript (Vite)
- **Deploy:** one service. Rails serves the built frontend, so it's one origin with no CORS.
- **Tests:** RSpec, Vitest + Testing Library
- **CI:** GitHub Actions
- **Hosting:** an AWS EC2 instance on our own domain, deployed with Kamal (Docker). HTTPS comes from kamal-proxy with Let's Encrypt, and PostgreSQL runs on the same instance as a Kamal accessory.

## How this is built

- **Requirements first**, with clarifying questions answered before any code was written.
- **Walking skeleton, then vertical slices:** each milestone delivers one feature end to end (database → API → UI).
- **TDD** with small, incremental commits. The commit history shows how the app grew.
- **AI-assisted** (Claude Code), with every key prompt and decision logged.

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

### Deploy

From `backend/`:

```bash
set -a; source .env; set +a   # load the variables into this shell

bin/kamal setup    # first time: installs Docker, starts kamal-proxy and PostgreSQL, deploys the app
bin/kamal deploy   # every release after that
```

Then open `https://<your-domain>`. The page should show "API: ok".

Useful commands: `bin/kamal logs` (app logs), `bin/kamal console` (Rails console), `bin/kamal accessory logs db` (PostgreSQL logs).

## Progress

- [x] M0 – Requirements and plan
- [ ] M1 – Walking skeleton (CI + deploy)
- [ ] M2 – Authentication
- [ ] M3 – Employee list and seed
- [ ] M4 – Search, filter, sort
- [ ] M5 – Create and edit employee
- [ ] M6 – Salary changes and history
- [ ] M7 – Mark as leaver
- [ ] M8 – Insights: pay in a country
- [ ] M9 – Insights: cross-country and cost
- [ ] M10 – CSV export
- [ ] M11 – Polish, docs, demo

Setup instructions, a live URL and a demo video will be added as each milestone lands.
