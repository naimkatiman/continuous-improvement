# A plan that travels with its branch

- Date: 2026-12-03
- Status: Built on 2026-12-03. The four-reviewer review this plan asked for was not run: on 2026-12-03 the owner told the lead to settle the remaining work, and only the owner can start that review. The three questions for the review were settled with this draft's own defaults, as [How the questions were settled](#how-the-questions-were-settled) records. H4 was run on the candidate and a same-day control: one of three comparisons on both arms, so its standard was missed and the change made no difference to it. The result is in the gauntlet plan.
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

**1. One folder per branch.** When planning is in use, its files live in `.plans/<branch>/`, where `<branch>` is the current branch's name with every character outside `A-Z a-z 0-9 . _ -` replaced by `-` (`feat/new-store` becomes `feat-new-store`). A leading dot becomes `-` too, so the folder is never `.`, `..` or hidden. The folder holds `task_plan.md`, `findings.md`, `progress.md` and, when one is written, `handoff.md`. Two branches do not write the same path, with one exception found in the build: names that differ only in replaced characters (`feat/a` and `feat-a`) share a folder. A folder left behind on the default branch belongs to another branch, and nothing reads it. On the default branch itself a plan goes to that branch's folder (`.plans/main/`) and stays there until someone removes it, as a root plan does today.

**2. Readers look in the branch's folder first.** `hooks/goal-drift-stop.mjs`, the `ci_plan_init`, `ci_plan_status` and `ci_goal_check` MCP tools, and the `/planning-with-files` and `/goal-check` commands resolve the plan in this order: `.plans/<branch>/task_plan.md`, then `task_plan.md` in the root (plans that exist today keep working), then the `goal.md` under the lessons folder as now. With no git repository, or a detached HEAD, only the root is used. The same holds where the project root is a subfolder of a repository: the branch is read from `<root>/.git/HEAD` and from nowhere above it (see [As built](#as-built)). This also removes the stale-goal hazard: a finished plan that reached the default branch is in another branch's folder, and nothing reads it.

**3. Planning stays opt-in. Travel is the default once it is on.** Nothing here turns planning on by itself. When the user asks for it, `init` creates the files in the branch's folder, and `checkpoint` says to commit them in the same commit as the work they describe. Two things turn that off:

- `CI_PLAN_TRAVEL=off` (a project or user setting, like the other switches): files go to the root as today, and nothing says to commit them.
- A project rule that the agent does not commit: the files are still written to the branch's folder, and the agent says so and leaves the commit to the user.

**4. The handoff note goes with them.** `/handoff` writes `.plans/<branch>/handoff.md` when that folder exists or when the user asks for a note that travels (`/handoff --repo`). Otherwise it writes to a `mktemp` path as today. The skill's "Ported verbatim in behavior" line and its description change to say what differs from the upstream skill.

**5. What is never written to these files.** The templates and both commands say it in one place: no secret, token, password, key or environment value, no customer or personal data, and no full command output. `progress.md` records the command and one line of outcome.

**6. Removal before merge.** The files are for the life of the branch. The `ship` skill's step before the merge removes `.plans/<branch>/` in the branch's last commit and puts the final state in the pull request's description. `/planning-with-files status` says so when it finds the current branch's folder on a branch that is about to merge, and names any `.plans/` folder on the default branch as left over. Nothing enforces the removal: a leftover folder is clutter, and by point 2 it is not read.

**7. Pickup.** `/planning-with-files recover` reads the branch's folder and then the handoff note if there is one. The resume line in `SKILL.md` and the `reconcile` skill's trigger gain the case "a branch picked up from someone else".

## As built

Where the build follows the design, the design above is the record. What it adds or does differently:

