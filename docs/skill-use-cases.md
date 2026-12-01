# Skill use-case map — when to reach for each one

[`docs/skills.md`](skills.md) is the **catalog** (what each skill *is*). This page is the **decision guide** (when to *reach for it*, and how to tell two similar-sounding skills apart).

The plugin ships **29 skills** (1 core + 1 featured + 7 tier-1 + 17 tier-2 + 3 always-bundled companions). Most confusion is not "what does this skill do" — it is "I have four skills that all sound like *stop and check first*; which one is this situation?" The [disambiguation section](#4-disambiguation--this-not-that) is the answer to that.

---

## 1. The must-use set (the spine)

These **9 skills are the minimum set**: the repo's tier-1, the featured orchestrator and the core spec. The plugin install bundles all of them, and each one loads when you invoke it or when its description matches the task (`ship` and `deploy-receipt` load only when you invoke them). `npx continuous-improvement install` copies only the core `continuous-improvement` skill and `ship`, in either mode. If you adopt nothing else, adopt these.

| Skill | Tier | Law | The one job it does | You reach for it when… |
|---|---|---|---|---|
| `continuous-improvement` (core) | core | all 7 | The seven-step loop: research, plan, implement, review, contemplate, relearn and learn, iterate. Before the final report it has the agent reflect and save one rule as a lesson, when you corrected it, an approach was dropped or a check failed twice | Loads when a task edits files or runs commands. The other 28 are each tagged with the Law they serve. |
| `proceed-with-the-recommendation` ⭐ | featured | all 7 | Execution arm — walks any numbered recommendation list top-to-bottom, one concern at a time, verifying per item | Any agent (or you) emits a list of next steps and you want them *done*, not just listed |
| `gateguard` | 1 | 1 | Describes the hook `hooks/gateguard.mjs`, which refuses a destructive shell command that matches its rule list, and an edit of an existing file when the session's log shows no read of it. The four-fact list applies only under `CI_GATEGUARD_FILE_GATE=strict` | You do not invoke it. Where the hooks are installed, the hook runs before each tool call. After a blind-edit refusal the agent reads the file and retries. After a destructive-command refusal nothing the agent does clears it: it stops, shows you the command and waits |
| `recall` | 1 | 1 | BM25 search over past sessions — "have I hit this before?" | The start of a task that smells familiar, *before* re-deriving a fix or repeating a mistake |
| `tdd-workflow` | 1 | 3 + 4 | One behavior per cycle: one failing test, seen failing for the expected reason, the smallest code that passes it, then the full suite. It sets no coverage figure | Adding or changing behavior a caller can observe, or fixing a bug that needs a reproducing test |
| `verification-loop` | 1 | 4 | A checklist in ten phases, numbered 0 to 9: resolve the project's own commands, then build, types, lint, tests, a quick secret and debug-leftover scan (not a security review), diff review, a check that the stated goal landed, and on auto-deploy projects a deploy receipt and synthetic checks. It ends in a PASS/FAIL report | You are about to say "done." This is the evidence |
| `deploy-receipt` | 1 | 4 | "Merged ≠ live" — proves the deployed SHA matches merged HEAD + healthcheck 200 | The merge target **auto-deploys** (Railway, Vercel, Netlify, Cloudflare Workers, Fly.io). Skip it otherwise |
| `ship` | 1 | 1 + 3 + 4 | One fix to one pull request with quoted test evidence: written test-first in a separate worktree, or shipped in place when the fix is already on the branch. Watches CI to a result, and merges only when you asked for a merge or the repository's rules allow it | A bug must ship while the checkout holds unrelated work, or a fix is already written and needs a PR with evidence. You run it with `/ship` |
| `model-forward` | 1 | all 7 | Standing stance: go *with* the model; skills are scaffolding that fades as the model internalizes them | Background posture — not a per-task action |

**Read the spine as a loop:** `recall` (have I done this?) → `gateguard` (read before I edit) → `ship` (one fix, one PR) → `tdd-workflow` (build it test-first) → `verification-loop` (prove it) → `deploy-receipt` (prove it shipped) → `proceed-with-the-recommendation` keeps every item on that rail. `model-forward` is the attitude underneath all of it.

---

## 2. Plugins — which to install

The marketplace ships **5 plugins**: 1 native + 4 vendored, pinned-SHA snapshots.

| Plugin | Verdict | Install it when… |
|---|---|---|
| **`continuous-improvement`** (native) | **MUST** | Always. This is the framework — the 9-skill spine, the hooks, the MCP tools, the GitHub Action |
| **`superpowers`** (obra, v6.3.0) | Optional | You want the dedicated skills that the `superpowers` routing table names (TDD, debugging, writing-plans, git-worktrees, parallel agents) instead of its inline fallbacks. Seven of the eight steps in that skill's basic workflow are this companion's skills. The table works without the companion: the agent then follows the inline sections |
| `agent-skills` (Addy Osmani, v1.0.0) | Situational | You want the 21-skill SDLC set: spec-driven-development, performance-optimization, security-and-hardening, frontend-ui-engineering, browser-testing, CI/CD, migrations |
| `ruflo-swarm` (ruvnet, v0.2.0) | Situational | You need multi-agent **swarm** coordination — `swarm_*`/`agent_*` MCP tools, Monitor streams, worktree isolation, `/swarm` + `/watch` |
| `oh-my-claudecode` (Yeachan-Heo, v5.3.0) | Situational | You want heavy multi-agent orchestration (ultragoal, autopilot, team, trace). **Overlaps** `ralph`/`superpowers` — pick per task, do not run all three at once |

**Where to start:** the `continuous-improvement` plugin alone. It installs all 29 skills, the hooks and the MCP server, and no companion is required. "Beginner" and "expert" are modes of the npm installer and of the MCP server, not sets of skills or plugins: [`docs/skills.md`](skills.md#what-beginner-and-expert-mean) has the detail. Add a companion only when its specialty (workflow skills, swarm, SDLC depth, multi-agent ops) is the actual task.

---

## 3. Clear-cut use case for every skill

Grouped by the job, not the tier. Each skill gets the **trigger** that is unique to it and the **boundary** that keeps it from being confused with a neighbor.

### Alignment & research — *I do not yet understand the task* (Law 1)

| Skill | Reach for it when… | Not for… (use instead) |
|---|---|---|
| `gateguard` | A call came back refused, or you are about to edit a file not yet read or run a command that deletes or overwrites data. The skill says what `hooks/gateguard.mjs` matched and what to do next: read the file and retry, or, for a destructive command, stop and show the user the command | Getting a refused destructive command to run. Only the user can run it. It is also not a sandbox |
| `recall` | A problem feels familiar and you want past sessions as evidence before deriving | Searching the *codebase* — that is Grep/Glob. `recall` searches your *history* |
| `grill-me` | The request is fuzzy and you need to interview the user to a shippable spec | A clear spec — skip straight to planning |
| `grill-with-docs` | Same as `grill-me`, **and** the domain glossary/decisions should persist to `CONTEXT.md` + ADRs | A throwaway task where nothing needs to outlive the session (use plain `grill-me`) |
| `workspace-surface-audit` | You do not yet know what this repo + MCP + env can actually do, or you are setting up Claude Code | You already know the surface; this is a discovery pass |
| `reconcile` | Before any mutation, to establish git ground truth (branch, status, ahead/behind) and to confirm a push *landed* | Validating a worktree root specifically (use `worktree-safety`) |
| `roast` | About to sink real time or money into an idea — convene a 5-persona adversarial council (Contrarian, Expansionist, Logician, Researcher, Buyer) → one GO / RESHAPE / KILL verdict + the cheapest 48h test | Hardening an already-validated *plan* (use `grill-me`); roast attacks the *idea* itself |

### Planning & framing — *aim the effort* (Law 2)

| Skill | Reach for it when… | Not for… |
|---|---|---|
| `be-ambitious` | You have a big goal and the task as typed is smaller than it: climb to the outcome, fix a hard number and an outside judge, then do the work | A typo, a one-line fix, or anything you asked for "just" or "exactly" as written |
| `intent-driven-development` | A change is ambiguous or high-impact and you need scoped, verifiable acceptance criteria (observable AC-NNN + named verification) before building | Trivial edits, clear specs, active debugging, or code review (conditions already known) |
| `goal-monitor` | Mid-session, to catch drift from the stated `## Goal` in `task_plan.md` before it reaches "done" | End-of-session reflection (that is `/seven-laws`) |
| `token-budget-advisor` | A big answer is coming and you want to pick depth (25/50/75/100%) before spending the tokens | Short, obvious answers |
| `wild-risa-balance` | Emitting a recommendation list where bold options keep losing to safe ones in a flat ranking — split into pilots above a baseline | Single-option decisions |

### Execution safety — *one thing, bounded blast radius* (Law 3)

| Skill | Reach for it when… | Not for… |
|---|---|---|
| `tdd-workflow` | A change needs a failing test before any implementation lands | Pure docs, config, or generated-artifact changes |

Bounded blast radius is not a separate skill: set `CI_GATEGUARD_TARGET_LOCK=block` and `hooks/gateguard.mjs` refuses a file-tool write whose absolute path is outside the session project root. Relative paths and shell commands pass. That switch replaced the retired `safety-guard` skill on 2026-08-07.

### Verify — *prove it* (Law 3 + 4)

| Skill | Reach for it when… | Not for… |
|---|---|---|
| `tdd-workflow` | Adding or changing behavior, or fixing a bug, built test-first | Checking code that is already written (use `verification-loop`), or docs, config, generated files and renames with no behavior change |
| `verification-loop` | About to say "done" — run the full ladder (build, types, lint, tests, a quick secret scan, diff) on the current change | Proving the *deploy* (use `deploy-receipt`), or a security review (its scan is not one) |
| `deploy-receipt` | The merge target auto-deploys and you must prove the deployed SHA matches merged HEAD + healthcheck 200 | Local pre-merge verification (use `verification-loop`) |
| `audit` | Reviewing a *branch or pull request before it merges*, or auditing a *window of commits that already landed*. Each finding is proven against the code, and the result is a report unless you ask for fixes | Checking your own change as you write it (that is `verification-loop`), or style and over-building (that is `simplicity-review`) |
| `simplicity-review` | The change works, its tests pass, and you want to know if it is *over-built*: could it reuse an existing file, a stdlib or native feature, or fewer lines. Review mode reports TRIM findings or GO and edits nothing. Apply mode simplifies one change at a time and reruns the existing tests unmodified after each | Verifying *correctness* (use `verification-loop`), finding defects in a branch or in landed commits (use `audit`), or code whose tests fail; this judges minimality |
| `recovery-classification` | A verification-ladder or auto-loop step **just failed** and you need to classify *why* (provider / tool-schema / policy / git / worktree / runtime) before retrying | A first attempt — this is the retry-decision layer |
| `state-reconciliation` | Before dispatching a unit of work, to reconcile DB-vs-disk-vs-memory so a stale flag never re-runs completed work | Single-shot edits with no dispatch/queue |
| `worktree-safety` | Before a source-writing call **inside a git worktree** — validates the worktree root, leases, ownership | Plain single-checkout repos (use `reconcile` for general git truth) |
| `ship` | One fix has to reach a pull request with test evidence, without disturbing unrelated local work: written test-first in a separate worktree, or already on the branch and shipped as it is | Multi-PR coordination (use `release-train`), a review-only pass (use `audit`), a push to a protected branch, or a deploy |

### Iterate at scale (Law 6)

| Skill | Reach for it when… | Not for… |
|---|---|---|
| `ralph` | You have a PRD and want an autonomous loop to grind it story-by-story with quality checks between iterations | A single change — that is plain `tdd-workflow` |

### Reflect & learn — *carry it forward* (Law 5 + 7)

| Skill | Reach for it when… | Not for… |
|---|---|---|
| `strategic-compact` | Mid-task at a phase boundary (research→plan, plan→implement, debug→next) and context is filling | End of session (use `handoff`) |
| `handoff` | End of session — compact everything into a portable brief a fresh agent can pick up cold | Mid-task trimming (use `strategic-compact`) |
| `skill-distillation` | A tool sequence has worked 3+ times and you want it captured as a reusable draft instinct | A one-off; there is nothing to distill |

### Routers / activators

| Skill | Reach for it when… | Not for… |
|---|---|---|
| `proceed-with-the-recommendation` | You hold a **list** of next steps and want it executed, verified, one concern at a time | Picking *which skill* fits a single task (use `superpowers`) |
| `superpowers` | You hold a **task** and do not know which skill fits it. The agent looks the task up in the skill's routing table. Nothing routes it automatically | Executing an existing list (use `proceed-with-the-recommendation`), or doing the work itself |

### Stance — background posture (Law 1–7)

| Skill | Reach for it when… | Not for… |
|---|---|---|
| `model-forward` | Never invoked per task — it is the background posture: go *with* the model, treat skills as scaffolding that fades as the model internalizes them | A concrete action; it frames *how* you use the other 28, it does not do work itself |

---

## 4. Disambiguation — *this, not that*

The skills that get confused, separated by the one word that distinguishes them.

### The four "stop and check first" skills

> All four are about a check before you proceed. Only `gateguard` has a hook that refuses a call. The other three are checks the agent runs because it read the skill. They guard **different things**:

| Skill | Guards… | Fires… |
|---|---|---|
| `gateguard` | your **understanding** and your **data**: no edit of an existing file the session has not read, no destructive command from the hook's rule list | by hook, before each tool call, where the hooks are installed (the four-fact list on the first edit of every file only under `CI_GATEGUARD_FILE_GATE=strict`) |
| `reconcile` | **git truth** — right branch, push actually landed | when you ask, before a mutation |
| `worktree-safety` | the **worktree** — valid root, no stale lease, no foreign owner | before a write inside a multi-worktree setup |
| `state-reconciliation` | the **work-queue** — DB/disk/memory agree before dispatch | before re-dispatching a unit of work |

*One line:* **gateguard** guards what you know and what you can break · **reconcile** guards where git is · **worktree-safety** guards where you are writing · **state-reconciliation** guards what already ran.

### The four "verify" skills

| Skill | Verifies… | At what moment |
|---|---|---|
| `tdd-workflow` | the change, **as you write it** (tests first) | during coding |
| `verification-loop` | the change, **before you call it done** | end of the change |
| `deploy-receipt` | the **deploy** (SHA live + healthcheck) | after merge, on auto-deploy targets |
| `audit` | **a change under review**: a branch or pull request before it merges, or commits that already landed | at review time, before merge or after the fact |

*One line:* **tdd** while writing · **verification-loop** before "done" · **deploy-receipt** after merge · **audit** when a branch, a PR or landed commits are reviewed.

### The two "interview the user" skills

- `grill-me` — align on the plan. **Nothing persists.**
- `grill-with-docs` — align on the plan **and write the outcomes** to `CONTEXT.md` + ADRs. Pick this when the glossary/decisions must survive the session.

### roast vs grill-me — idea, then plan

- `roast` — pressure-tests the **idea** itself: should this exist at all? A 5-persona adversarial council returns GO / RESHAPE / KILL. Law 1.
- `grill-me` — hardens the **plan** once the idea is a go: interview to a shippable spec.
- *Order:* roast the idea first, then grill the plan. (`brainstorming`, a companion, explores the solution/design space after both.)

### The two "memory" skills

- `recall` — **reads** the past (search before deriving). Law 1.
- `skill-distillation` — **writes** the past (capture a repeated success). Law 7.

### The three "context window" skills

- `strategic-compact` — compact **mid-task** at a phase boundary.
- `handoff` — compact **at end-of-session** into a portable brief.
- `token-budget-advisor` — size a **single answer** before spending the tokens.

### The two "router" skills

- `proceed-with-the-recommendation` — you have a **list** → execute it, item by item, verified.
- `superpowers` — you have a **task** → look up which skill fits it in the routing table.

---

## 5. Fast lookup — "I want to ___ → use ___"

| The moment | The skill |
|---|---|
| I'm about to sink real time or money into an unproven idea | `roast` |
| A tool call came back refused, or I'm about to run a command that deletes data | `gateguard` |
| This bug feels familiar | `recall` |
| The request is vague | `grill-me` (→ `grill-with-docs` if it should persist) |
| I don't know what this environment can do | `workspace-surface-audit` |
| New feature or bug fix, built test-first | `tdd-workflow` |
| A test is failing or flaky and the fix has to merge | `ship` (step 3 covers a failure that shows on only some runs) |
| I think I'm done | `verification-loop` |
| It merged to an auto-deploy branch | `deploy-receipt` |
| An agent handed me a numbered list | `proceed-with-the-recommendation` |
| I don't know which skill fits this task | `superpowers` |
| Running unattended, and file-tool writes must stay inside the repository | the `gateguard` hook with `CI_GATEGUARD_TARGET_LOCK=block` |
| A verify step just failed | `recovery-classification` |
| Reviewing a branch or PR before merge, or recent commits, for defects | `audit` |
| One fix has to reach a PR with test evidence | `ship` |
| My change works, but is it over-engineered? | `simplicity-review` (review mode reports, apply mode trims) |
| I want this done the way the best in the field would do it | `be-ambitious` |
| Am I drifting off the goal? | `goal-monitor` |
| Running low on context, mid-task | `strategic-compact` |
| Wrapping up for the next session | `handoff` |
| A big PRD to grind through | `ralph` |
| This sequence has worked 3× — stop re-deriving it | `skill-distillation` |
| Before any git mutation | `reconcile` |
| Bold options keep losing to safe ones in a recommendation list | `wild-risa-balance` |
| A big answer is coming and I want to pick depth before spending tokens | `token-budget-advisor` |
| Reconcile DB/disk/memory before dispatching a unit of work | `state-reconciliation` |
| Before writing source inside a git worktree | `worktree-safety` |
| The background posture for every task | `model-forward` |

---

## See also

- [`docs/skills.md`](skills.md) — the full catalog with per-skill descriptions and Law tagging
- [`docs/using-this-plugin.md`](using-this-plugin.md) — the daily loop and the agentic-engineering habit mapping
- [`README.md`](../README.md): install, the loop and the limits
- [`docs/discipline.md`](discipline.md#what-turns-on-what-it-costs-how-to-turn-it-off): the hook table
- [`SKILL.md`](../SKILL.md) — the full 7 Laws spec
