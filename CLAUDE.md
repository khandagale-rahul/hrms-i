# CLAUDE.md

Instructions for AI assistants working on this repo.

## Project

Salary management app for an HR Manager (10,000 employees, several countries). It's a take-home assessment: keep the app simple while showing good engineering — TDD, clean architecture, incremental commits, product thinking.

Read before starting work:
- `docs/REQUIREMENTS.md`: scope and what is deliberately left out (don't add features outside it)
- `docs/plan.md`: milestones, architecture, definition of done. Find the current milestone in the README progress list.

## Layout

- `backend/`: Rails 8 API + PostgreSQL, RSpec, RuboCop (omakase + rubocop-rspec)
- `frontend/`: React + TypeScript (Vite), Vitest + Testing Library
- One origin: Vite proxies `/api` to Rails in development. In production, the React build is served from `backend/public`.
- Deploy: Kamal to an EC2 instance; PostgreSQL as a Kamal accessory.

## How we work

- **Vertical slices.** Each milestone delivers one feature end to end (DB → API → UI).
- **TDD.** Write the failing spec first, then make it pass, then refactor. Backend logic goes in POROs (query objects, services); keep controllers thin. React only displays data and the errors Rails returns.
- **The user runs generators and makes all commits.** Give the commands; don't run `rails g`, `rails new`, `npm create` or `git commit` yourself.
- **Small steps.** Stop at each commit point and hand over a commit message.
- **Keep instructions simple:** the plainest steps, no git history rewriting.

## Commit messages

- Run `git diff --staged` (or check `git status`) **before** writing a message. Never write one from memory.
- Describe **only the changes in the diff**: no reasons, goals or narrative.
- Format: a type-prefixed subject (`feat`, `fix`, `test`, `chore`, `docs`, `ci`, `perf`, with an optional scope like `feat(api):`), then bullets naming each file or area and what changed.
- Don't list what a generator creates by default (e.g. Kamal, RuboCop from `rails new`); list only what was added or changed on top of it.

## Every milestone also updates

- `README.md`: progress checklist, features, setup steps, live URL
- `docs/AI_PROMPTS.md`: key prompts, AI output, decision, lesson
- `docs/plan.md`: tick the milestone; note any deviation and why

## Guardrails

- Never commit secrets: `backend/config/master.key`, `.env*`, `.kamal/secrets` values. Note that `rails new --skip-git` also skips `.gitignore`.
- Money is `decimal`, never float. Keep salary amounts out of logs.
- Design for extensibility (more roles, employee login later) without building it now.
