# Source Skills

This directory holds the **source-of-truth** for the skills bundled with the `continuous-improvement` plugin, one `.md` file per skill. The core skill is the root [`SKILL.md`](../SKILL.md).

> Edit files **here**. The plugin bundle at `plugins/continuous-improvement/skills/<name>/SKILL.md` is **regenerated** every time you run `npm run build` (see [`bin/generate-plugin-manifests.mjs`](../bin/generate-plugin-manifests.mjs)). Edits made directly inside `plugins/continuous-improvement/skills/` will be overwritten.

A skill is text the agent reads. No hook checks that the agent followed one, and a skill cannot refuse a tool call. The tables below give what each skill tells the agent to do and when to use it. `npm run fix:counts` writes them from the frontmatter of each skill file, so a row is changed in the skill file, not here. The code behind every skill is in [docs/skills.md](../docs/skills.md).

## What the tiers mean

Each skill declares a `tier:` in its frontmatter. The tier is a catalogue label: it decides which heading below, and which section of the generated bundle README, lists the skill. It does not change what is installed or loaded.

The plugin install bundles every skill on this page, and each one loads when you invoke it or when its description matches the task. `npx continuous-improvement install` copies only the core `continuous-improvement` skill and `ship`, in either mode.

## Featured

`proceed-with-the-recommendation` was written to run the 7 Laws end to end on a list of recommendations. If you adopt one skill beside the core skill, adopt this one.

<!-- generated:tier-featured:start (written by npm run fix:counts from the skill files; edit the frontmatter of a skill file, not this block) -->
| Skill | What it tells the agent to do | Use it when | Law |
|-------|-------------------------------|-------------|-----|
| [`proceed-with-the-recommendation`](proceed-with-the-recommendation.md) ⭐ | Walk a recommendation list top to bottom: route each item to a specialist skill (`superpowers:*`, `simplify`, `security-review`, `schedule`, `loop`), follow the inline fallback written in the skill when that specialist is not installed, verify each item before the next, and stop at an item marked `needs-approval` | The user approves that list or plan or gives it the green light, for example go ahead, do all of it, or yes do it | All 7 Laws |
<!-- generated:tier-featured:end -->

## Tier 1

<!-- generated:tier-1:start (written by npm run fix:counts from the skill files; edit the frontmatter of a skill file, not this block) -->
| Skill | What it tells the agent to do | Use it when | Law |
|-------|-------------------------------|-------------|-----|
| [`deploy-receipt`](deploy-receipt.md) | Treat a merge into an auto-deploy branch as done only when the provider reports the merged SHA live and a healthcheck returns 200. The user invokes it; the model does not load it on its own | A merge has just landed on a branch that deploys automatically (Railway, Cloudflare Workers, Vercel, Netlify, Fly.io) | Law 4 (Verify Before Reporting) |
| [`gateguard`](gateguard.md) | Describes the hook `hooks/gateguard.mjs`: what it matches, and what the agent does after a refusal. The hook refuses a destructive shell command that matches its rule list, and nothing the agent does clears that refusal: the agent stops, shows the user the command and waits, and only the user can run it. In its default mode the hook also refuses an edit of an existing file when the session's log shows no read of it, and the agent reads the file and retries. The four-fact list on the first edit of every file applies only under `CI_GATEGUARD_FILE_GATE=strict`. The hook refuses; the skill is the text that explains it | About to run a command that deletes or overwrites data (rm -rf, git reset --hard, git clean, a force push, DROP TABLE, Remove-Item -Recurse), when a call comes back refused, or before editing a file not yet read | Law 1 (Research Before Executing) |
| [`model-forward`](model-forward.md) | Hold a stance: go with the model, treat skills as scaffolding, keep goal-driven execution and guardrails as the durable core | Deciding whether a skill, hook or wrapper is still needed, or when a skill's instructions conflict with harness docs or current practice | All 7 Laws |
| [`recall`](recall.md) | Search the tool-call log (BM25 ranking) before re-deriving a fix | You want to find a fix or command from days or weeks ago, when an error or task looks familiar, before a risky operation to learn how the last try went, or before re-reading large files an earlier session covered | Law 1 (Research Before Executing) |
| [`ship`](ship.md) | Take one fix to a pull request that carries quoted test evidence. The fix is written test-first in a separate worktree, or, when it is already on the current branch, shipped in place without discarding it. Unrelated uncommitted work is left alone. Watch CI to a result, and merge only when the user asked for a merge or the repository's rules allow it. The user invokes it | The user says to ship one fix or hotfix, including a failing or flaky test that has to be fixed and merged | Law 1 (Research Before Executing), Law 3 (One Thing at a Time), Law 4 (Verify Before Reporting) |
| [`tdd-workflow`](tdd-workflow.md) | Find the repository's own test commands, then build one behavior per cycle: one failing test, seen failing for the expected reason, the smallest code that passes it, then the full suite before the next. It sets no coverage figure | Adding or changing behavior test-first, or fixing a bug that needs a reproducing test | Law 3 (One Thing at a Time), Law 4 (Verify Before Reporting) |
| [`verification-loop`](verification-loop.md) | Resolve the project's own build, typecheck, lint and test commands, run them, scan the added lines for leaked secrets and debug leftovers (a quick scan, not a security review), review the diff, confirm the stated goal landed, and print a PASS/FAIL report | A feature, fix or refactor is finished and before opening a PR | Law 4 (Verify Before Reporting) |
<!-- generated:tier-1:end -->

