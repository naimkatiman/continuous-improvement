# Gauntlet: continuous-improvement against three reference skill repos

- Date: 2026-11-30
- Status: three rounds run and committed locally on `feat/gauntlet-reference-bar` (`52fa6ea` to `d73e199`). Final: 16 of 18 open comparisons won (baseline 5) and 3 of 3 on the sealed scenario. Not pushed. Open items are the owner's decisions, listed at the end.
- Owner's ask: "improve the level of continuous improvement like the level of mattpocock, addyosmani, garry tan yc famous repo", run with `be-ambitious`, `gauntlet-loop` and `decide`.
- Positioning stays as decided in [2026-11-25-two-pillars.md](2026-11-25-two-pillars.md): two pillars and the loop lead every surface.

## What "the level of" means here

Stars are a result of distribution and of the author's audience. Nothing in this repository can produce them. What the repository can change is what a developer finds when they arrive: whether the first screen says what it is, how fast install reaches a visible result, whether each skill is better than the reference's skill for the same job, and whether a team lead trusts the whole thing after ten minutes. Those are measured here, head to head, by reviewers who do not know which side is which.

| Rung | Outcome | Judge |
|---|---|---|
| 0 (asked) | The repo is at the level of the three references | None stated |
| 1 (executed) | A cold reviewer who compares it with each reference picks it, on the first screen, the install path, the skills and the whole repo | Blind A/B reviewers, below |
| 2 (executed in part) | A regression on these dimensions is caught | In the repo: a test that checks the gateguard skill against the classifier, a test that ties the README's eval number to its results file, and `verify:all` on every pull request. Outside the repo: the comparison harness, until the owner decides it belongs in it |
| 3 (not taken) | Adoption: installs and stars move | Needs the owner: posting, a launch, and weeks of data |

## The references

| Key | Repository | Commit |
|---|---|---|
| matt | mattpocock/skills | `9d775f407fb793553675fbe2c12749c89263825d` |
| addy | addyosmani/agent-skills | `e997ac5b9a74eab332d5e9793bb38a38c8cfdd74` |
| gstack | garrytan/gstack | `e065e12ef1ad050cc80e29af0e7e2780cc77d2ff` |

Captured 2026-11-30 by shallow clone. Candidate baseline: `origin/main` at `ee98e43`.

## The test, fixed before any change

Four scenarios, each run against each reference, plus one sealed scenario.

| Id | Scenario | What the reviewer does | Comparisons |
|---|---|---|---|
| S1 | The first screen | Looks at the rendered top of the README and its first 60 lines for one minute, then says what it is, who it is for and what to type next | 3 |
| S2 | Install to first value | Walks the docs from nothing to the first visible result on Claude Code, counting commands and decisions, then repeats for Windows with Codex CLI | 3 |
| S3 | One skill, one job | Reads our skill and the reference's skill for the same stated job and walks the job through each | 9 (three pairs per reference) |
| S4 | Adopt one for the team | Browses the layout, docs, skills and CI for ten minutes as a lead choosing for eight engineers | 3 |
| H | Sealed | Not shown to anyone who builds. SHA-256 of its definition: `ee2e7b2307cc2ce7da2a9856d7663b1ed76499d5aa6476a3a77438bd1a16e7ac` | 3 |

Skill pairs for S3:

| Reference | Ours | Theirs | Job |
|---|---|---|---|
| matt | `skills/tdd-workflow.md` | `skills/engineering/tdd` | Add a small feature test-first |
| matt | `skills/audit.md` | `skills/engineering/code-review` | Review a 12-file branch before merge |
| matt | `SKILL.md` | `skills/engineering/retro` | Turn a finished session into something the next one starts with |
| addy | `skills/tdd-workflow.md` | `skills/test-driven-development` | Add a small feature test-first |
| addy | `skills/audit.md` | `skills/code-review-and-quality` | Review a 12-file branch before merge |
| addy | `skills/simplicity-review.md` | `skills/code-simplification` | Simplify a working implementation without changing behaviour |
| gstack | `skills/ship.md` | `ship` | Take a finished fix to a merged, verified pull request |
| gstack | `skills/audit.md` | `review` | Review a 12-file branch before merge |
| gstack | `skills/gateguard.md` | `careful` | Stop a destructive command from running unreviewed |

