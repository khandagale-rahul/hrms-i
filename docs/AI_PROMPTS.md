# AI Prompt Log

How AI tools were used to build this app. Each entry records the prompt, what came back, what I kept or changed, and what I learned, so the log shows how my prompting improved over the project.

**Tool:** Claude Code (Opus 5.5)

## Entry format

```
### <milestone> – <short title>
**Prompt:** what I asked (verbatim or close to it)
**AI output:** what it produced or proposed
**My decision:** accepted / changed / rejected, and why
**Lesson:** what I'd prompt differently next time
```

---

### M0 – Review requirements draft

**Prompt:** Shared the assessment brief, the JD, my Q&A with the hiring team and my draft `REQUIREMENTS.md`. Asked for an evaluation, given that I have 1 day and the goal is a simple app showing good engineering, not complex features.

**AI output:** Flagged unfilled exchange-rate placeholders, a redundant validation (currency vs. country), an unbacked claim ("policy layer"), overlapping insight questions, a missing date validation, and scope to cut for one day (leaving reasons).

**My decision:** Accepted all of them. Currency is now worked out from the country, the questions were merged from five to four, and leaving reasons moved to "left out".

**Lesson:** Giving the time box and evaluation criteria up front got scope-aware feedback instead of feature suggestions.

### M0 – Challenge the stack (React)

**Prompt:** "I think React will be overkill for this."

**AI output:** Pushed back: the brief lists React/Next as a technical constraint. It proposed keeping React minimal instead (served by Rails, one deploy, four screens, logic in Rails).

**My decision:** Kept React, in a deliberately thin form.

**Lesson:** Check opinions against the brief's hard constraints before acting on them; ask the AI to cite the constraint.

### M0 – Build order

**Prompt:** Questioned the suggested backend-first order and proposed a skeleton first, then features that touch both frontend and backend in each commit.

**AI output:** Agreed (vertical slices plus an early deploy) and added that each slice should still be 2–4 small commits, so TDD stays visible.

**My decision:** Adopted it as the delivery approach in `plan.md`.

**Lesson:** Challenging the AI's plan with an engineering principle (incremental, working software) improved it. Don't accept the first plan as final.

### M0 – Plan and living docs

**Prompt:** Asked for a milestone plan in `docs/plan.md`, with the README and this prompt log kept up to date throughout.

**AI output:** `docs/plan.md` with milestones, a definition of done, commit breakdowns and cut lines; this log file.

**My decision:** _(fill in after review)_

**Lesson:** _(fill in)_
