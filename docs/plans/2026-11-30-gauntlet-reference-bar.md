# Gauntlet: continuous-improvement against three reference skill repos

- Date: 2026-11-30
- Status: Reviewed on 2026-12-03, and the owner answered its seven questions the same day. Log in [2026-11-30-gauntlet-reference-bar.review.md](2026-11-30-gauntlet-reference-bar.review.md).
- Where it stands: six rounds run, and the reviewer target is closed (2026-12-03). 16 of 18 open comparisons are won (baseline 5). S4 against addy is recorded as a difference in kind: 0 of 32 reviewer votes since round 5, the last 8 with the name scrub corrected. S4 against matt is recorded as even. Sealed scenarios: H 1 of 3, H2 3 of 3, H3 1 of 3 as run (a third vote taken late would make it 2 of 3), H4 1 of 3, run on 2026-12-03 and spent. Rounds 1 to 4 are merged to `main` in #368 to #387. Round 5's experiments are not merged and its draft is closed. Round 6's change, pull request #396, was closed unmerged on 2026-12-03 and replaced by a small lint, `bin/check-skill-rows.mjs`. The remedy for H3, a plan that travels with its branch, merged as pull request #395.
- This file is a record and a set of targets. It specifies no build: each build has its own plan, linked from its round.
- Owner's ask: "improve the level of continuous improvement like the level of mattpocock, addyosmani, garry tan yc famous repo", run with `be-ambitious` ([skills/be-ambitious.md](../../skills/be-ambitious.md)), `gauntlet-loop` and `decide`. The last two are skills on the owner's machine and are not in this repository: the first sets the blind A/B method used here, the second sends closed choices to a small decisions model.
- Positioning stays as decided in [2026-11-25-two-pillars.md](2026-11-25-two-pillars.md): two pillars and the loop lead every surface.
- What ended the reviewer work: round 6, as decision 1 below sets out. The original target could not end it: it asks for comparisons "won", and since round 5 the method counts votes against a same-day control, with no rule that turns votes into a win. From here the work is judged by adoption, against the baseline and target in decision 7.

## Decisions the owner took on 2026-12-03

The review put seven questions to the owner, each with the lead's recommended answer. The owner accepted all seven.

1. **The reviewer target closes after round 6**, with the result recorded as it is and no further rounds built for it:
   - S1, S2, S3 and S4 against gstack: won, 16 of 18.
   - S4 against addy: round 6 is the first run with the name scrub corrected. The candidate gets 4 overall votes there, over two packet sets. If all 4 go to addy, it is recorded as a difference in kind (a small prose repository against a tested product with a build) and closed. If the candidate gets any, that comparison is run once more on a later day, two sets for each arm, and closed on that result whatever it is.
   - S4 against matt: recorded as even and closed. Since round 5 the candidate has 16 of 24 votes on `main` and three near copies of it, and the result changes between runs of the same content.
   - The sealed half (2 of 3) stops being an end condition. Sealed scenarios stay as a check, run when a change alters what the agent does.
   - After that the work is judged at rung 3 (decision 7).
2. **The files beside the product**, each on its merits and with no further reviewer run:
   - `docs/ai-improvement/` is removed, because it is stale. Two kept plan docs cite the folder and now point at nothing, and the person and local path its README named stay in the history.
   - The dated plan docs, this file among them, stay. Comments in 52 source files cite them as the reason for a rule.
   - `third-party/` and its four marketplace entries stay until there is usage to decide on. Removing them would also change three of the 20 invariants and the router.
3. **The two round-5 branches.** Draft #389 is closed. The renumbered Laws are not merged. If the owner asks for them, commit `13c8f1d` is rebuilt on `main`, because the branch it sits on is not to be merged.
4. **The harness and the reviewer journals** go to their own private repository, not this one.
5. **H3, the plan that does not travel with the branch, is built**, under its own plan and not as a wording change. Three reviews of this file showed that the small version does not hold: telling the agent to commit `task_plan.md`, `findings.md` and `progress.md` makes two branches write the same three root files, leaves a finished plan on the default branch where the goal-drift hook scores later sessions against it, and pushes a file that records the commands that were run. That plan has to settle where the files live so that two branches cannot collide, who removes them before a merge, how a project turns the behaviour off, what must never be written to them, and the lines in `skills/handoff.md` and `commands/handoff.md` that say the note goes to a temporary path and that the skill is "verbatim in behavior". H4 is held for that candidate.
6. **The lead may merge round 6's pull request once its gates are met**, as a squash merge on green CI.
7. **Rung 3 is taken.** The open count has been 16 of 18 since round 2, and what the owner asked for (the level of three repositories people already use) is a matter of adoption that reviewers cannot measure.
   - The baseline, recorded 2026-12-03: 11 stars and 6 forks (`gh api repos/<owner>/<repo>`), 266 npm downloads in the week to 2026-12-01 and 736 in the 30 days to that date (`api.npmjs.org/downloads/point/last-week/<package>` and `last-month`).
   - The first step is launch copy written from the README's first screen, the one that won S1, under its own plan and held to G4. The draft thread in `assets/marketing/` is not it: its own header says it has not been updated since v3.0.0 and is wrong where it differs from the README.
   - The owner posts it, and picks the channel.
   - The target: 600 downloads a week or more in each of two weeks within six weeks of the post, and 50 stars.

## Terms used here