The scenario texts and dimensions are fixed in one file, SHA-256 `92301edbcede6a49aa8d8d36c061a41d6de66ea2f8d8af81be584d23efc170e0`.

### How a comparison is judged

- Each comparison is a folder with `A/`, `B/` and the task. Which side is ours is drawn at random per comparison and kept in a key file outside the folder.
- Project and author names are replaced with PROJECT, AUTHOR and ORG in both. Star counts and badges are removed. This is partial blinding: a reviewer who knows these projects can still recognise them from their content. No result here is called fully blind.
- Reviewers are fresh agents with no project rules and no access to this conversation, the key, or earlier verdicts. They pick A, B, tie or insufficient per dimension and overall, cite the passage or count that decided it, and name the smallest change that would reverse the pick.
- A win needs both of two reviewers to pick the candidate overall. If they split, a third decides, two of three. A tie or an abstention is no vote for the candidate.
- The reviewers are models. Per `be-ambitious`, their agreement is weak evidence and their disagreement is strong. The runnable gates below are the hard ones.

### Target

- 15 of the 18 open comparisons won, with all nine of S1, S2 and S4 among them.
- 2 of 3 sealed comparisons won, on the integrated final candidate, by reviewers who have not seen it before.

### Hard gates

| Gate | Check | Expect |
|---|---|---|
| G1 | `npm run verify:all` | exit 0 |
| G2 | `npm test` | exit 0 |
| G3 | The first screen of `README.md` still leads with the two pillars and the loop | `test/` positioning tests and `verify:docs-substrings` pass |
| G4 | No claim of a result that was not measured, no invented quote, number or user | Every new number in a changed doc traces to a command in this file |
| G5 | Nothing pushed, published or released without the owner's yes | `git status -sb` shows the branch ahead of nothing remote |

### Limits of this run

- Three build rounds at most in this session.
- The reference installers were not run. S2 is a documented walk for all four, so the comparison is like for like.
- The first-screen image is a local render of the README's first 140 lines with a GitHub-like stylesheet, not a capture of github.com, so star counts and the repo sidebar are out of the picture on both sides.

## Ledger

Appended per round: what was run, the count, the biggest gap, the next check.

### Round 0: baseline, `origin/main` at `ee98e43`

Two reviewers per comparison, 36 in all. `npm run verify:all` exit 0.

| Scenario | vs matt | vs addy | vs gstack | Won |
|---|---|---|---|---|
| S1 first screen | loss 0-2 | loss 0-2 | loss 0-2 | 0 of 3 |
| S2 install to first value | win 2-0 | win 2-0 | win 2-0 | 3 of 3 |
| S4 adopt for the team | loss 0-2 | loss 0-2 | win 2-0 | 1 of 3 |
| S3 skills | tdd loss, audit win, core split 1-1 | tdd loss, audit loss, simplicity loss | ship loss, audit loss, gateguard loss | 1 of 9 |

**5 of 18 won, 1 split, 12 lost. Target 15.**

What decided it, in the reviewers' words:

