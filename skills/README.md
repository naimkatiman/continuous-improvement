# Source Skills

This directory holds the **source-of-truth** for the skills bundled with the `continuous-improvement` plugin, one `.md` file per skill. The core skill is the root [`SKILL.md`](../SKILL.md).

> Edit files **here**. The plugin bundle at `plugins/continuous-improvement/skills/<name>/SKILL.md` is **regenerated** every time you run `npm run build` (see [`bin/generate-plugin-manifests.mjs`](../bin/generate-plugin-manifests.mjs)). Edits made directly inside `plugins/continuous-improvement/skills/` will be overwritten.

A skill is text the agent reads. No hook checks that the agent followed one, and a skill cannot refuse a tool call. Where code backs a skill, the tables below name the file. The full catalog with the code behind every skill is [docs/skills.md](../docs/skills.md).

## What the tiers mean

Each skill declares a `tier:` in its frontmatter. The tier is a catalogue label: it decides which heading below, and which section of the generated bundle README, lists the skill. It does not change what is installed or loaded.

The plugin install bundles every skill on this page, and each one loads when you invoke it or when its description matches the task. `npx continuous-improvement install` copies only the core `continuous-improvement` skill and `ship`, in either mode.

## Featured

`proceed-with-the-recommendation` was written to run the 7 Laws end to end on a list of recommendations. If you adopt one skill beside the core skill, adopt this one.

| Skill | What it tells the agent to do | Source |
|-------|-------------------------------|--------|
| **`proceed-with-the-recommendation`** ⭐ | Walk a recommendation list top to bottom: route each item to a specialist skill (`superpowers:*`, `ralph`, `workspace-surface-audit`, `simplify`, `security-review`, `schedule`, `loop`), follow the inline fallback written in the skill when that specialist is not installed, verify each item before the next, and stop at an item marked `needs-approval` | continuous-improvement |

## Tier 1

| Skill | What it tells the agent to do | Law |
|-------|-------------------------------|-----|
| `deploy-receipt` | Treat a merge into an auto-deploy branch as done only when the provider reports the merged SHA live and a healthcheck returns 200. You invoke it; the model does not load it on its own | Law 4 (Verify Before Reporting) |
| `gateguard` | Describes the hook [`hooks/gateguard.mjs`](../hooks/gateguard.mjs): what it matches, and what the agent does after a refusal. The hook refuses a destructive shell command that matches its rule list, and nothing the agent does clears that refusal: the agent stops, shows you the command and waits, and only you can run it. In its default mode the hook also refuses an edit of an existing file when the session's log shows no read of it, and the agent reads the file and retries. The four-fact list on the first edit of every file applies only under `CI_GATEGUARD_FILE_GATE=strict`. The hook refuses; the skill is the text that explains it | Law 1 (Research Before Executing) |
| `model-forward` | Hold a stance: go with the model, treat skills as scaffolding, keep goal-driven execution and guardrails as the durable core | All 7 Laws (stance) |
| `recall` | Search the tool-call log (BM25 ranking) before re-deriving a fix | Law 1 (Research Before Executing) |
| `ship` | Take one fix to a pull request that carries quoted test evidence. The fix is written test-first in a separate worktree, or, when it is already on the current branch, shipped in place without discarding it. Unrelated uncommitted work is left alone. Watch CI to a result, and merge only when you asked for a merge or the repository's rules allow it. You invoke it | Laws 1, 3 and 4 |
| `tdd-workflow` | Find the repository's own test commands, then build one behavior per cycle: one failing test, seen failing for the expected reason, the smallest code that passes it, then the full suite before the next. It sets no coverage figure | Law 3 (One Thing at a Time), Law 4 (Verify Before Reporting) |
| `verification-loop` | Resolve the project's own build, typecheck, lint and test commands, run them, scan the added lines for leaked secrets and debug leftovers (a quick scan, not a security review), review the diff, confirm the stated goal landed, and print a PASS/FAIL report | Law 4 (Verify Before Reporting) |

## Tier 2

