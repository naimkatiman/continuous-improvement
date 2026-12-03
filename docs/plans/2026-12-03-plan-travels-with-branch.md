# A plan that travels with its branch

- Date: 2026-12-03
- Status: Draft, not reviewed, nothing built. It needs the four-reviewer review before any code, because it changes what the agent writes into a user's repository.
- Why: decision 5 of [2026-11-30-gauntlet-reference-bar.md](2026-11-30-gauntlet-reference-bar.md). The owner decided on 2026-12-03 that this is built under its own plan, and not as a wording change.

## The problem

Sealed scenario H3: an engineer is off sick in the middle of a change, and a second engineer has to carry on from her pushed branch on another laptop, in a fresh session. The blind reviewers found that the records which would let him do that stay on her machine:

- `/planning-with-files` is opt-in, writes `task_plan.md`, `findings.md` and `progress.md` to the repository root, and nothing says to commit them.
- `/handoff` writes its note to a `mktemp` path outside the repository.
- Lessons and the tool-call log live in the home folder.

Every reviewer who picked the reference named the same reversal: the plan and its progress should be in the repository, committed with the work, and the handoff note with them.

## Why the obvious fix is wrong

"Tell the agent to commit the three root files" was the first recommendation, and three rounds of review took it apart:

- Two branches write the same three paths, so the second to merge conflicts.
- After a squash merge the finished plan sits on the default branch. `hooks/goal-drift-stop.mjs` reads `task_plan.md` from the project root, so every later session is scored against a goal that is done.
- `/planning-with-files init` never overwrites existing files, so the next task cannot start a plan.
- `progress.md` records the commands that were run. Pushing it has no rule about secrets or client data.
- In a client repository where the agent must not commit (sealed scenario H2, won 3 of 3), a rule to commit plan files is the wrong default.

## The design

**1. One folder per branch.** When planning is in use, its files live in `.plans/<branch>/`, where `<branch>` is the current branch's name with every character outside `A-Z a-z 0-9 . _ -` replaced by `-` (`feat/new-store` becomes `feat-new-store`). The folder holds `task_plan.md`, `findings.md`, `progress.md` and, when one is written, `handoff.md`. Two branches cannot write the same path, and a folder left behind on the default branch belongs to no current branch.

**2. Readers look in the branch's folder first.** `hooks/goal-drift-stop.mjs`, the `ci_plan_init`, `ci_plan_status` and `ci_goal_check` MCP tools, and the `/planning-with-files` and `/goal-check` commands resolve the plan in this order: `.plans/<branch>/task_plan.md`, then `task_plan.md` in the root (plans that exist today keep working), then the `goal.md` under the lessons folder as now. With no git repository, or a detached HEAD, only the root is used. This also removes the stale-goal hazard: a finished plan that reached the default branch is in another branch's folder, and nothing reads it.

**3. Planning stays opt-in. Travel is the default once it is on.** Nothing here turns planning on by itself. When the user asks for it, `init` creates the files in the branch's folder, and `checkpoint` says to commit them in the same commit as the work they describe. Two things turn that off:

- `CI_PLAN_TRAVEL=off` (a project or user setting, like the other switches): files go to the root as today, and nothing says to commit them.
- A project rule that the agent does not commit: the files are still written to the branch's folder, and the agent says so and leaves the commit to the user.

**4. The handoff note goes with them.** `/handoff` writes `.plans/<branch>/handoff.md` when that folder exists or when the user asks for a note that travels (`/handoff --repo`). Otherwise it writes to a `mktemp` path as today. The skill's "Ported verbatim in behavior" line and its description change to say what differs from the upstream skill.

**5. What is never written to these files.** The templates and both commands say it in one place: no secret, token, password, key or environment value, no customer or personal data, and no full command output. `progress.md` records the command and one line of outcome.

**6. Removal before merge.** The files are for the life of the branch. The `ship` skill's step before the merge removes `.plans/<branch>/` in the branch's last commit and puts the final state in the pull request's description. `/planning-with-files status` says so when it finds the current branch's folder on a branch that is about to merge, and names any `.plans/` folder on the default branch as left over. Nothing enforces the removal: a leftover folder is clutter, and by point 2 it is not read.