- S1, all six reviewers: the opening line is a slogan that does not name the artifact or the reader; a Claude Code user has no paste-ready command on the first screen; nothing shows a refused call; the pillars and loop appear three times before any payoff. All six also picked this README as the one that gives a concrete reason to believe it. The loss is clarity and the next action, not credibility.
- S2: won on what you see when it worked and on recovery for Windows and other agents. Not to be regressed.
- S4: won honesty and evidence against matt and addy and still lost overall, on coherence and maintainability. The reasons named: skill descriptions that say "Enforces" while the README says only hooks enforce; an unsourced "+2.25 points" benchmark in `skills/gateguard.md`; `tdd-workflow` claiming to enforce 80% coverage; stale contributor docs; a CI step ending in `|| true`; pull-request CI running 2 of the 20 invariants; 28 skills still shipping after the project's own audit said to retire 10.
- S3: the reference won the "when should an agent load this" dimension in all nine pairs. `tdd-workflow` tells the agent to write every test before any code and carries about 260 lines from another project. `audit` is framed for commits that already merged. `ship` cannot ship a fix that already exists and says to delete it. `gateguard` never says what happens after a refusal. `simplicity-review` only reviews. The core skill's reflection never tells the agent to save the lesson.

Biggest gap: the skills (1 of 9), then the first screen (0 of 3).

### Round 1: build

Nine builders with disjoint file ownership, each given the reviewers' findings for its files: README first screen; `tdd-workflow`, `audit`, `simplicity-review`, `ship`, `gateguard`, core `SKILL.md`; the stale contributor and user docs; four skills that contradict "only hooks enforce". Three integration builders then carried the rewrites through cross-references, tests and tool strings, and moved every "Enforces Law N" description to "what it does, when to use it, Guidance for Law N". The lead: the CI smoke step that could not fail, `verify:all` on every pull request, build, tests, and a fresh review.

Commits `52fa6ea`, `c4e2887`, `a23b777`, `a6ee688`, `887f5aa` on `feat/gauntlet-reference-bar`, local only.

### Round 1: result

Gates at the round-1 tree: `npm run build` exit 0; `npm run verify:all` exit 0, 21 of 21 checks OK. Full suite: 5,000 of 5,021 pass, 20 skipped, 1 fail. The one failure is a 2,000 ms time budget in `test/hook.test.mjs` ("completes within 2000ms" took 2,722 ms). The same test fails the same way on the untouched main checkout at `aeb5adf` on this machine (5,090 ms), and the hook, the observer and the test are byte-identical to `origin/main`, so it is machine load and not this change. G2 is recorded as not met on this host and is to be read from CI.

36 fresh reviewers, two per comparison, on the round-1 tree:

| Scenario | vs matt | vs addy | vs gstack | Won |
|---|---|---|---|---|
| S1 first screen | win 2-0 | win 2-0 | win 2-0 | 3 of 3 (was 0) |
| S2 install to first value | win 2-0 | win 2-0 | win 2-0 | 3 of 3 (was 3) |
| S4 adopt for the team | loss 0-2 | loss 0-2 | split 1-1 | 0 of 3 (was 1) |
| S3 skills | tdd, audit, core: 3 wins | tdd, audit, simplicity: 3 wins | ship, audit, gateguard: 3 wins | 9 of 9 (was 1) |

**15 of 18 won, 1 split, 2 lost (baseline 5).** The count target is met. The condition that all nine of S1, S2 and S4 are among the wins is not: S4 is 0 of 3.

Read with care: the skills were rewritten from these reviewers' own findings and then judged by reviewers of the same kind, so the 9 of 9 is the weakest number here. The sealed scenario at the end is the check on that.

What still decides S4, in the reviewers' words:

- Coherence and size. 29 skills, 30 commands, a routing skill into four companion plugins, 1,229 tracked files. Skills they call off the two pillars: `roast`, `token-budget-advisor`, `wild-risa-balance`. Marketing files at the repository root. The project's own audit says to retire 10 skills and all still ship. Five of six reviewers name a smaller default bundle as the change that would reverse their pick.
- Evidence for skills. The hooks are tested and the skills are not: "this README claims no benchmark for be-ambitious". The addy reference requires an eval file per skill.
- Cost to contribute. TypeScript compiled into committed `.mjs`, a generated mirror, 20 invariants.
- Step 6 is Law 7 and step 7 is Law 6.
- `CLAUDE.md` still says a skill "enforces" and that "skills make the agent obey".