| Skill | What it tells the agent to do | When it pays off |
|-------|-------------------------------|------------------|
| `audit` | Review a branch or pull request before it merges, or audit a window of commits that already landed: log every changed file in a coverage ledger, run one find pass per defect class, and confirm each finding against the code at the cited lines. It reports only, unless you ask for fixes | Before a branch or pull request merges, or after a batch of commits has landed |
| `be-ambitious` | Work a task at the goal behind it (Altitude, Depth, Range), with a numeric target and an outside judge set before the work. Deliver the literal ask, and wait for a yes on anything hard to reverse | A big goal where the task as typed would undershoot it |
| `goal-monitor` | Score recent tool activity against the `## Goal` section of `task_plan.md` and report drift | After a long stretch of edits, before claiming progress on the goal |
| `grill-me` | Interview you about a plan one question at a time, with a recommended answer for each, until every branch is decided | Before building something whose design is still open |
| `grill-with-docs` | Run the same interview against the project's `CONTEXT.md` glossary, and update `CONTEXT.md` and `docs/adr/` as decisions land | Projects that keep a glossary and an ADR log |
| `handoff` | Write a handoff document for the next agent to a path from `mktemp`: goal, current state, decisions, open questions, next step | Ending a session another agent will continue |
| `intent-driven-development` | Turn an ambiguous or high-impact change into numbered acceptance criteria with a named check for each | A change whose scope is unclear or costly to get wrong |
| `reconcile` | Read git ground truth (branch, status, stashes, worktrees, ahead/behind) before any mutation, then confirm a push landed | Before a branch, merge or push when more than one session may be writing to the tree |
| `recovery-classification` | After a failed check or loop step, name the failure class before deciding to retry, pause or stop | After any failed step, before the first retry |
| `roast` | Attack an idea as five personas, then give one GO / RESHAPE / KILL verdict and the cheapest 48-hour test | An unproven idea, before any plan or code |
| `simplicity-review` | Find code that is more complicated than the job needs. Two modes: review reports TRIM findings or GO and edits nothing; apply simplifies one change at a time, reruns the existing tests unmodified after each, and undoes a change that fails | A feature works and its tests pass, but the implementation is heavier than it should be or the diff is larger than the task |
| `skill-distillation` | Turn tool sequences that recurred across successful sessions into draft lessons for you to review | End of a session, after a multi-step task that worked |
| `state-reconciliation` | Reconcile database, disk and in-memory state before dispatching a unit of work | After a crash, a pause or a compaction, when state lives outside source control |
| `strategic-compact` | Suggest `/compact` at a phase boundary (research to plan, plan to implement, debug to next) instead of waiting for automatic compaction | Multi-phase tasks that approach context limits |
| `token-budget-advisor` | Offer a 25%, 50%, 75% or 100% response-depth choice before answering | When you ask about response length or token budget |
| `wild-risa-balance` | Shape a recommendation list as bold options (WILD: Wild, Imaginative, Limitless, Disruptive) above a safe baseline (RISA: Realistic, Important, Specific, Agreeable) | Lists where bold options keep losing to safe ones |
| `worktree-safety` | Check five things before writing source or running git in a worktree: the root resolves, `.git` is present, the worktree is registered, the branch is the expected one, and this session owns the worktree. Any miss means stop and report | Several worktrees or sessions share one clone, an unattended loop, or a resume after a pause |

Write safety for autonomous runs is not a tier-2 skill. It is a switch on the tier-1 guard hook: `CI_GATEGUARD_TARGET_LOCK=block` has [`hooks/gateguard.mjs`](../hooks/gateguard.mjs) deny a file-tool write whose absolute path is outside the session's repository. Relative paths and shell commands pass. That switch replaced the `safety-guard` skill, retired on 2026-08-07.

The `/learn-eval` slash command ships with the plugin, and `npx continuous-improvement install` copies it in either mode: extract a session pattern, run a checklist quality gate, and decide global-vs-project save location before writing any skill file.

## Always-bundled companions

Frontmatter `tier: companion`. They ship in the same plugin bundle as everything above.