## Tier 2

<!-- generated:tier-2:start (written by npm run fix:counts from the skill files; edit the frontmatter of a skill file, not this block) -->
| Skill | What it tells the agent to do | Use it when | Law |
|-------|-------------------------------|-------------|-----|
| [`audit`](audit.md) | Review a branch or pull request before it merges, or audit a window of commits that already landed: log every changed file in a coverage ledger, run one find pass per defect class, and confirm each finding against the code at the cited lines. It reports only, unless the user asks for fixes | Asked to review a branch or pull request (PR) for broken code before it merges, or to audit commits that already merged | Law 4 (Verify Before Reporting) |
| [`be-ambitious`](be-ambitious.md) | Work one task at three kinds of ambition (Altitude, the goal behind the task; Depth, the way the best person in the field would do it; Range, other fields doing their real work), with a numeric target and an outside judge fixed before the work starts. Deliver the literal ask, and wait for a yes on anything hard to reverse. Method from Felix Rieseberg's "How to be more ambitious", restated | The user says go big or a plan looks timid | Law 2 (Plan Is Sacred) |
| [`goal-monitor`](goal-monitor.md) | Score recent tool activity against the `## Goal` section of `task_plan.md` and report drift | A long stretch of work or edits may have strayed from the plan, and before a checkpoint or handoff | Law 2 (Plan Is Sacred) |
| [`grill-me`](grill-me.md) | Interview the user about a plan one question at a time, with a recommended answer for each, until every branch is decided. Ported from [mattpocock/skills](https://github.com/mattpocock/skills) under MIT | A goal is stated with no spec or details under it, before drafting an RFC or PRD, or when the user says ask me what you need, grill me or stress-test this plan | Law 1 (Research Before Executing) |
| [`grill-with-docs`](grill-with-docs.md) | Run the same interview against the project's `CONTEXT.md` glossary, and update `CONTEXT.md` and `docs/adr/` as decisions land. Carries the CONTEXT.md and ADR format specs. Ported from [mattpocock/skills](https://github.com/mattpocock/skills) under MIT | The project has a CONTEXT.md or should start one and the decisions must outlast the session | Law 1 (Research Before Executing), Law 7 (Learn From Every Session) |
| [`handoff`](handoff.md) | Write a handoff document for the next agent to a path from `mktemp`: goal, current state, decisions, open questions, next step. Ported from [mattpocock/skills](https://github.com/mattpocock/skills) under MIT | Stopping today with the task not finished, when context is nearly full, or before switching repository or branch | Law 5 (Reflect After Every Session) |
| [`intent-driven-development`](intent-driven-development.md) | Turn an ambiguous or high-impact change into numbered acceptance criteria (AC-NNN) with a named check for each and explicit scope, before building | Clarifying a feature, defining acceptance criteria, de-risking a security, data, migration or integration change, or preparing requirements for another agent | Law 2 (Plan Is Sacred) |
| [`reconcile`](reconcile.md) | Read git ground truth (branch, status, stashes, worktrees, ahead/behind) before any mutation, then confirm a push landed | Another session may be writing to the same checkout, when the tree is not what you expect, or when finished work needs to land | Law 1 (Research Before Executing) |
| [`roast`](roast.md) | Attack an idea as five personas (Contrarian, Expansionist, Logician, Researcher, Buyer), then give one GO / RESHAPE / KILL verdict and the cheapest 48-hour test | Deciding whether to spend months building a product, feature or bet, before any plan or code exists, or when the user says roast this, pressure-test this idea or wants a blunt second opinion | Law 1 (Research Before Executing) |
| [`simplicity-review`](simplicity-review.md) | Find code that is more complicated than the job needs. Two modes: review reports TRIM findings or GO and edits nothing; apply simplifies one change at a time, reruns the existing tests unmodified after each, and undoes a change that fails | A feature works and its tests pass but the code is heavier than it should be, or a diff is larger than the task | Law 4 (Verify Before Reporting) |
| [`skill-distillation`](skill-distillation.md) | Turn tool sequences that recurred across successful sessions into draft lessons for the user to review | A multi-step task succeeded the same way a second or third time, or in a retrospective | Law 7 (Learn From Every Session) |
| [`wild-risa-balance`](wild-risa-balance.md) | Shape a recommendation list as bold options (WILD: Wild, Imaginative, Limitless, Disruptive) above a safe baseline (RISA: Realistic, Important, Specific, Agreeable) | Writing a list of 3 or more recommendations, or when a plan looks too cautious or too speculative | Law 2 (Plan Is Sacred) |
<!-- generated:tier-2:end -->

Write safety for autonomous runs is not a tier-2 skill. It is a switch on the tier-1 guard hook: `CI_GATEGUARD_TARGET_LOCK=block` has [`hooks/gateguard.mjs`](../hooks/gateguard.mjs) deny a file-tool write whose absolute path is outside the session's repository. Relative paths and shell commands pass. That switch replaced the `safety-guard` skill, retired on 2026-08-07.

## Always-bundled companions

Frontmatter `tier: companion`. One skill carries it, and it ships in the same plugin bundle as everything above. The largest companion plugin it routes to is [obra/superpowers](https://github.com/obra/superpowers).

<!-- generated:tier-companion:start (written by npm run fix:counts from the skill files; edit the frontmatter of a skill file, not this block) -->
| Skill | What it tells the agent to do | Use it when | Law |
|-------|-------------------------------|-------------|-----|
| [`superpowers`](superpowers.md) | A routing table the agent reads, not a peer skill and not a program. It names, for each kind of task, which skill to use in this plugin or in one of four optional companion plugins (brainstorming and writing-plans for Law 2, TDD for Laws 3 and 4, verification-before-completion for Law 4). When a companion is not installed, the skill tells the agent to use the next skill in the route, and after that an inline section of its own text. No skill starts by itself and no hook checks that a route was followed | Unsure which skill fits a task | Activator |
<!-- generated:tier-companion:end -->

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

## Evals

Five skills have a with/without eval under [`evals/`](../evals/README.md#behavioural-evals): `be-ambitious`, `ship`, `tdd-workflow`, `gateguard` and `audit`. Each compares an opening plan, a stated next step or a written review with the skill and without it. None runs the work. Three show a difference on their primary and two show none. They are run by hand, not in CI, and each of the five skill files ends with a line that states its own result.

## Relationship to the core skill

The core [`SKILL.md`](../SKILL.md) at the repo root states the **7 Laws**. The skills in this directory are independent of it: they do not need `SKILL.md` installed, and `SKILL.md` does not need them. `proceed-with-the-recommendation` carries its own inline summary of the 7 Laws for that reason, and it is the featured skill because it was written to walk all seven in one pass.