Of these, the bundle cut, the root files, the Law numbers and `CLAUDE.md` are the owner's decisions and are not taken here. They are asked.

### Round 2: build

- A preregistered eval of `be-ambitious`: [evals/be-ambitious/README.md](../../evals/be-ambitious/README.md). Definition fixed before the run, SHA-256 `8b51bbb95e61c51cd123a73aa1d61d09d6837bd8e79f4d083a280d2b34225b4a` (README) and `4280397b4d354eaa9a6437c26e25ecf9f33f2f9f4530796a0f08e1166a55281e` (tasks).
- A test that parses the rule table in `skills/gateguard.md` and checks every row against the classifier, so the skill cannot drift from the code.
- The remaining false or unbacked statements reviewers named: the `grill-me` "verbatim" claim, the leftover text in `synthetic-checks/README.md`, the examples that read as captured runs, how each of the 16 agents is verified, and what has been done since the skills audit.

### Round 2: result

Commits `5245ee5` and `7287a8c`. `npm run build` exit 0, `npm run verify:all` exit 0 (21 of 21). Full suite: 5,004 of 5,026 pass, 20 skipped, 2 fail, both time budgets in `test/hook.test.mjs` and `test/observe.test.mjs` on code this branch does not touch.

The `be-ambitious` eval, run once as defined: with the skill invoked, 14 of 20 opening messages set a numeric target and an outside check, against 1 of 20 without it. 4 of 4 small tasks were answered directly in both arms. With the skill, the two writing tasks got no number in any of 4 replies. Tasks, criteria and every reply: [evals/be-ambitious](../../evals/be-ambitious/README.md).

42 fresh reviewers on `7287a8c`, two per comparison, the sealed scenario included for the first time:

| Scenario | vs matt | vs addy | vs gstack | Won |
|---|---|---|---|---|
| S1 first screen | win | win | win | 3 of 3 |
| S2 install to first value | win | win | win | 3 of 3 |
| S4 adopt for the team | loss 0-2 | loss 0-2 | win 2-0 | 1 of 3 |
| S3 skills | 3 wins | 3 wins | 3 wins | 9 of 9 |
| **H, sealed: day two, a flaky test has to be fixed and merged today** | loss 0-2 | loss 0-2 | win 2-0 | **1 of 3** |

16 of 18 open comparisons won. The sealed scenario missed its target of 2 of 3. All four losing reviewers gave the same reason: the bundle has nothing for diagnosing a failure that shows on only some runs, `ship` step 3 assumes the defect reproduces every time, debugging is routed to companion plugins that are not installed, and the README never says which skill to reach for. The sealed scenario found a gap that 18 open comparisons did not.

### Round 3: build and result

Commit `d73e199`: `ship` step 3 gains a branch for an intermittent failure (measure `k of 20`, raise the rate, name the cause, write a test that fails every time, or prove the fix with at least `ln(0.01) / ln(1 - p)` zero-failure runs); the README gains "Which skill for which job", linked from the first screen; `tdd-workflow`, the lookup table and the bug-fix routing chains say the same.

Having read the sealed scenario's verdicts, the lead could no longer use it as a sealed check. An independent agent wrote a second one, H2, which the lead did not read until the verdicts were in. SHA-256 of its definition: `d300cdcd89c5f838582549f3a654c4027a59204c90a1073778ea929cff51a8e6`. H2 is "day nine, on a client's repository whose rules you do not control": keep the agent from committing or pushing, switch one behaviour off for one project only, and account for everything written outside the repository so it can be removed.

48 fresh reviewers on `d73e199`, two per comparison, all 24 comparisons:

