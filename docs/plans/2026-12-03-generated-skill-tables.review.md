# Review log: 2026-12-03-generated-skill-tables

Rounds: 2 · Result: Needs decision

Four isolated reviewers read the plan with no context from the lead: zoom-out, critic, fresh-reader, implementer. All four returned `fail`. The lead checked each finding against the branch before acting. Sev: B blocker, M major, N nit. This review is one of the merge gates of round 6 in [2026-11-30-gauntlet-reference-bar.md](2026-11-30-gauntlet-reference-bar.md).

## Round 1

| # | Reviewer | Sev | Finding | Action | Evidence / change |
|---|----------|-----|---------|--------|-------------------|
| 1 | zoom-out, implementer, critic | B / M | The plan never weighs deleting tables against generating them, names no alternative, and the gate asks for exactly that question. Per skill the same row is kept in about seven places | FIX and ESCALATE | New section "Design decision and the alternatives": the three designs judged before the build and why two lost, six alternatives not weighed then with what each would remove and what a reader would lose, and the cost of the keys measured (8,514 characters over 22 files, 387 a file, 2.8% of their text). Whether to merge as built or simplify first is the owner's: escalation 1 |
| 2 | fresh-reader, implementer, critic | M | The plan is not at the branch head: the commits table stops at an unnamed "this commit", lists one merge of two, and no gate result covers the merged tree | FIX | Rows added for `49adfb9`, `efa6cfd` and `3379d5f`. The gates were run on `3379d5f` and are in the new "Merge gates" table |
| 3 | fresh-reader, implementer, critic | M | The plan's five gates are local commands, not the five merge gates the gauntlet plan sets, with no verdict on any. The "skills unchanged" check recorded is weaker than the gate | FIX | "Merge gates" has one row per gate with the check, the commit and the result. The skill-file gate was run as worded: 0 removed lines, 0 changed `description:` lines, every added line a new key or its text |
| 4 | implementer, critic | M | The contributor-path gate asks for a clean copy after `npm ci` by an agent that did not build the branch. Every recorded run copied `node_modules` in, and the last independent one predates the last fixes | FIX | The gate is run as worded on `3379d5f`. Result below, under "The contributor-path gate" |
| 5 | fresh-reader, critic, implementer | M / N | "The path" says no row is edited by hand and the checks pass, while the plan's own later sections name an exception | FIX | The path is a numbered list, and names both exceptions: the "Cited by" cell for a script-backed skill and the Law 6 sentence. The gate's skill names a hook or a bin file, not a script |
| 6 | implementer, fresh-reader | M | `npm test` never reached `fail 0` on the last gated commit and no rule says whether that passes. `test/mcp-server.test.mjs` is not in the contributor text's exception | FIX | The G2 row cites the gauntlet plan's rule and the pull request's CI. CONTRIBUTING.md names all three files where a time-budget test has failed under load |
| 7 | critic | M | Two pull requests that each add a skill rewrite the same count strings. Git joins identical edits, so `main` could state 23 with 24 skills | FIX | New section "Two skill changes at once" in CONTRIBUTING.md. Checked: this repository's branch protection holds a pull request until it is up to date with `main`, so the second one is rebuilt on the first before it merges. Two branches were merged in turn in the gate's clone (below), and the section says what that run found |
| 8 | critic, zoom-out | M | `backed-by` is the author's own sentence, checked only for paths that exist, beside a catalogue badge built from the shipped files. They disagree on four skills | FIX in the plan, REJECT in code | The plan says which a reader should trust and that the mismatch is older than the branch: the cells were hand-written in `docs/skills.md` before, and the branch moved them into the skill files unchanged. Picking one source is listed under "What the review proposed and is not done" |
| 9 | fresh-reader, critic, implementer | M / N | The Law tag order leaves out the `Law N + M` step, and the exception is worded two ways | FIX | The plan and CONTRIBUTING.md give the full order and both openings. Checked against `lawsOf` and `TAGGED_ALL_LAWS` in `src/lib/skill-catalog.mts` |
| 10 | fresh-reader | M | Two sets of "rounds" share one word | FIX | The header says a pass or round in this plan's log is a checker's findings on this branch, all inside round 6 of the gauntlet plan |
| 11 | fresh-reader | M | The second hand-written file is never specified, the keys are counted as three, five and six, and the four steps are never listed | FIX | A paragraph on the case file, the six keys named with which are new and required, and the four steps as a list |
| 12 | fresh-reader | M | Core vocabulary has no definition: tiers, the spine, the bundle, the recording, the ranker and its floor, the checker | REJECT | CONTRIBUTING.md defines them and the plan's header now says it holds the rules in full. The gauntlet plan's review made the same call for its product terms |
| 13 | zoom-out, fresh-reader | M / N | The plan is a build log: 246 of 408 lines are probe transcripts, and open items sit in six overlapping lists | FIX | The pass logs moved to a sibling file, `2026-12-03-generated-skill-tables.log.md`, kept as written. The plan is 201 lines |
| 14 | zoom-out | M | Four count writers with overlapping ownership of the same sentences | Not done, listed | Under "What the review proposed and is not done". A refactor of three older lints is its own change |
| 15 | zoom-out | M | The Law tag is read from prose by a growing precedence, while commands have a `law` key | Not done, listed | The same section |
| 16 | zoom-out | M | `fix:counts` writes with a wrong `tier` or no Law tag because three fixtures would need a tag | Not done, listed | The same section. The gates pass with it, and `verify:all` names the file |
| 17 | zoom-out | M | `fix:counts` records every README demo again to move one number | ESCALATE | One of the six alternatives in the design section, part of escalation 1 |
| 18 | zoom-out | M | The `routing-stats` block puts the routing eval inside a count lint and creates the state where `verify:all` passes while printing a failure | ESCALATE | The same |
| 19 | zoom-out | N | Installer parity is mirrored key by key, the glob matcher serves no shipped skill, and the checker sits under a lint named for something else to hold a count at 20 | Not done, listed | The same section. The merge-gates table says the placement exists only for the count |

