# Generated skill tables: adding a skill is two hand-written files and one command

- Date: 2026-12-03
- Status: built on `feat/generated-skill-tables`, not merged. It is round 6 of [2026-11-30-gauntlet-reference-bar.md](2026-11-30-gauntlet-reference-bar.md), which sets the gates for its merge. The branch started from `402f5a5` and has `main` merged in twice. `git rev-list --count --first-parent origin/main..HEAD` gives the number of its own commits. [The commits](#the-commits)
- Contributor text: [CONTRIBUTING.md](../../CONTRIBUTING.md#evolution--adding-a-new-skill)

## Goal

This repository was compared blind against three other skill repositories by 74 reviewers, each playing a team lead who picks a standard for eight engineers. Against one of the three it lost 20 times out of 20. The reviewers gave this repository evidence and honesty, and gave the other one coherence and maintainability. Asked for the smallest change that would reverse their pick, 15 of those 20 named the same thing: make adding or editing a skill a two-file change, `skills/<name>.md` plus `evals/cases/<name>.json`, and generate every skill table and every stated count from the files on disk, so the hand-maintained tables and count sentences go away.

Before this work the add-a-skill section of CONTRIBUTING.md had seven steps. One of them was hand work that no lint asked for: a row in two tables of `docs/skills.md`, a row in `skills/README.md`, a row in the Law Coverage Matrix, and three count sentences that no lint read.

The comparison was not run again after this work. Whether the change moves the reviewers' pick is not measured.

## What the branch does now

This is the state at the head of the branch. The rounds that led to it are under [History](#history).

**The path.** A contributor writes `skills/<name>.md` and `evals/cases/<name>.json`, checks the description with `node bin/eval-routing.mjs --skill <name>` and `npm run eval:routing`, and runs `npm run fix:counts`. After that one command `npm run verify:all`, `npm run eval:routing` and `npm test` pass. No table row, count, capture or picture is edited by hand.

**Keys.** Each skill file carries the text its table rows print, in three frontmatter keys: `summary` (at most 160 characters), `does` and `backed-by` (left out when no code backs the skill). Each command file carries `summary` (at most 62 characters), `group` (one of memory, git, planning, orchestration, reference) and the optional `needs` (`mcp` or `clone`) and `law`. No `description` changed. The keys ship inside the files, so every agent's copy of a skill holds them.

**The bin.** `bin/check-generated-docs.mjs` (source `src/bin/check-generated-docs.mts`, rules in `src/lib/catalog.mts`, renderers in `src/lib/catalog-render.mts`). It checks the keys, renders the blocks, derives the counts, and compares. With `--write` it writes the blocks and counts.

**The rules on the keys.** Beside the form of each key (a `>-` block, no `|`, no second person, no relative link, the length limits, a "Use when" sentence that no full stop cuts short), the check fails on:

- a `name` that is missing, is not the file name without `.md` (`continuous-improvement` for the root `SKILL.md`), or holds anything but lowercase letters, digits and single hyphens, or more than 64 characters. The rule holds for skill files and command files. The installer refuses a whole package for one such file, and the check reads the name with the installer's own reader, exported from `src/lib/skill-export.mts`. Two files cannot both carry one name, so a copied skill file that kept the other skill's name fails.
- a key that is a near miss of a known key: another letter case, an underscore for the hyphen, or one slip (`backed_by`, `Needs`, `sumary`, `backed-bye`, `dose`). It names the file, the key and the key it probably meant. A key that is no near miss is left alone, because agents' loaders read keys of their own. The known keys are `SKILL_KEYS` and `COMMAND_KEYS` in `src/lib/catalog.mts`.
- a path under `hooks/`, `scripts/`, `bin/` or `lib/` that `backed-by` names in backticks and that is not there. A path that is one word of a backticked command is read (`node bin/x.mjs --write`), and a glob must match at least one file.
- a `law` key that is not digits from 1 to 7 joined by " + ", or that names one Law twice.
- a command whose body runs `node bin/<script>.mjs`, with or without flags before the path, for a script the plugin bundle does not ship, and that does not say `needs: clone`.
- a command file with no `description`, with an empty one, or with one written as plain text on the line after the key (a `>-` block is not caught: the installer's reader accepts one). The installer refuses a whole package for one such file, and the check reads the line with the installer's own reader, `frontmatterDescriptionOf` in `src/lib/skill-export.mts`. A skill file has no rule of its own for this: without a description on that line it fails on the "Use when" sentence.

Two rules of a skill file are not read here: `tier` and the Law tag. `verify:skill-tiers` and `verify:skill-law-tag` check them inside `verify:all`. `npm run fix:counts` exits 0 and writes with either wrong, and CONTRIBUTING.md says so.

**How a Law tag is read.** `lawsOf` in `src/lib/skill-catalog.mts` gives the Laws the tables and the matrix print. The words "all 7 Laws" make a skill an All 7 skill, then comes "Law activator", and otherwise every `Law N` in the description counts. Since round 5 there is one exception to the first rule: a description that says `Guidance for Law N` or `Enforces Law N`, and does not say `Guidance for all 7 Laws` or `Enforces all 7 Laws`, is tagged with its numbered Laws, and "all 7 Laws" elsewhere in it is not the tag. CONTRIBUTING.md states the order under the Law tag rule. No lint reads which tag the author meant.

**The blocks.** Eleven blocks sit between `generated:<id>` marker pairs. The start marker of each names what that block is written from and what a person edits to change it: the frontmatter of a skill or command file for most, a description or a case file for the routing numbers, a hand-written row or the skill file for the two blocks of the use-case guide.

| File | Marker ids |
|---|---|
| `docs/skills.md` | `skills-by-tier`, `skills-full` |
| `skills/README.md` | `tier-featured`, `tier-1`, `tier-2`, `tier-companion` |
| `docs/commands.md` | `command-list` |
| `CONTRIBUTING.md` | `law-matrix` |
| `evals/README.md` | `routing-stats` |
| `docs/skill-use-cases.md` | `spine-unplaced`, `use-cases-unplaced` |

**The pins.** Fourteen count strings in seven docs, which no lint read before: `N skills and M slash commands` and the count of commands without a same-name skill in `docs/skills.md`, that second count again in `docs/commands.md`, the size of the spine in `docs/skill-use-cases.md` (two strings), `N skills and M slash commands` in `docs/using-this-plugin.md`, five strings in `docs/claude-code.md`, two in `docs/landing/index.html`, and the skill count in the alt text of the dry-run picture in `README.md`. That last number is read from the recorded dry run, not counted from the files.

**The fix:counts chain.** `npm run fix:counts` is: build, `check-generated-docs --write`, `check-skill-count --write`, `check-skill-count-prose --write`, `check-command-count --write`, `capture-readme-demos`, `render-readme-assets --write`, build. Its name did not change, and the three older writers run in the order they ran before.

**The dry-run picture.** The command records the README's demo runs again and draws the pictures, each writing only the files that changed. The caption of the dry-run picture and its alt text in `README.md` take the skill count from the recorded line `would write N skills`. The renderer stops with an error when the recording holds no such line. The capture step never writes an installer dry run that did not exit 0: it prints one `FAIL readme-demos` line with what the installer printed, leaves the recording as it was, and exits 1.

**The chained lint.** `verify:skill-count-prose` runs `check-skill-count-prose` and then `check-generated-docs`. The `verify:all` chain has the same entries in the same order, and is still 20 invariants plus typecheck. The check also fails when `docs/skill-catalog.html` or the bundled skills README differs from its render.

**What a failing run prints.** One line per problem, then the lines that say what fixes the kinds of problem listed: a frontmatter key is corrected by hand in its skill or command file, a case file is written by hand, a lost marker pair is put back by hand, and a stale block or count is written again by `npm run fix:counts`. When something needs a person, the last line says the command repairs none of it and names the command as the step after.

**Changes to the older lints.**

- `check-skill-count-prose` no longer takes a skill total stated only inside an HTML tag, such as the alt text of a picture, for the file stating the total. Its `--write` rewrites the old total in every sentence of a file, also when one sentence already states the new total.
- `verify:skill-mirror` prints the same findings as before. Its closing text changed in `da7a654`: it now says the build writes the bundle copy from the source file, and names `npm run fix:counts` as the command to run.
- The last stderr line of `check-skill-count`, `check-skill-count-prose` and `check-command-count` still names `npm run fix:counts`, as their tests pin.

**A failing routing prompt.** `check-generated-docs` writes the number of failing prompts into `evals/README.md` and compares it. It does not fail on one, so `npm run verify:all` passes with a line that says "1 prompt failing". This was decided in round 3 and left as it is: `npm run eval:routing` exits 1 on a failing prompt, and so does the test suite (`skill routing: this repository` in `test/skill-routing.test.mjs`), which CI runs on every pull request (the shard jobs of `.github/workflows/ci.yml`). Making the check fail would also stop `npm run fix:counts` at its second step while a description is still being settled. And the fixture the check's own tests are built on, set up about 50 times in `src/test/check-generated-docs.test.mts`, has two skills with one description and 4 failing prompts, so the rule would need a new fixture under every one of those tests. Step 2 of the contributor path now runs the full eval before the tables are written.

**A rank-1 rate below the floor.** `npm run eval:routing` can fail with every prompt passing, because a prompt passes inside the top three and the floor counts first places. The run then says how many prompts the floor needs and lists every positive prompt whose skill is not first, with the skill that is. A new skill's prompts are added to the total, so a skill that is first on few of its own prompts lowers the rate.

**The contributor text.** CONTRIBUTING.md has a four-step path for a skill, a three-step path for a slash command, the rules of the keys, the blocks and pins by file, and the list of what is still by hand.

## The commits

From `git log --first-parent 402f5a5..HEAD`, oldest first.

| Commit | Kind | What it did |
|---|---|---|
| `161086a` | planned | Each skill file carries the text its table rows print, and `verify:all` checks it |
| `a4cf8aa` | repair | Three tests that pinned the count 22 no longer fail when a skill is added |
| `ef5a1e6` | planned | The skill tables in `docs/skills.md` and `skills/README.md` are generated |
| `663acc0` | repair | `verify:all` fails on a "Use when" sentence that a full stop cuts short |
| `bc90115` | planned | The slash-command list and the Law Coverage Matrix are generated |
| `ec4fb17` | repair | Tests no longer list skills and commands by name |
| `af3ef6c` | planned | Every stated skill and command count is written by `fix:counts` and checked |
| `e4383df` | repair | The add-a-skill steps pass in the order written |
| `26c07fa` | planned | CONTRIBUTING.md: two hand-written files and one command |
| `da7a654` | repair | `verify:skill-mirror` names `npm run fix:counts` as the fix |
| `c0170bf` | merge | `main` at `5f64c68` merged in (two docs-only commits) |
| `0241455` | round 2 | `fix:counts` records the README demos and draws the dry-run picture |
| `5106d08` | round 2 | CONTRIBUTING.md, the changelog and this document follow round 2 |
| `365066b` | round 3 | The check fails on a misspelt key, a missing path inside a command or a glob, a Law named twice and a stale total in one more sentence. Markers and closing lines name the real source and the real fix |
| `9490163` | round 3 | CONTRIBUTING.md, the changelog, `evals/README.md` and this document follow round 3 |
| `f8329cc` | round 4 | A wrong `name` stops `fix:counts` before it writes, the capture step refuses a failed installer run, and the routing eval lists the prompts that are not first when only the floor fails |
| `8088488` | round 4 | CONTRIBUTING.md, the changelog, `evals/README.md` and this document follow round 4 |
| `3ce9897` | round 5 | A command file with no `description` stops `fix:counts` before it writes a table, and a skill tagged `Guidance for Law N` is listed under that Law when its description also says "all 7 Laws" |
| this commit | round 5 | CONTRIBUTING.md, the changelog, `evals/README.md` and this document follow round 5 |

## Gates

Run on 2026-12-03 in the worktree, on the tree that became `3ce9897`, before it was committed. The suite count at the start of the work was 5,162. It is 5,372 now: the work added 210 tests, 7 of them in round 5.

1. `npm run build` exits 0. Afterwards `git status --porcelain` lists only the files of the commit about to be made, and nothing once it is committed.
2. `npm run verify:all` exits 0. Among its lines:
   - `OK skill-count-prose: all 5 doc surface(s) state the derived count (total=22: 1 core + 1 featured + 7 tier-1 + 12 tier-2 + 1 always-bundled).`
   - `OK generated-docs: 22 skills and 26 commands carry the text their rows print. The 11 generated blocks, the 14 pinned counts and the 2 build outputs match them.`
   - `OK invariant-count: all 4 doc surface(s) state 20 invariants + typecheck, matching the verify:all chain.`
   - `OK docs-substrings: all 194 substring assertion(s) match their target files.`
3. `npm test`: `tests 5372`, `pass 5352`, `fail 0`, `skipped 20`, on the second run. The first run reported `fail 2`, in two files this work does not touch: `completes within 2000ms` in `test/hook.test.mjs` took 2,094 ms, and `emits NDJSON responses on stdout (not LSP Content-Length framing)` in `test/mcp-server.test.mjs` gives the server 600 ms to answer and had no line by then. Each file passed alone straight after (15 of 15 and 81 of 81), and the second run of the whole suite followed.
4. `node bin/check-test-count.mjs --actual-from <log>`, on the log of the second run: `OK test-count: all 3 claim(s) state 5372 tests, matching each other and the actual run.`
5. `npm run eval:routing`: `OK routing: every prompt reaches its skill.`

The same five gates ran again on the tree of this commit, which changes docs only. Four came out as above, the test count against the log of the third suite run. `npm test` did not reach `fail 0` there in three runs, each with `tests 5372` and `skipped 20`:

| Run | Result | What failed |
|---|---|---|
| 1 | `pass 5351`, `fail 1` | `completes within 2000ms` in `test/hook.test.mjs` (2,599 ms) |
| 2 | `pass 5350`, `fail 2` | The same test (2,642 ms), and `emits NDJSON responses on stdout` in `test/mcp-server.test.mjs` |
| 3 | `pass 5351`, `fail 1` | `completes within 2000ms` (3,916 ms) |

Both are the time-budget tests named under gate 3, in files this work does not touch. `test/hook.test.mjs` passed alone after run 1 and after run 3 (15 of 15, the test at 839 ms and 1,597 ms), and `test/mcp-server.test.mjs` passed alone three times after run 2 (81 of 81). The host held about 175 `node` processes of other sessions during these runs. No test that reads a doc failed in any run.

Also checked: `git diff 402f5a5 -- SKILL.md skills commands` holds no changed `description:` line.

## Round 5: the checker findings

Run on 2026-12-03. An independent checker followed the add-a-skill steps on `8088488` and reported no blocking item and three smaller ones. Its own run of the path was clean: two hand-written files, `npm run fix:counts`, then `verify:all`, the routing eval and the suite passing, and a retirement that returned every file to its text. Each item was first tried on a `git archive` copy of `8088488` (`node_modules` copied in, `git init` and one commit) with a probe skill like the checker's: `skills/transcript-review.md` (tier 2, `backed-by` naming `bin/lint-transcript.mjs`, a description that says "score the transcript of a finished run against all 7 Laws" and ends "Guidance for Law 5 (Reflect After Every Session).") and `evals/cases/transcript-review.json` (4 positive and 3 negative prompts). All three reproduced. The code and its tests are commit `3ce9897`. The docs, this section among them, are the commit after it.

| Item | At `8088488` | What changed | Test |
|---|---|---|---|
| A. "all 7 Laws" anywhere in a description outranks a `Law N` tag | Reproduced: `npm run fix:counts` exit 0 with 29 `wrote` and `fixed` lines, `npm run verify:all` exit 0, the All 7 row of the matrix listed `transcript-review` and the Law 5 row did not, and the full table of `docs/skills.md` printed "all 7" as its Law | `lawsOf` reads the numbered Laws when the description says `Guidance for Law N` or `Enforces Law N` and does not say `Guidance for all 7 Laws`. CONTRIBUTING.md states the whole order under the Law tag rule | `reads the numbered Law of a tag sentence when the description says 'all 7 Laws' somewhere else`, `keeps 'all 7 Laws' as the tag when the tag sentence names it, or when no tag sentence names a numbered Law`, `reads the Law of the tag sentence for a skill whose description also says 'all 7 Laws'` and `writes a skill tagged 'Guidance for Law 5' into the Law 5 row when its description also says 'all 7 Laws'` |
| B. Step 2 has no way out for a negative prompt its owner barely scores on | Reproduced: with the negative "that session went well, keep what worked as a lesson for next time" (owner `skill-distillation`), `node bin/eval-routing.mjs --skill transcript-review` printed `FAIL  owner skill-distillation rank 11 score 0.066, transcript-review rank 1 score 0.141`. Neither step 2 nor the table under "When a prompt fails" in `evals/README.md` had a row for it | Step 2 of CONTRIBUTING.md and a fifth row of that table say: when the owner is outside the top three, the owner's own description does not reach the prompt, so replace the prompt with one the owner ranks in its top three and say so in the commit. The first habit in `evals/README.md` points at the row | Docs only |
| C. A command file with no `description` passes the check and stops `fix:counts` late | Reproduced with `commands/probe-cmd.md` (`name`, `summary` and `group`, no `description`): `npm run fix:counts` exit 1 after 7 `wrote` and `fixed` lines, with `FAIL readme-demos: demo/captures/demos.json was not written` quoting the installer's `probe-cmd: its frontmatter has no description.`, and `node bin/check-generated-docs.mjs` then exit 0 with its `OK` line | `validateCommands` reports a command with no `description`, with an empty one, or with one written as plain text on the line after the key (a `>-` block is not caught: the installer's reader accepts one), so the command stops at its second step with the file and the key. CONTRIBUTING.md names `description` as a required key of a command file | `reports a command with no description, an empty one, and one that starts on the line after the key`, `takes a description line exactly when the installer takes it` and `writes nothing and exits 1 when a command file has no description, and names the file and the key` |

**The cause of A.** `lawsOf` in `src/lib/skill-catalog.mts` (line 80 at `8088488`) returned `["all"]` as soon as the description matched `all 7 Laws`, before it looked for a numbered Law. The precedence is older than this branch. What is new on the branch is that the matrix row and the Law cells are written from it, so a phrase in the middle of a description moved a generated row and no check failed.

**Why the tag sentence decides, and not the first tag.** Two shipped skills, `model-forward` and `proceed-with-the-recommendation`, end "Guidance for all 7 Laws." and stay All 7 skills. A description that says "all 7 Laws" with no `Guidance for` or `Enforces` sentence stays an All 7 skill too, as before: the lint's rule that the tag may stand anywhere still holds. Only the one case the checker met is read differently. A description that says "all 7 Laws" and names a numbered Law outside such a sentence ("covers Law 5") is still an All 7 skill, and CONTRIBUTING.md says so with that example. `npm run verify:all` on the worktree with the change still printed `OK generated-docs` with no doc edited, so no row of a shipped skill or command moved.

**The cause of C.** `validateCommands` in `src/lib/catalog.mts` (lines 597 to 671 at `8088488`) had no rule for `description`, while `parseSkillSource` in `src/lib/skill-export.mts` refuses a file whose frontmatter has no `description:` line with text on it, and the installer then exits 1 for the whole package. Round 4 logged this as a follow-up after making the late stop a clean one. A skill file needed no new rule: ten ways of writing a skill's description were run through both the installer's reader and `validateSkills`, and every one the installer refuses already fails the check on the "Use when" sentence. For a command, one test runs eleven `description` lines through both and asserts that the check accepts a line exactly when the installer does.

**B is a rule for the case file, and it does not loosen the eval.** A negative prompt says: this request belongs to the owner, and the new skill must not take it. When the owner ranks 11th on it, the ranker never gave the prompt to the owner, so the prompt checks the owner's description. The row sends that to where it belongs: a prompt a user would really type for the owner is a gap in the owner's description, fixed in a change of its own. The other failing negative of the same run, `owner recall rank 2 score 0.085, transcript-review rank 1 score 0.264`, is the ordinary case, and there the new description is what changes. The checker also noted that the Law name the template asks for ("Reflect After Every Session") adds words the ranker scores. That is logged below and not changed.

**The same probes on the copy with the fix applied.**

- The probe skill: `npm run fix:counts` exit 0 with 29 `wrote` and `fixed` lines, `npm run verify:all` exit 0. The Law 5 row read `` `handoff`, `transcript-review`, `/continuous-improvement`, `/dashboard`, `/seven-laws` ``, the All 7 row listed only `proceed-with-the-recommendation` and `model-forward`, and the full table of `docs/skills.md` printed 5 as the skill's Law.
- Then the skill was retired on the same copy, by deleting its two files and running `npm run fix:counts` once: exit 0, and `git status --porcelain` listed nothing.
- `commands/probe-cmd.md` with no `description`: `node bin/check-generated-docs.mjs` exit 1 and `npm run fix:counts` exit 1 with no `wrote` or `fixed` line, both with ``commands/probe-cmd.md: `description` is missing or empty. Write it on the key's own line``. The only paths that differed were the new file and its bundle copy, which the build writes first. `npm run verify:all` exit 1 with the same line. With `description: "Print one probe line."` added, `fix:counts` exit 0 with 7 lines and `verify:all` exit 0. With the file deleted and one more `fix:counts`, `git status --porcelain` listed nothing.
- The seven new tests were first run against the code of `8088488`: six failed, each on the behaviour its name states (`['all']` where `['5']` was expected, no problem line for the command, exit 0 where 1 was expected). The seventh, `keeps 'all 7 Laws' as the tag ...`, passed before and after: it holds the cases that must not change.

**Not done, with the reason.**

- No lint reads which Law tag the author meant. A description with "all 7 Laws" and a numbered Law outside a `Guidance for` sentence is an All 7 skill, and nothing reports it. CONTRIBUTING.md tells the contributor to read the Law cell after the command.
- The eval was not changed for item B. A rule that fails a case file whose negative prompt its owner does not rank in the top three would say the same thing as the new row, at the time the file is written. It was left out because it is a new rule on every case file, which the checker did not ask for. Measured on the shipped files with `node bin/eval-routing.mjs --skill <name>` for each of the 22 skills: 1 of the 61 negative prompts has its owner outside the top three, a prompt of `evals/cases/roast.json` whose owner `audit` ranks 4th, and it passes today because `audit` still scores above `roast`.

## Round 4: the checker findings

Run on 2026-12-03. An independent checker followed the add-a-skill steps on `9490163` and reported one blocking item and four smaller ones. Each was first tried on a `git archive` copy of `9490163` (`node_modules` copied in, `git init` and one commit) with the checker's probe skill: `skills/hook-telemetry-review.md` (tier 2, a Law 4 tag, `backed-by` naming `bin/hook-stats.mjs`) and `evals/cases/hook-telemetry-review.json` (4 positive and 2 negative prompts). Every item reproduced. The code and its tests are commit `f8329cc`. The docs, this section among them, are the commit after it.

| Item | At `9490163` | What changed | Test |
|---|---|---|---|
| A. A slip in `name` sends the one command into a dead end | Reproduced three ways: `name: hook-telemetry`, no `name` key, and a file and a name that are both `hook_telemetry_review`. Each time `npm run fix:counts` exited 1 after 27 `wrote` and `fixed` lines, had written the installer's failed dry run (exit 1, nothing on stdout) over `demo/captures/demos.json`, and ended in a stack trace of the renderer. With the name corrected it exited 1 twice more, at its second step, on the recording it had just written. For the underscore name the command the message names exited 0 with `OK readme-demos`, and the next `fix:counts` failed with the same line | `validateSkills` and `validateCommands` report a `name` that is missing, is not the file name, or holds a character the installer refuses, so the command stops at its second step with the file and the key, before any table, count or recording is written. `writeCapture` refuses a capture whose installer dry run did not exit 0 | `reports a name that is not the file name, and a file with no name`, `holds the core skill to the name the bundle ships it under`, `reports a file name the installer refuses, and accepts 64 characters, digits and single hyphens`, `takes a name line exactly when the installer takes it`, the same rule under `validateCommands`, `writes nothing and exits 1 when a skill's name is not its file name, and names the file and the key`, and `refuses to record an installer dry run that did not exit 0, says what the installer printed, and leaves the file as it was` |
| B. A file that keeps another skill's `name` passes every check | Reproduced: with the skill written in and its `name` then set to `reconcile`, `npm run build`, `npm run verify:all`, `node bin/check-generated-docs.mjs` and `npm run eval:routing` all exited 0, and `docs/skill-catalog.html` and the bundled skills README named `reconcile` twice and the new skill never | The rule of item A: a name must be its file name, so two files cannot carry one name. `verify:all` now exits 1 there and names the file and the key | The tests of item A |
| C. A run that fails only on the rank-1 floor names no prompt | Reproduced on the unchanged tree with `node bin/eval-routing.mjs --min-rank1 80`: exit 1, `FAIL routing: 0 failing prompt(s), 0 case file problem(s), 0 description pair(s) too similar, rank-1 rate below the floor.`, and no prompt quoted | Below the floor the runner now says how many prompts the floor needs and lists every positive prompt whose skill is not first, with the skill that is. Step 2 of CONTRIBUTING.md and a new section of `evals/README.md` say how to read the list | `lists every positive prompt whose skill is not first, with the skill that is, and says how many the floor needs` and `prints no such list at or above the floor, and rounds the number the floor needs up` |
| D. Step 3 said every broken key stops the command | Reproduced: with `tier: "3"` and with no Law tag `fix:counts` exited 0 and wrote (25 and 28 lines), and `verify:all` then exited 1 in `verify:skill-tiers` and in `verify:skill-law-tag`, naming the file | CONTRIBUTING.md names the rules that stop the command and the two that only `verify:all` catches. The command is unchanged: see "Not done" below | Docs only |
| E. The opening sentence put the picture file under `verify:all` | Reproduced: with the count in the caption of `assets/readme/demo-install-dry-run.svg` edited by hand, `verify:all` exited 0 and `node --test test/render-readme-assets.test.mjs` exited 1 | The opening of the section says what `verify:all` reads (the tables, the counts, the alt text) and what only `npm test` reads (the picture file and a fresh run of the installer). The changelog sentence that said the same was corrected | Docs only |
| F. A skill tagged Law 6 leaves a hand-written sentence untrue | Reproduced: with the probe skill tagged Law 4 and Law 6, the Law 6 row of the matrix listed it, `verify:all` exited 0, and line 100 of `docs/skill-use-cases.md` still said no bundled skill covers the step | The sentence is named under "What is not automated" in CONTRIBUTING.md. It was not generated: see "Not done" below | Docs only |

**The cause of A and B.** `validateSkills` in `src/lib/catalog.mts` had no rule for `name` (lines 448 to 522 at `9490163`), while `parseSkillSource` in `src/lib/skill-export.mts` (lines 197 to 204 there) refuses a skill whose `name` is not the name of its folder or holds an underscore, and the installer then exits 1 for the whole package. `writeCapture` in `src/bin/capture-readme-demos.mts` wrote whatever the run returned. Round 2 put the capture into `fix:counts` (`0241455`), so from that commit a wrong `name` replaced the good recording with a failed one. The note of round 2 that a broken capture "is a state no step of the add-a-skill path produces", kept under History as it was written, was wrong.

**How the two halves fit.** The check reads the name with the installer's own reader: `frontmatterNameOf` and `isSkillName` are exported from `src/lib/skill-export.mts` and `parseSkillSource` uses them too. One test runs twelve `name` lines through both and asserts that the check accepts a line exactly when the installer does. The refusal in `writeCapture` is the backstop for a cause the check does not read. At `f8329cc` a command file with no `description` was one: the check passed it and the installer refused it. Round 5 added that rule to the check.

**The same probes on the copy with the fix applied.**

- `name: hook-telemetry`: `fix:counts` exit 1 with no `wrote` or `fixed` line and ``skills/hook-telemetry-review.md: `name` is "hook-telemetry". Write `name: hook-telemetry-review`.`` The recording was untouched. Two tracked files differed, both written by the build that runs first. With the name corrected the first `fix:counts` exited 0 with 29 lines, a second printed none, and `verify:all` exited 0.
- No `name` key: exit 1 at the same step, `` `name` is missing. Write `name: hook-telemetry-review` ``.
- `hook_telemetry_review`: exit 1 at the same step, `` `name` cannot be "hook_telemetry_review". A skill or command name is lowercase letters, digits and single hyphens, at most 64 characters. Rename the file``.
- `name: reconcile` in a skill already written in: `verify:all` exit 1 and `node bin/check-generated-docs.mjs` exit 1, both with `` `name` is "reconcile"``.
- A new command file with no `description`, as it was before round 5: the check passes it, the tables and counts are written (7 `wrote` and `fixed` lines), and the capture step then exits 1 with `FAIL readme-demos: demo/captures/demos.json was not written`, quoting the installer's `hook-stats: its frontmatter has no description.` The recording was unchanged. With the description added, `fix:counts` exited 0 and `verify:all` exited 0.
- `node bin/eval-routing.mjs --min-rank1 80` on the unchanged tree: exit 1, `The floor needs 72 of the 89 positive prompts to rank their skill first, and 66 do.`, then 23 lines of the form `<skill> rank N, first is <other skill>: "<prompt>"`.
- The whole path with the probe skill: `node bin/eval-routing.mjs --skill hook-telemetry-review` exit 0 with `positive 4/4, negative 2/2, rank-1 4/4`, `npm run eval:routing` exit 0, `npm run fix:counts` exit 0 with 29 `wrote` and `fixed` lines, `npm run verify:all` exit 0, `npm run eval:routing` exit 0 again, and five test files (`render-readme-assets`, `check-generated-docs`, `catalog`, `skill-routing`, `check-skill-count-prose`) with `tests 252`, `fail 0`. The change was 22 tracked files and three new paths. A second `fix:counts` printed no `wrote` and no `fixed` line. The full suite was not run on this copy. It ran on the worktree, under [Gates](#gates).
- Then the skill was retired on the same copy, by deleting its two files and the bundle copy and running `npm run fix:counts` once: exit 0, `verify:all` exit 0, and no path differed from the commit of the copy.

**Not done, with the reason.**

- `fix:counts` still exits 0 with a wrong `tier` or no Law tag (item D). The checker asked for the text to say so, and it now does. Stopping the command there is a small change: `validateSkills` can call `normalizeTier` and `descriptionHasLawTag`, the predicates of the two lints. It was left out because three fixture descriptions of an existing test (`accepts a Use when sentence whose full stops and brackets do not cut it`) carry no Law tag and would have to change, and `verify:all` already fails on both and names the file.
- The Law 6 sentence of `docs/skill-use-cases.md` is not generated (item F). A twelfth block would add a renderer, a marker pair and their tests for one sentence. The sentence is listed by name where a contributor reads what is by hand.
- The picture file is still outside `verify:all` (item E). The chain could not gain an entry, and the suite, which CI runs on every pull request, fails on it.
- The renderer still stops with a stack trace when a recording holds no `would write N skills` line. A wrong `name` no longer leads there. A recording edited or deleted by hand does, and the message names the command that records it.

## Round 3: the checker findings

Run on 2026-12-03. Independent checkers had reported eleven items against earlier commits. Each was first tried on a `git archive` copy of `5106d08`, the head of round 2. Nine reproduced there in whole or in part and were fixed test-first. Two no longer reproduced and nothing was changed for them.

| Item | At `5106d08` | What changed | Test |
|---|---|---|---|
| A. A misspelt key passes | Reproduced: `backed_by` and `Needs` gave no key problem, and `fix:counts` would then write "Prose" | `nearMissOf` and the key lists in `src/lib/catalog.mts`. Both validators report a near miss with the key it probably meant | `catalog: validateSkills on a fixture > reports a key that is a near miss of a known key`, the same name under `validateCommands`, and `accepts a key it does not know when it is no near miss of a known one` |
| B. `backed-by` skips a glob and a command | Reproduced: `scripts/no-such-*.sh` and `node bin/no-such.mjs --write` passed | The check reads each word of a backticked text that is a path under the four folders, and a glob must match. CONTRIBUTING.md says the same | `checks a path that is one word of a backticked command` and `reports a glob in backed-by that matches no file, and accepts one that matches` |
| C. A stale N in "The N skills and M slash commands" of `docs/skills.md` | Reproduced: both lints exited 0 with 21 there | The pin of that file is the whole string. `check-skill-count-prose --write` rewrites the old total in every sentence | `a stale skill total in the 'N skills and M slash commands' of docs/skills.md fails, and --write puts it back`, and `rewrites the stale total in every sentence of a file where one sentence already states the new total` |
| D. README keeps "23 skills" after add and retire | Not reproduced. After add, `fix:counts`, retire and `fix:counts`, the README said "ships **22 skills**" and no tracked file differed from the start | Nothing. The cause was the alt text of the dry-run picture, which stated the lower total and so satisfied the "states it once" check. `0241455` stopped reading a total inside an HTML tag | `a total stated only inside an HTML tag is not the file stating it`, from round 2 |
| E. Every marker says "edit the frontmatter" | Reproduced by reading the eleven marker lines | Each block has its own note, and the marker lines in the six docs were rewritten | `the marker of each block names what the block is written from and what to edit` |
| F. The closing lines do not fit the problems listed | Reproduced in part. The last line was "Once those are fixed, write the blocks and counts with: npm run fix:counts", and the line before it named "a frontmatter key or a case file" whichever of the two was listed | One closing line per kind of problem listed, and a last line that says the command repairs none of them. The last line still ends with the command | The five tests of `check-generated-docs: the closing lines say what fixes the problems listed` |
| G. `law: "5 + 5"` and `node --no-warnings bin/x.mjs` | Both reproduced | A Law named twice fails. The clone rule skips flags between `node` and the path | `reports a law key that names one Law twice` and `asks for needs: clone when node takes flags before the path of the bin script` |
| H. Step 2 cannot show a prompt taken from another skill | Reproduced with a description that took a `gateguard` prompt: `--skill` exit 0 with `positive 3/3, negative 2/2`, the full run exit 1, `fix:counts` exit 0 and "1 prompt failing" in `evals/README.md`, `verify:all` exit 0, `test/skill-routing.test.mjs` 1 failure | Step 2 runs `npm run eval:routing` too. `verify:all` was left as it is, for the reasons under "A failing routing prompt" above, and CONTRIBUTING.md and `evals/README.md` now say so | Docs only |
| I. The lint table row of `verify:skill-mirror` | Reproduced: with 23 skill files and 22 bundle copies it printed `OK` for 22 pairs | The row says what the lint does and which lint fails on that state. The lint is unchanged | Docs only |
| J. Two inaccuracies | The first no longer reproduced: the sentence has said since `26c07fa` that a description edit fails only when a cell or a number moves. The second reproduced: "no row lists it" beside a Law 6 row that links `SKILL.md` | The Law matrix intro says the Law 6 row links the core skill while no skill carries a Law 6 tag | Docs only |
| K. This document | Reproduced: it said four repair commits, left out the `verify:skill-mirror` text change, and its gate 1 named three files | Rewritten in place: the commits are counted with git, the state is described at the head, and the earlier rounds are history | None |

**The path, run on a copy of `365066b`.** `git archive` of the commit into a scratch folder, `node_modules` copied in, `git init` and one commit. The two files were `skills/retry-budget.md` (tier 2, all six keys, a Law 2 tag) and `evals/cases/retry-budget.json` (3 positive and 2 negative prompts).

- Step 2: `node bin/eval-routing.mjs --skill retry-budget` exit 0, `positive 3/3, negative 2/2`. `npm run eval:routing` exit 0, `OK routing: every prompt reaches its skill.`
- Step 3: `npm run fix:counts` exit 0, with 29 `wrote` and `fixed` lines. For `docs/skills.md` it printed `wrote docs/skills.md`, where step 2 of the command set `23 skills and 26 slash commands`, and then `fixed docs/skills.md: "22 skills" -> "23 skills" (3 places)` for the other three sentences. No line of that file stated 22 afterwards.
- Step 4: `npm run verify:all` exit 0. `npm run eval:routing` exit 0. Five test files (`render-readme-assets`, `check-generated-docs`, `catalog`, `check-skill-count-prose`, `skill-routing`): `tests 243`, `fail 0`.
- The change was 22 tracked files and three new ones: the two hand-written files and the bundle copy.
- A second `npm run fix:counts`: exit 0, no `wrote` line, no `fixed` line, no file changed.
- Then the skill was retired on the same copy: its two files deleted and `npm run fix:counts` run once. Exit 0, the README said "ships **22 skills**", `docs/skills.md` said "The 22 skills and 26 slash commands", `npm run verify:all` exit 0, and no file differed from the copy as it was before the skill was added.

The full suite was not run on this copy. It ran on the worktree, under [Gates](#gates).

**Side probes**, each on a copy of the working tree that became `365066b`:

- Before step 3, with the skill file there and no bundle copy: `verify:skill-mirror` exits 0 for 22 pairs and `check-skill-count-prose` exits 1 with 11 claims that do not match 23, as the corrected lint table row says.
- A description that takes a prompt from `gateguard`: as in row H above. Step 2 as it is now written catches it before any table is written.
- The quick probes of A, B, C, F and G, each one edit and one run of the check: every one that passed at `5106d08` now exits 1 with the line the table describes. For C the test shows that `--write` puts the number back.

**Left open by round 3.**

- A stale skill total in any other sentence of the five files `check-skill-count-prose` reads still passes when the file states the right total elsewhere. Only the one sentence of `docs/skills.md` is pinned.
- The near-miss rule can take a real key for a slip when the key is one character from a known one. The line says to add such a key to the lists in `src/lib/catalog.mts`. No key of the live files and none of the loader keys the tests list is caught.
- A path in `backed-by` behind a variable or `~`, or with a brace, is not checked. The clone rule does not see a script run through `npx`, a shell wrapper, or after a node flag that takes a value.
- `verify:all` passes with a failing routing prompt, by the decision above.

## History

The two sections below are kept as they were written at the end of round 1 and of round 2. Their numbers are the ones measured then: 13 pinned counts and 5,328 tests in round 1, 14 and 5,341 in round 2.

### Round 1: the path, run end to end

Run on 2026-12-03 on a plain directory copy of the worktree (no `.git`, its own `git init` and one commit, `node_modules` copied in). Scripts and logs are in the session scratch folder, not in the repository.

The two files: `skills/retry-budget.md`, a tier-2 skill with all six keys and tags for Law 2 and Law 6, and `evals/cases/retry-budget.json` with 3 positive and 2 negative prompts.

`npm run fix:counts`, exit 0. Its `wrote` and `fixed` lines:

```
wrote docs/skills.md
wrote skills/README.md
wrote CONTRIBUTING.md
wrote evals/README.md
wrote docs/skill-use-cases.md
wrote docs/using-this-plugin.md
wrote docs/claude-code.md
wrote docs/landing/index.html
OK generated-docs: 23 skills and 26 commands carry the text their rows print. The 11 generated blocks, the 13 pinned counts and the 2 build outputs match them.
fixed .claude-plugin/marketplace.json: "22 bundled skills" -> "23 bundled skills"
fixed plugins/continuous-improvement/.claude-plugin/plugin.json: "22 bundled skills" -> "23 bundled skills"
fixed package.json: "22 bundled skills" -> "23 bundled skills"
fixed llms.txt: "22 bundled skills" -> "23 bundled skills"
fixed .cloudplugin/marketplace.json: "22 bundled skills" -> "23 bundled skills"
fixed docs/landing/index.html: "22 Bundled skills (stat block)" -> "23 Bundled skills (stat block)"
fixed src/lib/plugin-metadata.mts: "22 bundled skills" -> "23 bundled skills"
fixed README.md: "1 core + 1 featured + 7 tier-1 + 12 tier-2 + 1 always-bundled" -> "1 core + 1 featured + 7 tier-1 + 13 tier-2 + 1 always-bundled"
fixed README.md: "22 skills" -> "23 skills"
fixed README.md: "23rd skill" -> "24th skill"
fixed docs/skills.md: "1 core + 1 featured + 7 tier-1 + 12 tier-2 + 1 always-bundled" -> "1 core + 1 featured + 7 tier-1 + 13 tier-2 + 1 always-bundled" (2 places)
fixed docs/skills.md: "22 skills" -> "23 skills" (4 places)
fixed docs/skills.md: "22-skill catalog" -> "23-skill catalog"
fixed docs/skills.md: "23rd skill" -> "24th skill" (2 places)
fixed docs/skill-use-cases.md: "1 core + 1 featured + 7 tier-1 + 12 tier-2 + 1 always-bundled" -> "1 core + 1 featured + 7 tier-1 + 13 tier-2 + 1 always-bundled"
fixed docs/skill-use-cases.md: "22 skills" -> "23 skills" (2 places)
fixed CONTRIBUTING.md: "22 skills" -> "23 skills"
fixed docs/using-this-plugin.md: "22-skill catalog" -> "23-skill catalog"
```

`npm run verify:all`, exit 0, every lint line `OK`. `npm run eval:routing`, exit 0, last line `OK routing: every prompt reaches its skill.`

`git diff --stat` there listed 20 tracked files, all written by the command:

```
 .claude-plugin/marketplace.json                    |  2 +-
 .cloudplugin/marketplace.json                      |  2 +-
 CONTRIBUTING.md                                    |  6 +++---
 README.md                                          |  2 +-
 docs/claude-code.md                                |  4 ++--
 docs/landing/index.html                            |  6 +++---
 docs/skill-catalog.html                            |  7 ++++---
 docs/skill-use-cases.md                            | 10 ++++++---
 docs/skills.md                                     | 24 ++++++++++++----------
 docs/using-this-plugin.md                          |  4 ++--
 evals/README.md                                    |  2 +-
 lib/plugin-metadata.mjs                            |  2 +-
 llms.txt                                           |  2 +-
 package.json                                       |  2 +-
 .../.claude-plugin/marketplace.json                |  2 +-
 .../.claude-plugin/plugin.json                     |  2 +-
 .../continuous-improvement/lib/plugin-metadata.mjs |  2 +-
 plugins/continuous-improvement/skills/README.md    |  1 +
 skills/README.md                                   |  1 +
 src/lib/plugin-metadata.mts                        |  2 +-
 20 files changed, 47 insertions(+), 38 deletions(-)
```

`git status --short` listed three new paths beside them: the two hand-written files and the bundle copy `plugins/continuous-improvement/skills/retry-budget/`. A new file is not in `git diff --stat`, so CONTRIBUTING.md names the bundle copy as a path to stage. A second `npm run fix:counts` printed no `wrote` and no `fixed` line and left the tree unchanged.

**The test count.** `npm test` in the copy reported `tests 5328` after the skill was added, the same total as before it, and again after two command files were added. A new skill or command does not change the test count the docs state.

**The one failure.** `npm test` after the skill was added: `pass 5307`, `fail 1`. The failing test is `is what this checkout's hooks and tools print now`, in the suite `the demo capture` of `test/render-readme-assets.test.mjs`. The recorded installer dry run says `would write 22 skills` and the installer now prints 23. The message names the fix: `npm run build && node bin/capture-readme-demos.mjs`, then `node bin/render-readme-assets.mjs --write`. After those two commands `npm test` reported `fail 0`. The picture then stated both numbers: the caption is a literal in `src/bin/render-readme-assets.mts` and the README alt text is a second literal. After both were corrected by hand, a build and a second render, `test/render-readme-assets.test.mjs` passed 20 of 20 and the picture stated 23 twice. This test already failed this way before the work. Round 2 closed it: the command now records the run and draws the picture, and both literals are read from the capture.

**Other probes on the copy**, each as CONTRIBUTING.md states it:

- `does` removed: `fix:counts` exit 1, ``skills/retry-budget.md: `does` is missing or empty. Add it to the frontmatter as a `>-` block.`` No table or count written.
- Case file removed: exit 1, `evals/cases/retry-budget.json: missing. Every skill needs a case file with at least 3 positive and 2 negative prompts.`
- `backed-by` naming a file that does not exist: exit 1, the file and the key named.
- `backed-by` naming `scripts/git-state-snapshot.sh`: `fix:counts` exit 0, then `verify:scripts-citation-drift` exit 1 until `scripts/README.md` lists the skill.
- `summary` edited, build only: `verify:skill-count-prose` exit 1, `docs/skills.md: the short skill table differs from the skill files (block generated:skills-by-tier)`, last line names `npm run fix:counts`.
- Step 3 never run for a new skill: `verify:all` exit 1 in a count lint whose last line names `npm run fix:counts`.
- Two command files added (one with `law: "5"`): `fix:counts` wrote the list, the matrix and the counts, `verify:all` exit 0, `npm test` `fail 0`. New paths: the two files and their bundle copies under `plugins/continuous-improvement/commands/`.
- Everything committed in the copy: `npm run verify:generated` exit 0.

### Round 2: the dry-run picture is inside the command

Run on 2026-12-03. Code and tests are commit `0241455`. The docs, this section among them, are the commit after it.

**What it closes.** After the two hand-written files, `npm run fix:counts` alone now leaves `npm run verify:all`, `npm run eval:routing` and `npm test` passing. No capture command is run by hand and no literal is corrected.

**What changed.**

- `fix:counts` runs `node bin/capture-readme-demos.mjs` and `node bin/render-readme-assets.mjs --write` after the count writers. Both write only the files that changed and print one `wrote <file>` line per file. On a tree that is current each prints one `OK` line.
- The caption of the dry-run picture reads its skill count from the captured line `would write N skills` (`dryRunSkillCount` in `src/bin/render-readme-assets.mts`). When the capture holds no such line the renderer throws, names the capture command, and writes no file.
- The alt text of the picture in `README.md` states the same count in the same words, `N skills it would write`. It is a fourteenth entry of `PINS` in `src/bin/check-generated-docs.mts`, so `verify:all` checks it against the capture, and `--write` sets it from the capture on disk. The renderer's `--write` sets it too, from the capture it has just drawn. Both call the same function for the number.
- `check-generated-docs` reports a capture that is missing, is not JSON or holds no such line, as one line that names the capture command.
- `check-skill-count-prose` no longer reads a skill total inside an HTML tag as the file stating that total.

**Two deviations from the design that was asked for.**

1. The capture and the renderer are not the last two steps. They run after the count writers and before the closing build. An existing test, `fix:counts — the npm script > builds first, writes the generated tables before the counts, and builds last`, requires the build to be the last step, and the rule for this work was to weaken no test. The capture reads nothing the closing build changes: that build only carries the new "N bundled skills" description into `lib/plugin-metadata.mjs` and the manifests, and no captured run prints it. The proof is the second run below, which records the demos after the closing build and writes nothing.
2. The prose lint changed, which was not in the brief. Without the change the new automation could hide a stale sentence. A contributor who follows the message of the failing capture test (record, then draw) before running `fix:counts` gets the new total in the README's alt text first. `check-skill-count-prose --write` skipped a file that already stated the new total anywhere, so every `22 skills` sentence of the README stayed and the lint passed. Probe B below shows the fixed behaviour.

**Cost.** On this host, a Windows laptop, three runs each on an unchanged tree: the old chain took 10.9 to 12.1 seconds and the new one 14.9 to 16.3 seconds, with one run of 21.8 seconds while other sessions were busy. Alone, the capture took 3.4 seconds and the renderer 0.3 seconds.

**The path, run on a copy.** `git archive` of commit `0241455` into a scratch folder, `node_modules` copied in, `git init` and one commit. The two files were `skills/retry-budget.md` (tier 2, all six keys, a Law 2 tag) and `evals/cases/retry-budget.json` (3 positive and 2 negative prompts). Then one command, `npm run fix:counts`, and nothing else:

- Exit 0. 29 `wrote` and `fixed` lines: the 26 of the earlier run above, then `wrote demo/captures/demos.json`, `wrote assets/readme/demo-install-dry-run.svg` and `wrote README.md`.
- `git diff --stat`: 22 tracked files, the 20 of the earlier run plus `assets/readme/demo-install-dry-run.svg` and `demo/captures/demos.json`. `README.md` was already among the 20, and now carries the alt-text count too. New paths: the two hand-written files and the bundle copy.
- `npm run verify:all`: exit 0. `npm run eval:routing`: exit 0, `OK routing: every prompt reaches its skill.`
- A second `npm run fix:counts`: exit 0, no `wrote` line, no `fixed` line, and the hash of every file in the tree unchanged.
- `npm test`: `tests 5341`, `pass 5321`, `fail 0`, `skipped 20` on the second run of the suite. `the demo capture > is what this checkout's hooks and tools print now` passed in both runs.

The first run of the suite on that copy reported `fail 3`. None of the three is in a file this work touches, and each file passed when run alone:

| Test | File | What failed | Alone |
|---|---|---|---|
| `completes within 2000ms` | `test/hook.test.mjs` | Took 2,616 ms. The same test failed on a copy of the commit before this work (3,130 ms) | Failed 2 of 2 on this copy straight after the suite, then passed 3 of 3 on this copy and on the copy of the commit before this work, run in turn |
| `completes a single invocation in under 500ms (Windows budget)` | `test/observe.test.mjs` | Took 668 ms. The same test failed on the copy of the commit before this work (560 ms) | Passed 2 of 2 |
| `emits NDJSON responses on stdout (not LSP Content-Length framing)` | `test/mcp-server.test.mjs` | The test gives the server 600 ms to answer and it had printed nothing by then | Passed 2 of 2 |

The host was short of memory during these runs: other sessions held about 700 `node` processes and under 10 GB of commit was free. The suite on the copy of the commit before this work, with no change at all, reported `tests 5328`, `fail 2` in the same hour.

**Three more probes**, each on its own copy of the working tree taken before the code commit, with the code that became `0241455`:

- A. Build only. With the skill added and only `npm run build` run, `node --test test/render-readme-assets.test.mjs` fails one test, the capture test. With `does` removed from the skill, `npm run fix:counts` exits 1, names the file and the key, prints no `wrote` or `fixed` line, and leaves the capture, the picture and the README as they were. With the key back it exits 0 and the test file passes 27 of 27.
- B. The two picture commands by hand first. After `npm run build`, `node bin/capture-readme-demos.mjs` and `node bin/render-readme-assets.mjs --write`, the README's alt text says 23 and its sentence still says 22. `node bin/check-skill-count-prose.mjs` exits 1 on the README. `npm run fix:counts` then prints `fixed README.md: "22 skills" -> "23 skills"`, `verify:all` exits 0, and a second run writes nothing.
- C. A version bump. After `npm version 3.28.1 --no-git-tag-version`, `npm run fix:counts` writes `demo/captures/demos.json` and `assets/readme/demo-install-dry-run.svg`, the capture states 3.28.1, and `test/render-readme-assets.test.mjs` passes. A release can use the command for its capture step. The landing-page markers are still set by hand.

**Gates on the worktree**, before the code commit: `npm run build` exit 0 with only the intended files changed. `npm run verify:all` exit 0, with `OK generated-docs: 22 skills and 26 commands carry the text their rows print. The 11 generated blocks, the 14 pinned counts and the 2 build outputs match them.` `npm test`: `tests 5341`, `pass 5321`, `fail 0`, `skipped 20`, on the second run. The first run had 6 failures, all a child process that the host could not start or keep: three exited with `VirtualAlloc failed` and three `bash` spawns timed out, in `agent-matrix`, `agent-write-tools`, `config-guard` and `hook`, and each of the four files passed alone. `node bin/check-test-count.mjs --actual-from <log>`: `OK test-count: all 3 claim(s) state 5341 tests, matching each other and the actual run.` `npm run eval:routing`: `OK routing: every prompt reaches its skill.` The work added 13 tests.

**Left open by round 2.**

- In the passing second run on the worktree, the runner listed one suite of `test/mcp-server-roots.test.mjs` under "failing tests" with `fail 0` and exit 0: its `after` hook could not remove a temp folder (`EPERM`). The file is not part of this work and passed alone.
- The message of the capture test still names the two picture commands. It is right, and `npm run fix:counts` is the shorter fix. The test was left as it is on purpose.
- A capture that is missing or broken stops `fix:counts` at its second step, with the capture command named, though a later step of the same command would record it. It is a state no step of the add-a-skill path produces.

## What is still by hand

For the owner. None of these is done in this work. CONTRIBUTING.md lists the same under "What is not automated".

1. **The two source files.** `skills/<name>.md` with its keys, and `evals/cases/<name>.json`. No lint checks that `summary`, `does` or `backed-by` say what the skill and the code do, or that a Law tag fits.
2. **The words around the pictures.** The caption and the alt text of each README picture are hand-written. One number in them is read from the recording, the skill count of the dry-run picture. Any other number is corrected by hand.
3. **The npm installer's command list.** `COMMAND_FILES` in `src/bin/install.mts` is by hand, and so are the sentences that say "10 commands" in `docs/commands.md`, `docs/claude-code.md` and the landing page.
4. **Editorial tables.** `docs/skill-use-cases.md` (a generated row covers a new skill until someone writes one), the README job table, the habit tables in `docs/using-this-plugin.md` and the ported-skills table in `skills/README.md`. One sentence of `docs/skill-use-cases.md` follows a tag by hand: under "Iterate at scale (Law 6)" it says no bundled skill covers the step, which a skill tagged Law 6 makes untrue.
5. **Rename and retirement.** There is no one command. CONTRIBUTING.md lists the files such a change touches. Retiring the probe skill in round 3 took the deletion of its two files and one `npm run fix:counts`, but that skill was named in no other file.
6. **The "Cited by" cell in `scripts/README.md`** for a skill whose `backed-by` names a script. `verify:scripts-citation-drift` fails until it is written.
7. **Numbers on the landing page.** The four version markers in `docs/landing/index.html` at a release, and the test count in its two spots when a change adds tests. `verify:landing-version` checks the markers, and CI checks the test count against the run.
8. **The comparison was not rerun.** The reviewers' ask is built. Its effect on their pick is not measured.
9. **`main`.** The branch holds `origin/main` at `928978f` through a second merge, made on 2026-12-03 before the pull request was opened. It was not rebased.

## Logged follow-ups

Defects and loose ends found on the way and left alone, because they are outside this change.

- **One stale skill total among several passes.** `verify:skill-count-prose` asks each file to state the right total once. A sentence set to another total by hand passes when the file states the right one elsewhere, and `fix:counts` leaves it. Round 3 closed this for one sentence, `N skills and M slash commands` in `docs/skills.md`. The add path does not produce the state, since it moves every occurrence together.
- **`verify:all` passes with a failing routing prompt.** Decided in round 3, with the reasons under [What the branch does now](#what-the-branch-does-now). If it is ever reversed, the fixture of `src/test/check-generated-docs.test.mts` needs descriptions that route.
- **`HOOK_BY_SKILL` badges.** `docs/skill-catalog.html` shows a `hook` badge for `recall`, `verification-loop`, `goal-monitor` and `skill-distillation`. `docs/skills.md` says their hooks are off by default or only log. The `backed-by` text was written by hand for this reason and is not derived from that map.
- **A stale docstring** in `src/bin/check-skill-count.mts`: the failure text says the count comes from `*.md` files under `skills/`. The code counts directories in the built bundle.
- **Hard-coded skill names** in the bundle README text of `src/bin/generate-plugin-manifests.mts`. A retirement of one of them leaves stale text.
- **Wording of two problem lines of `check-generated-docs`.** "the routing numbers differs" and "the rows for ... differs" put a singular verb after a plural subject. The marker wording and the Fix line for a case file, logged here before, were fixed in round 3.
- **Context cost of the new keys.** The three keys are part of each skill file an agent loads. The added characters were not counted against a budget.
- **A capture that is missing or broken stops `fix:counts` at its second step**, with the capture command named, though a later step of the same command would record it. Round 4 found that a wrong `name` produced that state, and closed that route. A recording deleted or edited by hand still stops the command there.
- **`fix:counts` does not stop on a wrong `tier` or a missing Law tag.** `verify:all` fails on both and names the file. `validateSkills` could reuse `normalizeTier` and `descriptionHasLawTag` to stop the command first. Three fixture descriptions of one existing test would then need a Law tag.
- **The installer's reader takes `>-` for the description of a block.** It reads only the key's own line and asks that the line holds something, so a description written as `description: >-` with the text on the next lines is accepted, as in `skills/ship.md`. The tables and the ranker read the text of the block through another parser. The command rule of round 5 follows the installer's reader, so a block passes there too, and a key with nothing after it on its line fails in both.
- **A Law tag is read from its words, not from what the author meant.** "all 7 Laws" with a numbered Law outside a `Guidance for` or `Enforces` sentence gives an All 7 skill, and no lint reports it. CONTRIBUTING.md says to read the Law cell after `npm run fix:counts`.
- **The ranker scores the words of the Law sentence.** The description template ends with the Law's name, so "Reflect After Every Session" gives a Law 5 skill a score on any prompt that says "session". The round-5 checker met this on a negative prompt. Leaving the Law sentence out of the ranked text would move the rank-1 rate and was not measured.
- **No rule asks that a negative prompt reach its owner.** `evals/README.md` now says to replace a failing negative prompt whose owner is outside the top three. A check at the time the case file is written would say it sooner. On the shipped files it would name 1 of the 61 negative prompts.
- **The Law 6 sentence of `docs/skill-use-cases.md`** is hand-written and no lint reads it. CONTRIBUTING.md names it.
- **The picture files are outside `verify:all`.** A count edited by hand in the caption of the dry-run picture passes `verify:all` and fails `npm test`.
- **The message of the capture test** still names the two picture commands. It is right, and `npm run fix:counts` is the shorter fix. The test was left as it is on purpose.
- **`fix:counts` is about four seconds slower** since round 2, because the capture starts about 30 node processes on every run.
- **The release checklist in CONTRIBUTING.md** (the short version) does not mention the capture step. `docs/RELEASING.md` does, and says `fix:counts` covers it.
- **Two Windows teardown races in files this work does not touch.** In round 2 the runner once listed a suite of `test/mcp-server-roots.test.mjs` under failing tests with `fail 0`, because its `after` hook could not remove a temp folder (`EPERM`), and `ends the whole process tree of a probe that times out` in `test/agent-doctor.test.mjs` failed once. Both files passed alone.
- **Time-budget tests under load.** `completes within 2000ms` (`test/hook.test.mjs`) and `completes a single invocation in under 500ms` (`test/observe.test.mjs`) fail on this host when other sessions are busy, on the commit before this work as well. `emits NDJSON responses on stdout` (`test/mcp-server.test.mjs`), which gives the server 600 ms to answer, failed the same way in round 2 and in the first suite run of round 5.