| Scenario | vs matt | vs addy | vs gstack | Won |
|---|---|---|---|---|
| S1 first screen | win 2-0 | win 2-0 | win 2-0 | 3 of 3 |
| S2 install to first value | win 2-0 | win 2-0 | win 2-0 | 3 of 3 |
| S4 adopt for the team | loss 0-2 | loss 0-2 | win 2-0 | 1 of 3 |
| S3 skills | 3 wins | 3 wins | 3 wins | 9 of 9 |
| H, day two (no longer sealed: round 3 was built from its findings) | win 2-0 | win 2-0 | win 2-0 | 3 of 3 |
| **H2, sealed** | win 2-0 | win 2-0 | win 2-0 | **3 of 3** |

**Final, on `d73e199`: 16 of 18 open comparisons (baseline 5), and 3 of 3 on the sealed scenario.**

### Round 4: target, fixed before the build (2026-12-01)

The owner's instruction after the round-3 report: let the reviewers finish, then build. The limit of three rounds above was this session's own and is lifted by that instruction.

The gap is S4 against matt and addy. The four losing verdicts name two things a build can change: the README is 655 lines, and the project's own audit lists retirements that never happened. Round 4 builds both and measures them apart, so the owner can see what the retirements buy before deciding on them.

- **Arm A, `feat/gauntlet-reference-bar`:** the README cut to its first screen, the loop, which skill for which job, install, agents and limits, with the rest moved to `docs/` and nothing deleted.
- **Arm B, `feat/core-bundle`, stacked on arm A:** the retirements from the 2026-11-20 audit that this branch did not overturn, one commit per skill, so each stays a separate decision and can become its own pull request ([docs/deferred.md](../deferred.md): one operator decision and one PR per skill). `tdd-workflow` and `simplicity-review` were marked for retirement by that audit, were rewritten in round 1 and won their blind comparisons, so they stay. The `superpowers` router stays too: removing it removes two of the 20 invariants, which `CLAUDE.md` and `AGENTS.md` name, and those files are not edited without the owner's yes.

Targets:

| What | Target |
|---|---|
| S4 on arm B | 3 of 3 |
| S1, S2, S3 on both arms | No comparison that was won on `d73e199` is lost |
| A new sealed scenario, H3, on arm B | 2 of 3. Written by an independent agent, unread by the lead until the verdicts are in |
| G1 | `npm run verify:all` exit 0 at every commit on both arms |
| G5 | Nothing pushed |

S4 is run on both arms. The difference between them is what the retirements are worth.

The README's closing comment, which named this plan as the reason for its structure, is removed in arm A (a reviewer read it as a sign the page was tuned for review). What it recorded: the first screen is one sentence for what and who, the quick start, the refusal, then the loop, on top of [2026-11-25-two-pillars.md](2026-11-25-two-pillars.md). Structures this replaced: [2026-11-22-readme-all-agents.md](2026-11-22-readme-all-agents.md), [2026-11-20-frontier-model-refresh.md](2026-11-20-frontier-model-refresh.md), [2026-08-22-readme-still-useful.md](2026-08-22-readme-still-useful.md), [2026-06-28-readme-progressive-disclosure.md](2026-06-28-readme-progressive-disclosure.md).

### Round 4: build

After the first S4 measurements the owner said to proceed, which lifts G5: everything below is a squash-merged pull request on green CI, 20 in all, `#368` to `#387`, between 2026-12-01 and 2026-12-02.

- **Arm A, `#368` to `#377`:** the work of rounds 1 to 3; the README from 655 lines to 237, with the rest moved to `docs/` word for word; `CLAUDE.md` and `AGENTS.md` no longer say that a skill enforces, and a test keeps the two files in step; `npm run fix:counts`; the marketing files moved to `assets/marketing/`; a routing eval with cases for every skill (`npm run eval:routing`).
- **Arm B, `#378` to `#385`, one pull request per retirement:** `token-budget-advisor`, `strategic-compact`, `state-reconciliation`, `recovery-classification`, `worktree-safety`, `workspace-surface-audit`, `ralph`, and the commands `/swarm` and `/learn-eval`. `main` went from 29 skills to 22 and now has 26 commands. Each retirement kept the part that still earned its place inside a surviving skill.
- **Evals, `#386` and `#387`:** four more skills have a with/without eval, designed, criticised and hashed before any reply existed ([evals/README.md](../../evals/README.md)). `ship` and `gateguard` show a difference on their primary. `tdd-workflow` and `audit` show none. The `ship` eval found one criterion that came out worse with the skill, and `#387` changes step 3 for it without a new measurement.