- **The branch is read from `.git/HEAD`, and no git process is started.** `lib/plan-paths.mjs` reads `<root>/.git/HEAD`, or the HEAD of the directory a `gitdir:` line names when `.git` is a file (a linked worktree, a submodule). The goal-drift hook runs at every turn end on a 5 second budget, and two file reads cost less than a process. Only the project root is looked at. A root that is a subfolder of a repository has no `.git`, so it uses the root files as before. Looking upward was not built: a temp folder or a project folder inside somebody's home repository would then get that repository's branch.
- **`CI_PLAN_TRAVEL=off` is the whole old behaviour.** Files are written to the root and read from the root, and a branch's folder is not read even when one exists. It has no `CLAUDE_` alias: it is a new switch.
- **Reading follows the files, writing follows the branch.** `ci_plan_init` writes to the branch's folder whenever there is a branch. `ci_plan_status` reads the branch's folder once it holds one of the three files, and the root until then. `ci_goal_check` and the hook try the branch's `task_plan.md`, then the root's, then `goal.md`. So `init` on a branch starts a new plan even when an old one sits in the root, which also ends the "init never overwrites, so the next task cannot start a plan" problem.
- **What the tools print.** With the files in the root, the reply of `ci_plan_init` and `ci_plan_status` is unchanged, so the recorded demo of the goal check did not change. With a branch's folder, both add a `Plan folder` line, `ci_plan_init` adds one paragraph (commit the files with the work unless the project's rules say the agent does not commit, and remove the folder before the merge), and `ci_plan_status` names the folders of other branches as not read.
- **The never-written rule is one quoted line under the heading of each template**, and in the fallback text the server uses when a template is missing. `ci_plan_status` leaves that line out when it decides whether a file holds notes yet.
- **The removal step sits in step 8 of `skills/ship.md`**, before the merge and not at the push: a pull request that stays open for review keeps its folder, because whoever carries the branch on needs it.
- **The `reconcile` description says "when taking over a pushed branch"**, and the words "picked up from someone else" are in its "When to Activate" list. With those words in the description, the routing eval ranked `reconcile` above `grill-me` on one of `grill-me`'s prompts (the shared word was "else").
- **Changed after two reviews of the diff** (one of the code, one of the instruction text, both on 2026-12-03, in place of the four-reviewer review of this plan). A branch name whose folder name would pass 100 characters is cut and given seven characters of its hash, because a 300-character name made `ci_plan_init` fail. A checkpoint and a handoff note ask for no commit of their own: the files are included when the work is committed, and where the project or the user says the agent does not commit, the commit and the removal stay with the user. The commands send the agent to the folder the tools print, because in a session started in a subfolder of a repository the tools use that subfolder. `recover` has a way in when no folder matches the branch. The removal step of `ship` sits inside the case where the merge is permitted. The progress template no longer asks for "outputs". Left as found: two branches whose names differ only in letter case share a folder on Windows and macOS, and a `task_plan.md` in the branch's folder with no `## Goal` hides a root plan that has one.
- **Not built: the `status` check for "about to merge".** The command text says what to tell the user. No code knows that a branch is about to merge.

## How the questions were settled

| Question | Settled as | Why |
|---|---|---|
| 1. `.plans/` or a folder under `docs/`? | `.plans/` | The draft's default. The files are working state for the life of a branch and are removed before the merge, and a `docs/` path reads as something to keep |
| 2. A check for the removal before merge? | None | The draft's default. A folder that reaches the default branch is not read by anything, so a miss costs clutter and nothing else. A line in the opt-in `hook-pack` stays open as a follow-up |
| 3. Travel by default once planning is on? | Yes | The draft's default, with the two exits: `CI_PLAN_TRAVEL=off`, and a project rule that the agent does not commit, where the files are still written to the branch's folder and the commit is left to the user. Both exits are pinned by tests on the command text |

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

These are the files the build changed.

| Layer | Files |
|---|---|
| Path resolution (new, shared) | `src/lib/plan-paths.mts`: the branch slug, the branch from `.git/HEAD`, the folder, the lookup order, `CI_PLAN_TRAVEL`, the folders of other branches |
| Hook | `src/hooks/goal-drift-stop.mts` (reads through the new module) |
| MCP server | `src/bin/mcp-server.mts`: `ci_plan_init`, `ci_plan_status`, `ci_goal_check`. `src/lib/plugin-metadata.mts`: the three tools' descriptions |
| Bundle | `src/bin/generate-plugin-manifests.mts`: `lib/plan-paths.mjs` joins the files copied into the plugin bundle |
| Commands and skills | `commands/planning-with-files.md`, `commands/handoff.md`, `skills/handoff.md`, `commands/goal-check.md`, `skills/ship.md`, `skills/reconcile.md`, `SKILL.md` |
| Templates | `templates/planning-with-files/*.md` (the never-written rule) |
| Tests | New: `src/test/plan-paths.test.mts`, `src/test/mcp-plan-travel.test.mts`, `src/test/plan-travel-text.test.mts`. Extended: `src/test/goal-drift-stop.test.mts`. Changed: `src/test/mcp-server-roots.test.mts`, where one case runs `ci_plan_init` in a repository on a branch and now finds the files in that branch's folder |
| Docs | The `handoff` rows of `docs/skills.md` and `skills/README.md`, `docs/using-this-plugin.md`, `docs/discipline.md` (the disk note and a `CI_PLAN_TRAVEL` row in the switch table), `docs/claude-code.md` (the uninstall note, and the listing's character count, which the two changed descriptions moved from about 18,100 to about 18,300), `docs/memory.md`, `docs/landing/index.html` (the row on what is written inside a repository, and the test count), `llms.txt`, `CHANGELOG.md`. The README loop table was left alone: it names `task_plan.md` and not where the file lives |
| Generated | `bin/`, `lib/`, `hooks/`, `test/` `.mjs`, `docs/skill-catalog.html`, the manifests, and the `plugins/` mirror, by `npm run build` |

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