| Skill | What it tells the agent to do | Source |
|-------|-------------------------------|--------|
| `ralph` | Convert a PRD to JSON and work it story by story, running quality checks between iterations. You invoke it | [snarktank/ralph](https://github.com/snarktank/ralph) |
| `superpowers` | A routing table the agent reads, not a peer skill and not a program. It names, for each kind of task, which skill to use in this plugin or in one of four optional companion plugins (brainstorming and writing-plans for Law 2, TDD for Laws 3 and 4, verification-before-completion for Law 4). When a companion is not installed, the skill tells the agent to use the next skill in the route, and after that an inline section of its own text. No skill starts by itself and no hook checks that a route was followed | continuous-improvement. The largest companion it routes to is [obra/superpowers](https://github.com/obra/superpowers) |
| `workspace-surface-audit` | Audit the repository, MCP servers, plugins and environment, then recommend skills and workflows | continuous-improvement |

## Ported skills and their upstream

Three tier-2 skills are ports from [mattpocock/skills](https://github.com/mattpocock/skills) (MIT). The pinned copies they were ported from are in [`third-party/mattpocock-skills/`](../third-party/mattpocock-skills/).

| Skill | Upstream file today | Pinned copy in this repository |
|-------|---------------------|--------------------------------|
| `handoff` | [skills/productivity/handoff/SKILL.md](https://github.com/mattpocock/skills/blob/main/skills/productivity/handoff/SKILL.md) | [`skills/in-progress/handoff/SKILL.md`](../third-party/mattpocock-skills/skills/in-progress/handoff/SKILL.md). Upstream moved the file out of `in-progress/` after the snapshot was taken |
| `grill-me` | [skills/productivity/grill-me/SKILL.md](https://github.com/mattpocock/skills/blob/main/skills/productivity/grill-me/SKILL.md) | [`skills/productivity/grill-me/SKILL.md`](../third-party/mattpocock-skills/skills/productivity/grill-me/SKILL.md) |
| `grill-with-docs` | [skills/engineering/grill-with-docs/SKILL.md](https://github.com/mattpocock/skills/blob/main/skills/engineering/grill-with-docs/SKILL.md) | [`skills/engineering/grill-with-docs/`](../third-party/mattpocock-skills/skills/engineering/grill-with-docs/) (`SKILL.md` and two format specs) |

Upstream may have changed since the ports were made. The pinned copies show what each port was based on.

## How they get to your machine

Two paths, you pick:

**Path A: install the plugin (recommended).** Every skill on this page arrives in one install:

```bash
/plugin marketplace add naimkatiman/continuous-improvement
/plugin install continuous-improvement@continuous-improvement
```

(The `-dev` suffix is reserved for the in-repo development marketplace at `plugins/continuous-improvement/.claude-plugin/marketplace.json`, used only when iterating on the bundle locally.)

**Path B: drop a single skill in by hand.** Useful if you want one skill without the rest of the plugin:

```bash
SKILL=proceed-with-the-recommendation
mkdir -p ~/.claude/skills/$SKILL
curl -L https://raw.githubusercontent.com/naimkatiman/continuous-improvement/main/skills/$SKILL.md \
  -o ~/.claude/skills/$SKILL/SKILL.md
```

Or paste the file's contents directly into your agent's system prompt. Either way you get the text only: a script, hook or MCP tool that a skill names comes with the plugin.

## Pressure-test logs

[`docs/testing/`](../docs/testing/) holds one log today, for `proceed-with-the-recommendation`. It records four adversarial scenarios run against the skill by a sub-agent, the result of each, and the wording added afterwards. It is a record of one run, not a test that runs in CI. If you edit that skill's rules, read the log first and keep the wording each scenario depends on.

## Relationship to the core skill

The core [`SKILL.md`](../SKILL.md) at the repo root states the **7 Laws**. The skills in this directory are independent of it: they do not need `SKILL.md` installed, and `SKILL.md` does not need them. `proceed-with-the-recommendation` carries its own inline summary of the 7 Laws for that reason, and it is the featured skill because it was written to walk all seven in one pass.
