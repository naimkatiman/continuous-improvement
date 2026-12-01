# Gauntlet: continuous-improvement against three reference skill repos

- Date: 2026-11-30
- Status: test fixed and baseline run. Rounds are appended below as they land.
- Owner's ask: "improve the level of continuous improvement like the level of mattpocock, addyosmani, garry tan yc famous repo", run with `be-ambitious`, `gauntlet-loop` and `decide`.
- Positioning stays as decided in [2026-11-25-two-pillars.md](2026-11-25-two-pillars.md): two pillars and the loop lead every surface.

## What "the level of" means here

Stars are a result of distribution and of the author's audience. Nothing in this repository can produce them. What the repository can change is what a developer finds when they arrive: whether the first screen says what it is, how fast install reaches a visible result, whether each skill is better than the reference's skill for the same job, and whether a team lead trusts the whole thing after ten minutes. Those are measured here, head to head, by reviewers who do not know which side is which.

| Rung | Outcome | Judge |
|---|---|---|
| 0 (asked) | The repo is at the level of the three references | None stated |
| 1 (executed) | A cold reviewer who compares it with each reference picks it, on the first screen, the install path, the skills and the whole repo | Blind A/B reviewers, below |
| 2 (executed in part) | The comparison is a script that anyone can rerun before a release | `scripts/` is not touched yet: the packet builder lives outside the repo until the owner decides it belongs in it |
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

Nine builders with disjoint file ownership, each given the reviewers' findings for its files: README first screen; `tdd-workflow`, `audit`, `simplicity-review`, `ship`, `gateguard`, core `SKILL.md`; the stale contributor and user docs; four skills that contradict "only hooks enforce". The lead: the "Enforces Law N" description sweep on the remaining skills, the CI smoke step that could not fail, `verify:all` on every pull request, then build, tests and a fresh review.