Counts: 19 merged findings. 11 fixed, 1 rejected, 4 listed as proposed and not done, and 3 escalated as one question (finding 1 is also fixed in part).

## Round 2

All four ran again on the restructured plan and all four returned `fail`, with no blocker. No round-1 fix came back as unfixed.

| # | Reviewer | Sev | Finding | Action | Evidence / change |
|---|----------|-----|---------|--------|-------------------|
| 1 | critic, implementer, fresh-reader | M | Gate results are for `3379d5f` and the candidate is the head, `444226c`, which changed CONTRIBUTING.md, a file the lints read. G2 and the review gate carry no verdict | FIX | Every row says Met or Pending. `npm run verify:all` ran on the tree of `444226c` (22 OK lines) and CI passed 11 of 11 checks on it. The review gate is Pending the owner's answer |
| 2 | zoom-out, critic, implementer | M | The recommendation ships keys a follow-up may remove, three alternatives have no verdict, and the case-file variant, the only one cheaper before the merge, is lumped with the sidecar | FIX and ESCALATE | The table has a "cheaper before the merge" column and judges the case file apart from the sidecar. The decision is now three options, and it says the reviewers did not agree with the lead's recommendation |
| 3 | zoom-out | M | The cheapest fix was never weighed: keep the hand rows and add a lint that fails on a missing one. The branch adds about 2,100 lines of source and 3,900 of tests (`git diff --numstat origin/main...HEAD`) | FIX and ESCALATE | A row in the table and option 3 of the decision. The plan says the lead did not apply the repository's rule to take the boring approach first |
| 4 | implementer | M | Two rows of the alternatives table were wrong: deleting the short table does not remove `summary` (the spine block prints it), and dropping the routing numbers must keep the eval call, which is what stops the command on a missing case file | FIX | Both rows corrected. Checked: `renderSpineUnplaced` prints `skill.summary`, and `caseProblems` comes from `runRoutingEval` |
| 5 | zoom-out | M | Render the short cell from `summarize(description)`, which exists | FIX in the table, not recommended | Checked: `summarize` strips only the Law sentence, so the cell would be the whole description. Listed with that cost |
| 6 | implementer | M | The gate as run is narrower than the gauntlet plan words it: the skill did not cite a script, and two read-only eval commands were run | FIX | Recorded in the gate's row as two readings the owner is asked to accept |
| 7 | fresh-reader | M | "Checker", "check" and "probe" each name a program and a reviewer, and the two round numberings overlap | FIX | The header defines "the check", "reviewer", "pass" and "gauntlet round" |
| 8 | fresh-reader | M | The routing eval's terms are used before they are defined and the floor has no value. The "Use when" rule reads two ways | FIX | A paragraph says what the eval ranks, when a prompt passes and that the floor is 72%. The rule on "Use when" is stated directly |
| 9 | fresh-reader | M | "Every stated count" is claimed while the installer's "10 commands" is kept by hand | FIX | The pins paragraph names what is not pinned |
| 10 | critic | N | One stated reason for letting `verify:all` pass on a failing prompt does not hold, and CONTRIBUTING.md calls `verify:all` "the single gate" | FIX | The reason is now the fixture cost alone. CONTRIBUTING.md names the three checks |
| 11 | critic | N | The two-pull-request case rests on a setting the plan does not name. No evidence that agents' loaders accept the new keys. No statement on backing out. The real size of a change is not in the plan | FIX | Each has a sentence: the branch-protection setting and what catches the state without it, the keys that already ship and that no loader was run, the revert, and 22 tracked files plus three new paths |
| 12 | critic, implementer | N | "Six keys" against ten known keys, and `rewritePin` named without its file | FIX | Both corrected |
| 13 | fresh-reader | M | Bundle, installer, `needs`, tier, spine and Law activator are not defined | REJECT | Same call as round 1, row 12: CONTRIBUTING.md defines them and the plan points there |
| 14 | zoom-out | M / N | Do before the merge: one pins table, a `law` key for skills, the check as its own chain entry, no eval inside a lint, no capture step, simpler `backed-by` rules, one source for what backs a skill. Cut the commits table and the key rules from the plan | Not done, listed | Each is in "What the review proposed and is not done" or the alternatives table. Which of them happen before a merge is the owner's decision. The commits table and the key rules stay: two other reviewers asked for exactly those to be complete |