### Round 4: result

S4 was measured after each step, two fresh reviewers per comparison:

| Candidate | vs matt | vs addy | vs gstack |
|---|---|---|---|
| `d73e199`, before round 4 | loss 0-2 | loss 0-2 | win 2-0 |
| README cut | loss 0-2 | loss 0-2 | win 2-0 |
| and the rules files fixed | split 1-1 | loss 0-2 | win 2-0 |
| and the sync test, `fix:counts`, the marketing move (the split did not repeat) | loss 0-2 | loss 0-2 | win 2-0 |
| README cut and the eight retirements | loss 0-2 | loss 0-2 | win 2-0 |

The other 15 open comparisons were run once after the README cut and all 15 held.

The final run is on `main` at `958c9b9`, with everything above merged. 42 fresh reviewers, two per comparison, on all 18 open comparisons and a third sealed scenario, H3. An independent agent wrote H3 and the lead did not read it until the verdicts were in. SHA-256 of its definition: `d2000e5dd71b09e4acf439694be12b6a532295c9dab16126b0367fca1d776e3c`. H3 is "week three, a half-finished change changes hands": an engineer is off sick mid-change, and a second engineer has to carry on from her pushed branch on another laptop in a fresh session.

| Scenario | vs matt | vs addy | vs gstack | Won |
|---|---|---|---|---|
| S1 first screen | win 2-0 | win 2-0 | win 2-0 | 3 of 3 |
| S2 install to first value | win 2-0 | win 2-0 | win 2-0 | 3 of 3 |
| S4 adopt for the team | loss 0-2 | loss 0-2 | win 2-0 | 1 of 3 |
| S3 skills | 3 wins | 3 wins | 3 wins | 9 of 9 |
| **H3, sealed** | split 1-1 | loss 0-2 | win 2-0 | **1 of 3** |

**Round 4 missed both of its targets.** S4 is still 1 of 3, and the sealed scenario is 1 of 3 against a target of 2.

What moved inside S4: against matt and addy, all four reviewers now give the candidate two of the four dimensions, evidence and honesty. All eight of those verdicts cite the evals, and the four on evidence cite the hook as well. Coherence and maintainability go to the reference four times of four. The reason is the same one as in round 3, stated more narrowly: the proven part (the hook and the five skills with an eval) sits inside 1,379 tracked files with four vendored plugins, the lessons system, the MCP server and the companion router, and a contributor has to run a build, a mirror and count checks to change one skill. Three of the four name the same reversal: a small default install of the hook and a handful of skills, with the rest optional. The fourth asks for one idea across the README, without the featured skill and the companion routing, and for the Laws renumbered to match the steps. The retirements were one of the changes the round-3 reviewers asked for, and the pick did not move after them.

What H3 found, which the 18 open comparisons did not: the records that would carry a half-finished change to another person stay on the first person's machine. `planning-with-files` is opt-in and nothing says to commit its files, `/handoff` writes its note to a temporary path outside the repository, and lessons live in the home folder. The candidate was ahead in all three comparisons on reporting what was checked and what was not, and ahead of matt on what to do when the plan breaks. It still lost to addy and split with matt on whether the plan travels with the branch. Every losing reviewer names the same reversal: write the plan and its progress into the repository by default for a change of this size, commit them with each step, and write the handoff note into the repository.

Eval fixture files (`evals/*/fixtures/`) were left out of the candidate's packet in this run, the same rule the packet builder already applied to the addy reference.

## Against the target

