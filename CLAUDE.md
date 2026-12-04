# CLAUDE.md

Instructions for AI assistants working on this repo.

## Project

Salary management app for an HR Manager (10,000 employees, several countries). It's a take-home assessment: keep the app simple while showing good engineering — TDD, clean architecture, incremental commits, product thinking.

Read before starting work:
- `docs/REQUIREMENTS.md`: scope and what is deliberately left out (don't add features outside it)
- `docs/plan.md`: milestones, architecture, definition of done, and deviations so far. Find the current milestone in the README progress list.

## Current status

- **M1 (walking skeleton) and M2 (authentication) are done.** Live at https://hrms.accruett.com; CI is green.
- **Next: M3 – Employee list and seed** (see `docs/plan.md`, including the 401 handling carried over from M2). Each milestone runs in a new session.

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
- **Code review after each change.** After the checks pass, run the `code-review` skill on the diff before handing over a commit message. Fix real findings (ask first if a fix is outside the approved plan), and list the ones deliberately left with a reason. Stop when a round finds only nits.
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
- **API errors:** Rails returns `{ error: "..." }` (or `{ errors: { field: [...] } }` for validation, from M5). React shows Rails' message as is; it writes its own text only when the network fails or the response is unusable.
- **Frontend API calls:** go through `src/api/client.ts` (`getJson`, `postJson`, `deleteJson`; `ApiError` with status and Rails' message). One small module per resource (e.g. `src/api/session.ts`). Tests stub `fetch` with `stubApi` from `src/test/stubApi.ts` (keyed by `"METHOD /path"`).
- **Frontend auth:** `useAuth()` (`src/auth/context.ts`) gives `user`, `login`, `logout`. New logged-in pages go as child routes under `RequireAuth` → `AppShell` in `App.tsx`.
- **Seed:** `db/seeds.rb` is idempotent. The HR Manager comes from `HR_MANAGER_EMAIL` / `HR_MANAGER_PASSWORD` (dev default `hr@example.com` / `password`).
- **Checks before handing over:** backend `bundle exec rspec`, `bin/rubocop`, `bin/brakeman --no-pager --exit-on-warn`; frontend `npm test`, `npm run lint`, `npm run build`.
- **Deploy:** from `backend/`: `set -a; source .env; set +a` then `bin/kamal deploy`. Boot runs `db:prepare`: migrations always, seeds only when it creates the database. For an existing database, seed with `bin/kamal app exec "bin/rails db:seed"`. The user runs deploys.

## Guardrails

- Never commit secrets: `backend/config/master.key`, `.env*`, `.kamal/secrets` values. Note that `rails new --skip-git` also skips `.gitignore`.
- Money is `decimal`, never float. Keep salary amounts out of logs.
- Design for extensibility (more roles, employee login later) without building it now.