Counts: 14 merged findings. 10 fixed, 1 rejected, 1 listed, and 2 fixed and escalated as part of the one decision.

A third round was not run. Every major left turns on the owner's decision, and the plan changes with the answer.

## The contributor-path gate

Run on 2026-12-03 by an agent that did not build the branch, in a fresh clone of `feat/generated-skill-tables` at `3379d5f`, after `npm ci` and with no `node_modules` copied in. **Passed.**

- The untouched clone first: `npm run build` exit 0 with an empty `git status --porcelain`, and `npm test` exit 0 with `tests 5372`, `pass 5352`, `fail 0`, `skipped 20`.
- Two hand-written files: `skills/workflow-hardening.md` (tier 2, the five required keys, a `backed-by` naming `bin/audit-actions.mjs`, a Law 4 tag) and `evals/cases/workflow-hardening.json` (4 positive and 3 negative prompts). Neither was edited a second time.
- Step 2: `node bin/eval-routing.mjs --skill workflow-hardening` exit 0 with `positive 4/4, negative 3/3, rank-1 4/4`, and `npm run eval:routing` exit 0.
- Step 3: `npm run fix:counts` exit 0, 11 `wrote` and 18 `fixed` lines.
- Step 4: `npm run verify:all` exit 0 with 22 `OK` lines, `npm run eval:routing` exit 0, and `npm test` exit 0 with `tests 5372`, `pass 5352`, `fail 0`, `skipped 20`.
- A second `npm run fix:counts` printed no `wrote` and no `fixed` line and changed no file. The change was 22 tracked files and three new paths.
- Committed on a throwaway branch: `npm run verify:generated` exit 0 and an empty `git status --short`.
- Retired by deleting the two files and the bundle copy and running `npm run fix:counts` once: `git status --porcelain` empty.

No other hand edit and no other writing command was needed. The agent ran the two read-only eval commands of step 2 because the steps name them.

What it found missing in the contributor text: the steps to retire a skill were not written down. CONTRIBUTING.md now has them.

## Two skill branches merged in turn

The same agent, in the same clone. Branch `two-a` added `workflow-hardening` and branch `two-b` added a second tier-2 skill, `dependency-intake`, each with `npm run fix:counts` and a local commit. Then `two-a` was merged into `two-b`, three times over: taking mixed sides, all of one side, and all of the other.

- Four files conflicted every time, all in generated text: the full table of `docs/skills.md`, the generated block of `docs/skill-use-cases.md`, the routing numbers in `evals/README.md` and the character count in `docs/claude-code.md`.
- Six files merged with no conflict and stated 23 with 24 skills on disk. `npm run verify:all` exited 1 with `FAIL skill-count: 6 description string(s) do not state the actual bundled-skill count of 24.`
- `npm run fix:counts` exited 0 each time (9 `wrote` and 18 `fixed` lines) and never refused to write. All three merges ended at the same tree. No stale 23 was left, and a second run wrote nothing.
- `npm run verify:all` then exited 0, and `npm run eval:routing` exited 1: `FAIL positive audit: rank 4 (top_k 3)`. Each branch had passed alone. One edit to the merging branch's own description, then `npm run fix:counts` again, and it passed.
- `npm test` failed three tests of `test/reconcile.test.mjs` while the merge was uncommitted, none on elapsed time, and passed 19 of 19 after the merge commit. Final state on the merge commit: `verify:all` exit 0, `OK routing`, `npm test` 5,372 tests with 0 failures.

The section in CONTRIBUTING.md was rewritten from this run: which files conflict, that the rule covers generated text only, that the merge is committed first, and that `npm run eval:routing` is run after it. The `reconcile` tests reading the live checkout are logged as a follow-up.

## Escalations

1. Which way does the branch go? Three options, set out under "Decision for the owner" in the plan:
   - Merge as built, with the simplifications as later changes.
   - Settle where the row text lives first (move the three keys to the case files, or drop `summary`), then merge.
   - Replace the branch with a small lint that fails on a missing hand-written row.

   Recommended: merge as built · Why: it works, is tested and is green, the keys are harmless to an agent that loads them, and skills are added rarely, so another pass on contributor tooling buys little against the adoption work. The reviewers argued for the second option in both rounds, because it is the one change that is cheaper before the merge than after, and one of them for the third.
2. The contributor-path gate was run with two readings of its words: the skill did not cite a script, and the two read-only eval commands of step 2 were run. Accept them? · Recommended: yes · Why: a script-backed skill has one documented hand edit, which the steps name, and the eval commands write nothing.