Rounds 1 to 3, on `d73e199`:

| Target | Result |
|---|---|
| 15 of 18 open comparisons | Met: 16 |
| All nine of S1, S2 and S4 among the wins | Not met: S4 is 1 of 3 |
| 2 of 3 sealed comparisons | Met on H2 (3 of 3). The first sealed scenario was lost 1 of 3 and is the reason round 3 exists |
| G1 `npm run verify:all` | Met: exit 0, 21 of 21, at every commit |
| G2 `npm test` exit 0 | Not met on this host. Four full runs gave 16, 1, 2 and 7 failures of 5,021 to 5,026, every one a time budget or a 5-second spawn timeout in hook and server tests this branch does not touch. Run alone, the files pass except "completes within 2000ms", which also fails on the untouched main checkout on this machine. CI on Linux is the reference and has not run: nothing is pushed |
| G3 two pillars and the loop still lead | Met: the first-screen tests pass |
| G4 no unmeasured claim | Met: the one new number in the README is read from the eval's results file by a test |
| G5 nothing pushed | Met: local commits only on `feat/gauntlet-reference-bar` |

Round 4, on `main` at `958c9b9`:

| Target | Result |
|---|---|
| S4, 3 of 3 | Not met: 1 of 3, the same two losses |
| No comparison won on `d73e199` is lost | Met: the 16 open wins held |
| H3, sealed, 2 of 3 | Not met: 1 of 3 (one win, one split, one loss) |
| G1 `npm run verify:all` | Met: exit 0 on every pull request, locally and in CI |
| G2 the full suite | Met in CI on Linux: each of the 20 pull requests merged on a green run. On this host the same time-budget tests still fail under load |
| G5 nothing pushed | Lifted by the owner: 20 pull requests merged |

## What still loses, and whose call it is

S4 against matt and addy, four reviewers, one reason each time: the repository ships more than its proven part needs. Of the round-3 list, three items are done (the retirements the audit asked for, the marketing files, the rules files) and S4 did not move. What is left is the owner's decision:

- **What the default install holds.** The reviewers ask for the hook, `be-ambitious` and a handful of skills by default, with the companion router, the off-pillar skills and the vendored companions optional. An experiment branch, `experiment-ci-extras`, builds the first half of that as an optional second plugin. It is not merged and not yet measured; its plan is `docs/plans/2026-12-01-ci-extras-plugin.md` on that branch.
- **Renumbering the Laws** so step 6 is not Law 7.
- **The contributor path.** Changing one skill still means a build, a generated mirror and count checks. `npm run fix:counts` shortened it and reviewers still count it against the candidate.

H3 against matt and addy, one reason: the plan and its progress do not travel with the branch. Two changes would answer it, and both change what the agent writes into a user's repository, so they are the owner's call too:

- Make `planning-with-files` the default for a change above a stated size, and say to commit its files with each step.
- Have `/handoff` write its note into the repository, where today it writes to a temporary path.

## How far to trust these numbers

- The reviewers are models, and the blinding is partial. Names were scrubbed, the projects can still be recognised by their content, and one reference command kept a fragment of its author's name after scrubbing.
- The skills were rewritten from reviewers' findings and judged again by reviewers of the same kind. 9 of 9 on skills is the weakest number in this file. The sealed results are the stronger ones, because nothing was built against them.
- A reviewer preferring a document is not a user getting a better result. The behavioural measurements here are the five with/without evals. They grade a plan, a stated next step or a written review, never the work, and two of the five show no difference.
- S4 was measured five times in round 4 and gave the same two losses four times and one split once. Read a single split as noise.
- The references were not installed or run. Install comparisons are a walk through the documentation on both sides.

## Rerun

The packet builder, scenario files, keys, reviewer journals and scoring script are kept outside the repository at `D:\Ai\ci-gauntlet-20261130` on the owner's machine, with a README. All three sealed scenarios are now spent: write a new one before the next run.