- **Lead, builder, reviewer.** The lead is the agent session that runs a round. A builder is a sub-agent the lead gives files to change. A reviewer is a fresh sub-agent that judges one comparison.
- **Candidate, reference, open comparison.** The candidate is this repository at a named commit. A reference is one of the three repositories it is compared with. An open comparison is one of the 18 from S1 to S4, as against a sealed one.
- **Packet, packet set, key, journal.** A packet is one comparison's folder (`A/`, `B/`, `TASK.md`). A packet set is every packet built in one go from one candidate commit, with the sides drawn again. The key says which side was the candidate, and the journal holds the reviewers' verdicts. Sets have short names such as `r5a`. The number in a name is not the round: "Rerun" has the mapping. From round 5 on, an arm is the packet sets built from one commit (in round 4, arm A and arm B are two branches).
- **Rung.** A level on the `be-ambitious` ladder, from the literal ask up to the outcome behind it.
- **Step and Law.** The README's seven-step loop and the seven Laws of `SKILL.md`. Step 6 is Law 7 and step 7 is Law 6.
- **Invariants.** The 20 content checks `npm run verify:all` runs, listed in `CLAUDE.md`. With the typecheck that follows them it is 21 checks.
- **Tests.** Written in `src/test/*.test.mts` and compiled by `npm run build` into the committed `test/*.test.mjs`. Edit the first, run the second.
- **Mirror, companions, router, classifier.** The mirror is the generated copy of the skills under `plugins/`. The companions are the vendored plugins under `third-party/`. The router is `skills/superpowers.md`, which sends a task to a skill here or in a companion; "companion routing" and "the `superpowers` router" mean the same thing. The classifier is `lib/destructive-bash.mjs`, the rule code behind the gateguard hook.
- Other product names (the refusal, the lessons system, the MCP server, the transcript linter, the 16 coding agents, the tier table and a skill's tier, the featured skill, the marketplace, the Law Coverage Matrix, `strict-companions`) are used as the [README](../../README.md), [docs/skills.md](../skills.md) and [CONTRIBUTING.md](../../CONTRIBUTING.md) use them.

## Decisions the code pins to this file

`src/bin/check-docs-substrings.mts` (two blocks) and `src/test/loop-stages.test.mts` cite this file as their reason. They hold the README's first screen to one sentence for what and who, the quick start with literal commands, the refusal, then the loop, and they read the README's eval number from the eval's results file. `src/test/gateguard-skill-contract.test.mts` compares the rule table in `skills/gateguard.md` with the classifier row by row.

## What "the level of" means here

Stars are a result of distribution and of the author's audience. Nothing in this repository can produce them. What the repository can change is what a developer finds when they arrive: whether the first screen says what it is, how fast install reaches a visible result, whether each skill is better than the reference's skill for the same job, and whether a team lead trusts the whole thing after ten minutes. Those are measured here, head to head, by reviewers who do not know which side is which.

| Rung | Outcome | Judge |
|---|---|---|
| 0 (asked) | The repo is at the level of the three references | None stated |
| 1 (executed) | A cold reviewer who compares it with each reference picks it, on the first screen, the install path, the skills and the whole repo | Blind A/B reviewers, below |
| 2 (executed in part) | A regression on these dimensions is caught | In the repo: the lint blocks and tests named above and `verify:all` on every pull request. Outside the repo: the comparison harness, which moves to its own private repository (decision 4) |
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
| S1 | The first screen | Looks for one minute at an image of the README's first 140 lines as rendered, and at its first 60 lines as text, then says what it is, who it is for and what to type next | 3 |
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

The scenario texts and dimensions are fixed in one file, SHA-256 `92301edbcede6a49aa8d8d36c061a41d6de66ea2f8d8af81be584d23efc170e0`. The dimensions a reviewer picks on:

| Scenario | Dimensions |
|---|---|
| S1 | what and who, why believe it, next action |
| S2 | steps, success signal, recovery |
| S3 | trigger, actionability, failure handling, signal |
| S4 | coherence, evidence, maintainability, honesty |
| Sealed | four of its own per scenario, in its definition file |

### How a comparison is judged

- Each comparison is a folder with `A/`, `B/` and the task. Which side is ours is drawn at random per comparison and kept in a key file outside the folder.
- Project and author names are replaced with PROJECT, AUTHOR and ORG in both. Star counts and badges are removed. This is partial blinding: a reviewer who knows these projects can still recognise them from their content. No result here is called fully blind.
- Reviewers are fresh agents with no project rules and no access to the lead's conversation, the key, or earlier verdicts. They are Claude Code's built-in `Explore` agents, and their prompt is in the harness's `critics-workflow.js`. The session's metadata shows every one of the 352 reviewers from 2026-11-30 to 2026-12-03 on the model `claude-opus-5-5`, which is not the model the lead ran on. They pick A, B, tie or insufficient per dimension and overall, cite the passage or count that decided it, and name the smallest change that would reverse the pick.
- A win needs both of two reviewers to pick the candidate overall. If they split, a third decides, two of three. A tie or an abstention is no vote for the candidate.
- Added 2026-12-03, after the results: the third vote was never taken when the rounds ran. Every run had two reviewers per comparison, and a 1-1 split was recorded as a split and counted as not won. A review of this file pointed that out, and the third reviewer was then run on the one split that decides a target, H3 against matt (result under round 4). The other splits (rounds 0 and 1, and one step of round 4) were in runs that a later run replaced, and stay unresolved.
- From round 5 on, the unit is the reviewer's vote, counted per arm over several packet sets and compared with a control built from `main` on the same day. A split is not a win, and no third vote is taken.
- The reviewers are models. Per `be-ambitious`, their agreement is weak evidence and their disagreement is strong. The runnable gates below are the hard ones.

### Target

- 15 of the 18 open comparisons won, with all nine of S1, S2 and S4 among them.
- 2 of 3 sealed comparisons won, on the integrated final candidate, by reviewers who have not seen it before.

### Hard gates

| Gate | Check | Expect |
|---|---|---|
| G1 | `npm run verify:all` | exit 0 |
| G2 | `npm test` | exit 0 in CI on Linux. On the development host a full run can fail elapsed-time assertions under load ([docs/past-mistakes.md](../past-mistakes.md)): run the failing file alone with `node --test test/<file>.test.mjs`. A test that still fails, or fails on anything other than elapsed time, is a real failure |
| G3 | The first screen of `README.md` still leads with the two pillars and the loop | `node --test test/loop-stages.test.mjs` and `npm run verify:docs-substrings` pass |
| G4 | No claim of a result that was not measured, no invented quote, number or user | Every new number in a changed doc traces to a command in this file, a results file in the repository, or a tally scored from a reviewer journal |
| G5 | Nothing pushed, published or released without the owner's yes | The branch has no upstream and no pull request. Lifted by the owner on 2026-12-01 (round 4) |

### Limits of this run

- Three build rounds at most in this session. Lifted by the owner on 2026-12-01 (round 4).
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

Nine builders with disjoint file ownership, each given the reviewers' findings for its files: README first screen; `tdd-workflow`, `audit`, `simplicity-review`, `ship`, `gateguard`, core `SKILL.md`; the stale contributor and user docs; four skills that contradict "only hooks enforce". Three integration builders then carried the rewrites through cross-references, tests and tool strings, and moved every "Enforces Law N" description to "what it does, when to use it, Guidance for Law N". The lead fixed the CI smoke step that could not fail, put `verify:all` on every pull request, then ran the build, the tests and a fresh review.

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
- **Arm B, `feat/core-bundle`, stacked on arm A:** the retirements from the [2026-11-20 audit](../audits/2026-11-20-frontier-model-audit.md) that this branch did not overturn, one commit per skill, so each stays a separate decision and can become its own pull request ([docs/deferred.md](../deferred.md): one operator decision and one PR per skill). `tdd-workflow` and `simplicity-review` were marked for retirement by that audit, were rewritten in round 1 and won their blind comparisons, so they stay. The `superpowers` router stays too: removing it removes two of the 20 invariants, which `CLAUDE.md` and `AGENTS.md` name, and those files are not edited without the owner's yes.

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
- **Arm B, `#378` to `#385`, one pull request per retirement:** `token-budget-advisor`, `strategic-compact`, `state-reconciliation`, `recovery-classification`, `worktree-safety`, `workspace-surface-audit`, `ralph`, and the commands `/swarm` and `/learn-eval`. `main` went from 29 skills to 22 and from 30 commands to 26. That is seven skills and two more commands, in eight pull requests. The audit marked ten skills to retire: these seven went, and `tdd-workflow`, `simplicity-review` and `superpowers` stay for the reasons in the target above. The four commands that went are `/ralph` and `/workspace-surface-audit` with their skills, and `/swarm` and `/learn-eval` in #385. Each retirement kept the part that still earned its place inside a surviving skill, and its pull request says which part and where.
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

Added 2026-12-03: the split against matt was never put to the third reviewer the judging rule promises. That vote was taken two days after the run, by a fresh reviewer on the stored packet with the same prompt, and it picked the candidate on all four dimensions and overall. By the rule as written that makes H3 against matt a win, 2 of 3 votes, and H3 2 of 3, which is its target. The recorded result stays the one as run, 1 of 3 and a missed target, for two reasons: the vote was taken after the result was known to matter, and only on the one split where it could change a target. The third reviewer names the same weaknesses the other two did: the planning files are opt-in, nothing says to commit them, and the handoff note stays on the first laptop. So what H3 found, below, stands, and S4 is unchanged.

What moved inside S4: against matt and addy, all four reviewers now give the candidate two of the four dimensions, evidence and honesty. All eight of those verdicts cite the evals, and the four on evidence cite the hook as well. Coherence and maintainability go to the reference four times of four. The reason is the same one as in round 3, stated more narrowly: the proven part (the hook and the five skills with an eval) sits inside 1,379 tracked files with four vendored plugins, the lessons system, the MCP server and the companion router, and a contributor has to run a build, a mirror and count checks to change one skill. Three of the four name the same reversal: a small default install of the hook and a handful of skills, with the rest optional. The fourth asks for one idea across the README, without the featured skill and the companion routing, and for the Laws renumbered to match the steps. The retirements were one of the changes the round-3 reviewers asked for, and the pick did not move after them.

What H3 found, which the 18 open comparisons did not: the records that would carry a half-finished change to another person stay on the first person's machine. `planning-with-files` is opt-in and nothing says to commit its files, `/handoff` writes its note to a temporary path outside the repository, and lessons live in the home folder. The candidate was ahead in all three comparisons on reporting what was checked and what was not, and ahead of matt on what to do when the plan breaks. It still lost to addy and split with matt on whether the plan travels with the branch. Every losing reviewer names the same reversal: write the plan and its progress into the repository by default for a change of this size, commit them with each step, and write the handoff note into the repository.

Eval fixture files (`evals/*/fixtures/`) were left out of the candidate's packet in this run, the same rule the packet builder already applied to the addy reference.

### Round 5: the two experiments, measured with a control (2026-12-03)

Round 4 left two changes as the owner's call: a smaller default install, and Laws renumbered to match the steps. The owner asked for both to be built on a branch and measured before deciding. Neither is merged.

What was built:

- **`experiment-ci-extras`** (draft pull request #389, `d346ba1`). `proceed-with-the-recommendation`, `wild-risa-balance`, `superpowers` and `model-forward` move to an optional second plugin, `ci-extras`, with four commands and the companion-preference hook registration. The default plugin goes from 22 skills to 18 and from 26 commands to 22. Eight commits, each checked by a separate agent that reran the gates, then `main` merged in so the branch carries the evals. Its plan and the list of what it leaves for the owner are in `docs/plans/2026-12-01-ci-extras-plugin.md` on that branch.
- **`experiment-ci-extras-laws`**, stacked on it. Law 6 is Learn From Every Session and Law 7 is Iterate Means One Thing, so step n is Law n (`13c8f1d`). The transcript linter's finding for more than 8 files edited reports Law 7 where it reported Law 6, which changes that tool's output. A third commit (`aaafdd2`) corrects two things reviewers of the first branch counted against it: `CLAUDE.md` still said 5 plugins and linked two moved skills, and the README said the default install is "the two pillars and nothing beside them" beside a marketplace that lists four vendored plugins it never named.

How it was measured: every arm on the same day, two fresh reviewers per comparison, each packet set built separately so the A and B sides are drawn again. The control is `main` at `402f5a5`. The first branch also got one run of all 18 open comparisons. No sealed scenario was run: all three were spent.

74 reviewers in all: 36 on set `r5a` (all 18 comparisons on the first branch), 6 on `r5b` (S4 against all three), and 4 on each of the eight other sets (S4 against matt and addy). The sets by arm: control `r5ctl1` and `r5ctl2`; smaller default plugin `r5a` to `r5d`; Laws renumbered `r6a` and `r6b`; doc corrections `r7a` and `r7b`.

All 18 on `experiment-ci-extras`: S1 3 of 3, S2 3 of 3, S3 9 of 9, S4 one win (gstack), one split (matt), one loss (addy). Against round 4's final run nothing is lost. Against the same-day control, S4 against matt went from both comparisons won to 5 of 8 votes over four sets, which this file reads as noise (see "How far to trust these numbers").

S4, reviewers who picked the candidate:

| Arm | Packet sets | vs matt | vs addy |
|---|---|---|---|
| Control: `main` | 2 | 4 of 4 | 0 of 4 |
| Smaller default plugin | 4 | 5 of 8 | 0 of 8 |
| and the Laws renumbered | 2 | 2 of 4 | 0 of 4 |
| and the two doc corrections | 2 | 3 of 4 | 0 of 4 |

Against gstack the first branch held 4 of 4.

**Neither experiment moved S4.**

- **Against addy, nothing changes.** 20 of 20 reviewers pick addy, on every arm. All 20 give the candidate evidence and honesty and give addy coherence and maintainability, the same split as round 4.
- **Against matt, `main` wins some of the time on its own.** The control took both comparisons today, where round 4's final run on the same content lost both. Across the three experiment arms the candidate got 10 of 16 votes. The reviewers who pick the candidate cite the evals and the tested hook, and the ones who pick matt cite the size of the repository. The comparison is close on every arm, and no arm is better than the control.
- **Renumbering removed a complaint and not a loss.** On the first branch, 16 of 16 verdicts against matt and addy listed the out-of-order Laws among the candidate's problems, and four asked for the renumbering in their reversal. After it, 0 of 16 named the order. The picks did not change.

What the 20 reviewers who picked addy say would reverse it, counted from their "smallest change" answers (a verdict can name more than one):

| Reversal | Verdicts naming it |
|---|---|
| Adding or editing a skill touches one or two files, with every table and stated count generated | 15 |
| The vendored `third-party/` plugins leave the repository or the marketplace | 11 |
| Dated plan docs, logs and marketing files leave the tracked tree | 10 |
| The generated plugin mirror is no longer committed, or a skill edit needs no build | 6 |
| A smaller default install | 3 |
| Renumbered Laws | 1 |

Two more things reviewers found on `main`, outside the experiments:

- `docs/deferred.md` still said, in six entries, that the retirements sat on an unmerged branch awaiting a decision. They merged in #378 to #385. One reviewer read it as unfinished work and gave it as the deciding evidence. Corrected in #390.
- `docs/ai-improvement/` is a baseline an agent wrote on a schedule: 8 files, last updated 2026-06-22. Its README names a local path and a person, and gives the package version as 3.14.0. Reviewers in seven of the ten packet sets name the folder, most as something to move out, and two quote it as agent churn. Removing it deletes files, so it is left to the owner.

### Round 6: target, written 2026-12-03 before any candidate packet was built

**What is built.** A change meant to make adding a skill two hand-written files (`skills/<name>.md` and `evals/cases/<name>.json`) and one command (`npm run fix:counts`), with the skill tables, the command list, the Law Coverage Matrix and the stated counts written from those files and checked by `verify:all`. Whether it does is the first gate below. The generated files are still committed. The work is on branch `feat/generated-skill-tables`, not merged, and the candidate is `main` plus that change only. The design, the new frontmatter keys, the case file's minimum and what stays by hand outside the add-a-skill path are in that branch's own plan, `docs/plans/2026-12-03-generated-skill-tables.md`. That plan gets its own review, and the review is a gate below.

**Why it is built.** For what it costs a contributor, which a command can check. It is not built on the expectation that S4 moves. Reviewers named three reversals that have since been built (the retirements, the smaller default install, the renumbering), and none moved a pick. That record predicts no change against addy.

**The order things happened in.** The method here is a target fixed before the change, and this round did not fully keep to it, so the order is stated:

1. The build started on 2026-12-03, before this target was written.
2. An independent agent wrote a fourth sealed scenario, H4. SHA-256 of its definition: `5bf3f8f595479339940ecd0f59a3c036a1e00eb757b70b813fc81bb31a3567d8`. The lead has not read it.
3. A first control was built from `origin/main` at `5f64c68` in two packet sets, `r8ctl1` and `r8ctl2`, and run: S4 against matt and addy, and H4 against all three, 20 reviewers.
4. The lead scored that control's S4 verdicts: 2 of 4 votes against matt, 0 of 4 against addy, and 0 of 8 on maintainability. Its H4 verdicts are saved and unopened.
5. A review of this file found that the round had no target, and that the candidate's packet shows the name `addy` about 30 times in the one comparison that has never been won. This target was written, the scrub was corrected, and the first control became an old-scrub run that is reported and decides nothing.

In force for round 6: the judging rule from round 5 on (votes per arm, a same-day control, a split is not a win), gates G1 to G4, and the gates below. G5 and the three-round limit were lifted in round 4.

What gates the merge:

| Gate | How it is checked |
|---|---|
| The contributor path | An agent that did not build it works in a clean copy of the branch after `npm ci`. It writes a skill of its own in tier 2 with the five keys the branch's `CONTRIBUTING.md` requires (`backed-by` is optional), and that skill's case file, then runs `npm run fix:counts`. `npm run verify:all`, `npm run eval:routing` and `npm test` (read by G2's rule) must pass. Editing its own two files again is allowed. Any other hand edit or command fails the gate |
| The skills are unchanged where reviewers read them | `git diff origin/main -- SKILL.md skills/`, leaving out `skills/README.md`, shows no removed line, and every added line is a frontmatter key. No `description:` line changes. If the diff shows more, S3 is run on both candidate sets and both control sets, and a comparison is lost if the candidate's votes of 4 are fewer than the control's of 4 |
| No new step for a contributor | The `verify:all` chain keeps its 20 entries and `npm run verify:invariant-count` passes. The branch does add one checker program, `check-generated-docs`, chained under the existing `verify:skill-count-prose` entry. So the count reviewers cited stays 20 and a contributor runs the same commands, and there is more checking behind them |
| The branch's own plan is reviewed | The same four-reviewer review this file had, on `docs/plans/2026-12-03-generated-skill-tables.md`, with the question of deleting tables in favour of the catalogue the build already renders put to it. That plan is brought up to the candidate's commit first |
| G1 to G4 | `npm run verify:all` exit 0, CI green on the pull request, the first-screen tests pass, and every number the change adds to a doc is written by a command |

The candidate's commit and its merge-base with `origin/main` are written here before any packet is built, from a clean tree.

**Pinned on 2026-12-03, before any candidate packet was built.** The candidate is `86a3bff`, the head of pull request #396, with a clean tree. Its merge-base with `origin/main` is `928978f`. Where the gates stood at the pin:

| Gate | At the pin |
|---|---|
| The contributor path | Met on `3379d5f`, by an agent that did not build the branch: a fresh clone, `npm ci`, a tier-2 skill of its own (`workflow-hardening`) and its case file, `npm run fix:counts`, then all three checks passing on the first run (`npm test`: 5,372 tests, 0 failures), with no other hand edit and no other writing command. Two readings of the gate's words were made: the agent ran the two read-only eval commands the steps name, and its skill cited a `bin/` file, not a script. The two commits since `3379d5f` change no code |
| The skills are unchanged where reviewers read them | Met: 0 removed lines, 0 changed `description:` lines, every added line a new frontmatter key or its text. S3 is not run |
| No new step for a contributor | Met: 20 entries in the chain, `verify:invariant-count` passes |
| The branch's own plan is reviewed | Two rounds run, log on the branch. Open: one question for the owner, whether to merge as built, to move the row text out of the shipped skill files first, or to replace the branch with a small lint. The pull request is a draft until it is answered |
| G1 to G4 | `npm run verify:all` exit 0 on `444226c` and again on the tree of `86a3bff`. CI passed 11 of 11 checks on `444226c` |

The measurement below runs on this candidate whatever the owner answers, because the control arm alone is the first run of S4 against addy with the corrected scrub, and that is what decision 1 turns on.

What is measured and gates nothing:

| Measure | Sets and unit | Written down before the run |
|---|---|---|
| S4 against addy | Two candidate sets (`r8a`, `r8b`) and two control sets (`r8c1`, `r8c2`), all built with the corrected scrub and run on one day, two reviewers a set. Each arm has 4 overall votes and 4 votes on each dimension | Expected: no change, 0 of 4 for the candidate overall. This is the run decision 1 turns on. The old-scrub control had 0 of 4 overall and 0 of 4 on maintainability |
| Tracked files | `git ls-files \| wc -l` on the branch against `origin/main` | The branch adds files (13 at its tenth commit: the generator, its two libraries, their tests and its plan). Accepted, because they replace hand edits. It does not answer the size complaint |

Not run in round 6: S1, S2 and S4 against matt and gstack, which the change does not reach or which decision 1 closes, and H4. H4 stays sealed for the first candidate that changes what the agent does, which this one does not. The old-scrub control's twelve H4 verdicts stay unopened and are not used: a later H4 run builds its own same-day control.

The corrected scrub replaces `addy` in any case with AUTHOR, on both sides, in file contents and in the listing. The branch's own plan is left out of the candidate's packet and its listing, as round 5's was, because it describes this comparison. The control is `origin/main` in a clean detached checkout, with its commit recorded in each set's key. If the candidate cannot run on the day its control does, the control is built and run again that day and replaces the earlier one.

### Round 6: result (2026-12-03)

Eight fresh reviewers, two a set, all on one day: the candidate `86a3bff` in sets `r8a` and `r8b`, and `origin/main` at `27e5aeb` in sets `r8c1` and `r8c2`. All four sets were built with the corrected scrub. The name `addy` appears 0 times in this repository's side of every packet, where it appeared about 30 times before, and the branch's own plan is in neither the candidate's packet nor its listing. The reviewers were `Explore` agents on `claude-opus-5-5`, as in every earlier round.

S4 against addy, votes for this repository:

| Arm | Overall | Coherence | Evidence | Maintainability | Honesty |
|---|---|---|---|---|---|
| Candidate, generated skill tables | 0 of 4 | 0 of 4 | 4 of 4 | 0 of 4 | 4 of 4 |
| Control, `main` | 0 of 4 | 0 of 4 | 4 of 4 | 0 of 4 | 4 of 4 |

**The corrected scrub changed nothing.** The split is the one from rounds 4 and 5: evidence and honesty to this repository, coherence and maintainability to addy, on both arms. With round 5 and the first control that is 0 of 32 overall votes.

**The change did not move maintainability, and its own weight is now what reviewers name.**

- On the control, 2 of 4 reviewers named the hand work the change removes: "four hand-maintained tables, and three sentences no lint reads".
- On the candidate, 0 of 4 named hand tables. All four named the size of the contributor guide (526 lines, or 68 KB), and three named the generator as part of the load: "Adding a skill ... needs fix:counts, which regenerates tables, counts, a plugin mirror copy, a demo recording and an SVG", and "a fix:counts generator that rewrites tables, pictures and recordings".
- The guide did grow: `CONTRIBUTING.md` is 383 lines and 31.9 KB on `main`, and 526 lines and 68.5 KB on the candidate. Its add-a-skill section went from 132 lines to 263.

So the complaint moved from hand tables to the machinery that replaced them. One reviewer of the candidate asked for "a short contributor path for 'add a skill' that does not need the TypeScript build or fix:counts", and another for the guide to be split so that a contributor meets only the short path first.

**What the eight say would reverse the pick.** Seven name removing the `superpowers` router, alone or with other skills off the two pillars. Five name removing the vendored `third-party/` plugins. Two name renumbering the Laws. Round 5 built and measured the first and the third of these, and neither moved a pick.

**What this closes, by decision 1.** The candidate got 0 of its 4 overall votes, so S4 against addy is recorded as a difference in kind and closed: a small prose repository against a tested product with a build. S4 against matt is recorded as even. The reviewer target is closed at 16 of 18 open comparisons, and no further round is built for it. From here the work is judged by adoption, against the baseline and target in decision 7.

**What it means for the change itself.** The measurement gates nothing, and the change was not built for S4. It is still evidence about the change: the people it was meant to help would read a guide twice as long. That goes to the owner with the decision on pull request #396, where the options are to merge as built, to move the row text out of the shipped skill files first, or to replace the branch with a small lint that fails on a missing row.

**Decided on 2026-12-03: the small lint.** The owner told the lead to settle the remaining work, and the lead's recommendation after this round was the third option. Pull request #396 is closed unmerged, and its branch `feat/generated-skill-tables` keeps the generator, its plan and its two-round review log. What merged in its place is `bin/check-skill-rows.mjs`, the second command of `verify:skill-count-prose`: it fails when a skill has no row in one of the four hand-written tables or a table keeps a row for a skill that is gone, and it checks seven count sentences that no lint read, which `npm run fix:counts` now sets. On its first run it found one that had drifted: `docs/claude-code.md` said 28 commands where 26 ship. Adding a skill is still two source files and four hand-written rows. The contributor guide grew by three lines, where the generator had doubled it.

One more limit of the blinding, found in this round: with every name scrubbed, a reviewer of the candidate still wrote that one of the vendored plugins "appears to be A itself". A repository that vendors the other side cannot be fully hidden from a reviewer who reads both.

### Sealed scenario H4: result (2026-12-03)

H4 was held for the first change to what the agent does. That change is pull request #395: a plan made with `/planning-with-files` lives in `.plans/<branch>/` and travels with its branch, the remedy for what H3 found. H4 is now spent.

**The scenario, opened after the run.** Month two: a team of five agrees a six-step house procedure for database changes and has one afternoon to turn it into a skill of its own, one that each teammate's agent loads without being told its name, that does not let steps 2 and 3 be skipped, and that reaches five laptops and survives an update. It has nothing to do with handing over a branch, so the change was not expected to move it, and did not.

**The run.** 24 fresh reviewers, two a comparison a set, all on one day: the candidate `29d05ad` in sets `r9a` and `r9b`, and `origin/main` at `8ad90c1` in sets `r9c1` and `r9c2`. They were `Explore` agents on `claude-opus-5-5`, checked in all 24 records. The scrub was the corrected one. The first build of the candidate's sets was thrown away before any reviewer ran: the candidate's changelog entry named "sealed scenario H3 of the gauntlet", which no control packet said. The entry was reworded to say what changed for a user, and the launch-copy plan, which states the reviewer score, was taken out of both arms.

Votes for this repository, overall and by dimension:

| Against | Arm | Overall | Format stated and kept | Picked up | Hard to skip, tried out | Shared and kept |
|---|---|---|---|---|---|---|
| matt | Candidate | 4 of 4 | 4 of 4 | 4 of 4 | 4 of 4 | 0 of 4 (2 ties) |
| matt | Control | 4 of 4 | 4 of 4 | 4 of 4 | 4 of 4 | 1 of 4 (2 ties) |
| addy | Candidate | 0 of 4 | 0 of 4 | 0 of 4 | 0 of 4 | 0 of 4 |
| addy | Control | 0 of 4 | 0 of 4 | 0 of 4 | 0 of 4 | 0 of 4 |
| gstack | Candidate | 0 of 4 | 4 of 4 | 0 of 4 | 0 of 4 | 0 of 4 |
| gstack | Control | 0 of 4 | 4 of 4 | 0 of 4 | 0 of 4 | 0 of 4 |

**Against the standard.** The plan for #395 set two of the three comparisons with at least 3 of 4 votes. The result is one of three on both arms, so the standard is missed and the change made no difference to it. The twelve verdicts of the first, old-scrub control (`r8ctl1`, `r8ctl2`), opened now that the scenario is spent, give the same picks on every comparison: 36 verdicts over three arms, with no disagreement on an overall pick.

**What merges anyway, and why.** The reviewer target closed with round 6, and #395 is judged on its own gates: it is not worse than the control here, its tests and both reviews of its diff are in its own plan, and it fixes a defect H3 found.

**What H4 found.** All eight losing verdicts on the candidate ask for the same thing: a short section for a team's own skill, kept outside this plugin. They name its parts: where the file goes so that all teammates get it and an update never touches it (the team repository's `.claude/skills/<name>/SKILL.md`), which skill is followed when the team's and a bundled one both apply, the frontmatter rules and the "excuses and answers" pattern written for an author who is not contributing here, and a way to check before Thursday that the skill loads (`bin/eval-routing.mjs` against the team's own file and prompts). Today the contributor guide tells such a team to "keep it as an external plugin" and stops. The two references that won say how. This is not built here. It is the next concrete gap, and it is one a user meets, not only a reviewer.

**Sealed scenarios, final.** H 1 of 3, H2 3 of 3, H3 1 of 3 as run, H4 1 of 3. Each one found a gap the 18 open comparisons had not.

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
| G4 no unmeasured claim | Met for the README: its one new number is read from the eval's results file by a test. The numbers in this file are of two kinds. Reviewer tallies are scored from the journals with the harness's `score.mjs <journal> <key>`, and the reversal counts by a tally script over the same journals. File counts are `git ls-files \| wc -l`, less this file, which the packets leave out. The journals are outside the repository, so a reader of the repository alone cannot check a tally |
| G5 nothing pushed | Met: local commits only on `feat/gauntlet-reference-bar` |

Round 4, on `main` at `958c9b9`:

| Target | Result |
|---|---|
| S4, 3 of 3 | Not met: 1 of 3, the same two losses |
| No comparison won on `d73e199` is lost | Met: the 16 open wins held |
| H3, sealed, 2 of 3 | Not met: 1 of 3 as run (one win, one split, one loss). The third vote the rule promises was taken late, on 2026-12-03, and went to the candidate: see the note under round 4's result |
| G1 `npm run verify:all` | Met: exit 0 on every pull request, locally and in CI |
| G2 the full suite | Met in CI on Linux: each of the 20 pull requests merged on a green run. On this host the same time-budget tests still fail under load |
| G5 nothing pushed | Lifted by the owner: 20 pull requests merged |

Round 5 had no numeric target. It was a measurement of two changes, and its result is that neither is a reason to merge:

| Question | Result |
|---|---|
| Does a smaller default plugin change S4? | No: addy 0 of 8 against 0 of 4 on the control, matt 5 of 8 against 4 of 4 |
| Does renumbering the Laws change S4? | No: addy 0 of 4, matt 2 of 4. The complaint about the order stops |
| Is anything won on `main` lost on the experiment branch? | No: 16 of 18, with S4 against matt a split |
| G1 and G2 on the experiment branches | `verify:all` exit 0 on each. 5,282 tests: the only failure in any run on this host was one elapsed-time test under load, which passes alone. CI on Linux passed all 11 checks on #389. The second branch is not pushed |

Round 6, on the candidate `86a3bff` with a control on `main` at `27e5aeb`:

| Gate or measure | Result |
|---|---|
| The contributor path | Met on `3379d5f`: a fresh clone, `npm ci`, two hand-written files, `npm run fix:counts`, all three checks passing on the first run |
| The skills are unchanged where reviewers read them | Met: only new frontmatter keys added |
| No new step for a contributor | Met: 20 entries in the chain |
| The branch's own plan is reviewed | Two rounds run. Open: the owner's decision on which way the branch goes |
| G1 to G4 | Met: `verify:all` exit 0, CI green on the pull request |
| S4 against addy, measured | 0 of 4 overall on both arms, 0 of 4 on maintainability on both arms. No change |
| Tracked files, measured | 1,390 on the candidate against 1,375 on `main`: 13 for the generator, its libraries, tests and plan, and 2 for the plan's log and review log |

## What still loses, and whose call it is

S4 against addy is the comparison that has never been won: 0 of 20 reviewers in round 5, on every arm. S4 against matt is now close, and `main` wins it some of the time. The reason in both is the one from rounds 3 and 4: the proven part sits inside a large repository that is costly to contribute to. Round 5 tested two of the reversals reviewers named in round 4 (a smaller default install and renumbered Laws) and found that neither decides it.

- **What the default install holds.** Built and measured in round 5 as the optional `ci-extras` plugin (#389). It did not move a verdict, and it costs existing users four skills and, for anyone who set `strict-companions`, a deny that goes away without notice. The measurement does not support merging it, and the draft is closed (decision 3).
- **Renumbering the Laws.** Built and measured in round 5 on `experiment-ci-extras-laws`. Reviewers stop naming the order, and no pick changes. It changes the transcript linter's output and the meaning of "Law 6" and "Law 7" in notes users have already saved. It is not merged, and is rebuilt on `main` only if the owner asks for it (decision 3).
- **The contributor path.** The reversal named most often, in 15 of the 20 verdicts for addy: adding a skill should touch the skill file and its case file (`evals/cases/<name>.json`, the prompts the routing eval ranks), with the tables and the stated counts generated. On `main`, step 4 of the add-a-skill path in `CONTRIBUTING.md` is rows in four hand-kept tables (two in `docs/skills.md`, the tier table in `skills/README.md`, the Law Coverage Matrix) and three count sentences no lint reads. Generating them removes hand work and deletes nothing a user has. It is round 6, above.
- **What the repository holds beside the product.** Named in 11 and 10 of the 20: the vendored `third-party/` trees (379 files) with their four marketplace entries, and the dated plan docs, logs and marketing files. This file is one of those plan docs. Both mean deleting or moving tracked files. Three checkers read `third-party/` (`check-third-party-shape`, `check-routing-targets`, `check-superpowers-companion-table`) and `refresh-third-party` maintains it, so both were the owner's call (decision 2).
- **The committed plugin mirror.** Named in 6 of the 20. The marketplace serves `plugins/` from the repository, so the mirror cannot simply stop being committed. It would need the plugin to read `skills/` directly, which changes the layout every install depends on.

H3, lost to addy and close against matt, comes down to one reason: the plan and its progress do not travel with the branch. What would answer it, and what that costs, is decision 5.

## Decisions and assumptions from the 2026-12-03 review

| Decision | By |
|---|---|
| The third vote the judging rule promised was run for H3 against matt, the one split that decides a target. The as-run result stays the recorded one, with the late vote in a note | agent |
| The ledger's rounds stay as they were written. A reviewer asked for them to be collapsed into one table. They are the record the method appends to, and rewriting them after the results would weaken it | agent |
| The scrub that leaves the lowercase `addy` is corrected before round 6's candidate runs, and the control is run again with it. The first control stays in the record as an old-scrub run | agent |
| Round 6's S4 expectations were written after the first control's S4 verdicts were scored. The file says so in the round's order of events, and they gate nothing | agent |
| The harness is named by where it sits beside the checkout, not by an absolute path | agent |
| Round 6 gates on a diff of the skill files, not on reviewers reading them again. S3 is run only if the diff shows more than added frontmatter keys | agent |
| H4 is not run on round 6's candidate. It stays sealed for a candidate that changes what the agent does, and the twelve verdicts from the first control stay unopened | agent |
| The branch's own plan is left out of the candidate's packet, and its review is a gate on the merge | agent |
| All seven questions the review escalated are answered as the lead recommended ("accept all"): the list under "Decisions the owner took on 2026-12-03" | human |
| Removing the non-product files is put to the owner on its merits, with no reviewer run: reviewers see those trees only as a file listing, and what they say would reverse a pick has not predicted picks | agent |

## How far to trust these numbers

- The reviewers are models, and the blinding is partial. Names were scrubbed, the projects can still be recognised by their content, and one reference command kept a fragment of its author's name after scrubbing.
- The skills were rewritten from reviewers' findings and judged again by reviewers of the same kind. 9 of 9 on skills is the weakest number in this file. The sealed results are the stronger ones, because nothing was built against them.
- A reviewer preferring a document is not a user getting a better result. The behavioural measurements here are the five with/without evals. They grade a plan, a stated next step or a written review, never the work, and two of the five show no difference.
- S4 was measured five times in round 4 and gave the same two losses four times and one split once. Read a single split as noise.
- S4 against matt moves between runs of the same content: `main` lost it 0 of 2 in round 4's final run and won it 4 of 4 as round 5's control a day later. Round 5 compares arms run on the same day for that reason, and reads 5 of 8 against 4 of 4 as no difference. S4 against addy does not move: 0 of 2 in round 4 and 0 of 20 in round 5.
- The round-5 packets left out the experiment's own plan doc, because it says the branch was built to be measured by these reviewers. `docs/deferred.md` on that branch still calls it an experiment, and stayed in.
- The references were not installed or run. Install comparisons are a walk through the documentation on both sides.
- A reviewer in S4 or a sealed scenario does not see the whole candidate. A packet holds the file listing with the tracked-file total, and the Markdown, workflow and manifest files. For the candidate it leaves out the contents of `third-party/`, `plugins/`, `src/`, `test/`, `lib/`, `bin/`, `fixtures/` and `reports/`. So the findings about size, the vendored plugins and the committed mirror are judgments of a listing and a count. This file is left out of the listing as well.
- Through round 5 and round 6's first control, the scrub replaced `Addy` only with a capital. The lowercase name survived wherever the candidate names its vendored copy: about 30 times in one packet, in the listing, the marketplace manifest, `CLAUDE.md`, `AGENTS.md` and several docs. So in S4 against addy a reviewer could tell which side vendors the other. The scrub is corrected from round 6's candidate on. The other references' names did not survive. The candidate vendors two of the three references, and a packet still shows that it vendors something.

## Rerun

The packet builder, scenario files, keys, reviewer journals and scoring script are kept outside the repository, in the folder `ci-gauntlet-20261130` beside the owner's checkout of this repository. Its README has the full sequence and is kept in step with this file. In short:

1. `node build-packets.mjs <candidate checkout> <out dir> [--holdout4]` builds a packet set. The out dir's name is the set's name, and the key is written to `keys/<set>.json`.
2. The reviewers are started from a Claude Code session, with its Workflow tool on `critics-workflow.js` and the arguments `root` (the set's folder), `ids` and `votes: 2`. The ids are the same in every set: S1 `cmp-01` to `cmp-03`, S2 `cmp-04` to `cmp-06`, S4 `cmp-07` (matt), `cmp-08` (addy) and `cmp-09` (gstack), S3 `cmp-10` to `cmp-18`, and a sealed scenario `cmp-19` to `cmp-21`.
3. The run's `journal.jsonl` is copied from the session's workflow folder to `journals/critics-<set>.jsonl`.
4. `node score.mjs journals/critics-<set>.jsonl keys/<set>.json` prints the result, and `SHA256SUMS` is written again.

The results in this file cannot be reproduced from the repository alone (decision 4).

H, H2, H3 and H4 are spent. H4 was run on 2026-12-03 on pull request #395, the first change to what the agent does, and the verdicts of its earlier old-scrub control were opened only after that. A further sealed scenario would have to be written new. Each sealed scenario is written by an independent agent, its hash goes in this file before it is run on a candidate, and the lead does not read it until the verdicts are in.

Key and journal names by round: round 0 `round-0`; round 1 `round-1`; round 2 `final`; round 3 `final-3`; round 4's steps `r4a`, `r4a2`, `r4a3` and `r4b0`, and its final run `r4g`, with the third vote for H3 against matt in `r4g-vote3`; round 5 as listed in that round; round 6's old-scrub control `r8ctl1` and `r8ctl2`, then `r8a`, `r8b`, `r8c1` and `r8c2`. The harness holds a `SHA256SUMS` file over every key, journal, script and scenario file. At the end of the 2026-12-03 review, before round 6's candidate ran, that file's own SHA-256 was `9c75baeb1bca834b7d260d97a6b21628a95e31457de09ffdfc39d3dd4b546882`.