**7. Pickup.** `/planning-with-files recover` reads the branch's folder and then the handoff note if there is one. The resume line in `SKILL.md` and the `reconcile` skill's trigger gain the case "a branch picked up from someone else".

## What it does not cover

- A change whose author never turned planning on. Then there is still nothing in the branch but the commits. Turning planning on by default for a change of some size is a separate decision: it needs a trigger the agent can check when it plans, and it is not proposed here.
- Lessons and the tool-call log. They stay in the home folder.
- Enforcement. These are instructions in skills and commands, apart from the path the hook and the MCP tools read.

## Alternatives considered

| Alternative | Why not |
|---|---|
| Commit the three root files | The five problems above |
| Only move the handoff note into the repository | Fails the case H3 is about: nobody runs `/handoff` before an absence they did not plan |
| `git notes` | Not pushed or fetched by default, and most tools do not show them |
| The issue tracker, as the two references do | Needs a tracker and a network. This package's hooks and tools are local by design |
| A single `PLAN.md` per repository | The collision and the stale-goal problem again |

## Files this touches

| Layer | Files |
|---|---|
| Path resolution (new, shared) | `src/lib/plan-paths.mts`: the branch slug, the folder, the lookup order, `CI_PLAN_TRAVEL` |
| Hook | `src/hooks/goal-drift-stop.mts` (reads through the new module) |
| MCP server | `src/bin/mcp-server.mts`: `ci_plan_init`, `ci_plan_status`, `ci_goal_check` |
| Commands and skills | `commands/planning-with-files.md`, `commands/handoff.md`, `skills/handoff.md`, `commands/goal-check.md`, `skills/ship.md`, `skills/reconcile.md`, `SKILL.md` |
| Templates | `templates/planning-with-files/*.md` (the never-written rule) |
| Docs | `README.md` loop table (step 2), `docs/skills.md` rows through their frontmatter, `docs/memory.md`, `CHANGELOG.md` |
| Generated | `bin/`, `lib/`, `hooks/`, `test/` `.mjs`, and the `plugins/` mirror, by `npm run build` |

Three commits by layer: the path module with the hook and the MCP tools, then the commands, skills and templates, then the docs.

## Tests, written first

- `plan-paths`: the slug for names with `/`, spaces, unicode and a leading dot; detached HEAD and no repository fall back to the root; the lookup order; `CI_PLAN_TRAVEL=off`.
- `goal-drift-stop`: a plan in the branch's folder is read; a root plan is still read when the folder is absent; another branch's folder is not read.
- MCP: `ci_plan_init` writes to the branch's folder, and to the root with the switch off; it never overwrites; `ci_plan_status` and `ci_goal_check` find the same file the hook does.
- Text contracts: both commands and the templates carry the never-written rule; `skills/handoff.md` no longer says "verbatim in behavior"; `skills/ship.md` names the removal step.

## Gates

| Gate | Check |
|---|---|
| G1, G2 | `npm run verify:all` exit 0, and CI green on the pull request |
| No plan that exists today breaks | The root-file tests above, and the demo capture test for `ci_plan_init` and `ci_goal_check` |
| H2 is not lost | The text contract for "the agent does not commit", and H2's three comparisons are not run again unless a reviewer of this plan asks |
| H4, sealed | Run on this candidate with a same-day control from `main`, two packet sets for each arm. This is what H4 was held for. The standard is two of its three comparisons with at least 3 of 4 votes |
| G4 | Every doc sentence about where files are written matches the path module, by test |

## Questions for the review

1. Is `.plans/` the right name, or should it sit under `docs/`? A dot folder stays out of the way. A `docs/` path is seen and reviewed.
2. Should the removal before merge have a check, for example a line from the opt-in `hook-pack` on a push that still carries the branch's folder?
3. Is travel-by-default the right call once planning is on, given H2?
