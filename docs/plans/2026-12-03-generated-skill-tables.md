# Generated skill tables: adding a skill is two hand-written files and one command

- Date: 2026-12-03
- Status: built on `feat/generated-skill-tables`, not merged. It is round 6 of [2026-11-30-gauntlet-reference-bar.md](2026-11-30-gauntlet-reference-bar.md), which sets the gates for its merge. The branch started from `402f5a5` and has `main` merged in twice. `git rev-list --count --first-parent origin/main..HEAD` gives the number of its own commits. [The commits](#the-commits)
- Contributor text: [CONTRIBUTING.md](../../CONTRIBUTING.md#evolution--adding-a-new-skill). It holds the rule for each key and each step in full. This plan says what was built and why.
- The log of the passes, with every probe and its output: [2026-12-03-generated-skill-tables.log.md](2026-12-03-generated-skill-tables.log.md). A "pass" or "round" there is a checker's findings on this branch and the commits that answer them. All five are inside round 6 of the gauntlet plan, whose own rounds 1 to 5 are something else.
- Open: the owner's decision under [Design decision](#design-decision-and-the-alternatives). The pull request stays a draft until it is answered.
- Words: "the check" is the program `check-generated-docs`. A "reviewer" is an agent that did not write a commit and tries to break it. A "pass" is one reviewer's findings on this branch with the commits that answer them: pass 1 is the five planned commits and their five repairs, and the commits table calls passes 2 to 5 "round 2" to "round 5". "Gauntlet round" always means the other plan.

## Goal

This repository was compared blind against three other skill repositories by 74 reviewers, each playing a team lead who picks a standard for eight engineers. Against one of the three it lost 20 times out of 20. The reviewers gave this repository evidence and honesty, and gave the other one coherence and maintainability. Asked for the smallest change that would reverse their pick, 15 of those 20 named the same thing: make adding or editing a skill a two-file change, `skills/<name>.md` plus `evals/cases/<name>.json`, and generate every skill table and every stated count from the files on disk, so the hand-maintained tables and count sentences go away.

The defect, apart from what reviewers said: before this work the add-a-skill section of CONTRIBUTING.md had seven steps. One of them was hand work that no lint asked for: a row in two tables of `docs/skills.md`, a row in `skills/README.md`, a row in the Law Coverage Matrix, and three count sentences that no lint read.

The reviewers were models, and the other repository is called addy in the gauntlet plan. This work is not built on the expectation that their pick moves: three changes they named before were built and none moved it. One comparison is run again in round 6 of the gauntlet plan, and it gates nothing.

## What the branch does now

This is the state at the head of the branch. The passes that led to it are in [the log](2026-12-03-generated-skill-tables.log.md).

**The path.** Four steps, as CONTRIBUTING.md numbers them:

1. Write `skills/<name>.md`.
2. Write `evals/cases/<name>.json`, and check the description with `node bin/eval-routing.mjs --skill <name>` and `npm run eval:routing`.
3. Run `npm run fix:counts`.
4. Run the three checks: `npm run verify:all`, `npm run eval:routing` and `npm test`. Then commit.

After step 3 the three checks pass, and no table row, count, capture or picture is edited by hand. The commit is larger than two files, because generated text is committed: for one new skill it is 22 tracked files and three new paths. There are two exceptions, both in CONTRIBUTING.md. A skill whose `backed-by` names a file under `scripts/` adds its name by hand to that script's "Cited by" cell in `scripts/README.md`, and `verify:all` fails until it does. A skill tagged Law 6 makes one hand-written sentence of `docs/skill-use-cases.md` untrue, and no lint reads it.

**The case file.** `evals/cases/<name>.json` holds at least 3 positive prompts, which should load the skill, and at least 2 negative prompts, each naming the other bundled skill it belongs to as its `owner`. `fix:counts` stops when the file is missing or breaks a rule. The format is in `evals/README.md`.

**Keys.** The check and the tables read six keys of a skill file. The check knows four more that agents' loaders read and leaves them alone (`origin`, `argument-hint`, `user-invocable`, `disable-model-invocation`). Three were there before: `name`, `tier` and `description`. Three are new and carry the text the table rows print: `summary` (required, at most 160 characters), `does` (required, no limit) and `backed-by` (optional, left out when no code backs the skill). The three new keys are written as `>-` blocks, with no `|`, no second person and no relative link. Each command file carries `summary` (at most 62 characters), `group` (one of memory, git, planning, orchestration, reference) and the optional `needs` (`mcp` or `clone`) and `law`. No `description` changed. The keys ship inside the files, so every agent's copy of a skill holds them. Keys a loader does not know (`tier`, `origin`) and a `>-` block (`skills/ship.md`) already ship to every agent this package installs for. No agent's loader was run against the new keys.

**The bin.** `bin/check-generated-docs.mjs` (source `src/bin/check-generated-docs.mts`, rules in `src/lib/catalog.mts`, renderers in `src/lib/catalog-render.mts`, the rewriting of a pinned count in `src/lib/count-pins.mts`). It checks the keys, renders the blocks, derives the counts, and compares. With `--write` it writes the blocks and counts.

**The rules on the keys.** Beside the form of each key (a `>-` block, no `|`, no second person, no relative link, the length limits, and in `description` a sentence that starts "Use when", which the tables print up to its first full stop, so the check fails when that full stop falls inside an abbreviation, a bracket or a file name and cuts the sentence), the check fails on:

- a `name` that is missing, is not the file name without `.md` (`continuous-improvement` for the root `SKILL.md`), or holds anything but lowercase letters, digits and single hyphens, or more than 64 characters. The rule holds for skill files and command files. The installer refuses a whole package for one such file, and the check reads the name with the installer's own reader, exported from `src/lib/skill-export.mts`. Two files cannot both carry one name, so a copied skill file that kept the other skill's name fails.
- a key that is a near miss of a known key: another letter case, an underscore for the hyphen, or one slip (`backed_by`, `Needs`, `sumary`, `backed-bye`, `dose`). It names the file, the key and the key it probably meant. A key that is no near miss is left alone, because agents' loaders read keys of their own. The known keys are `SKILL_KEYS` and `COMMAND_KEYS` in `src/lib/catalog.mts`.
- a path under `hooks/`, `scripts/`, `bin/` or `lib/` that `backed-by` names in backticks and that is not there. A path that is one word of a backticked command is read (`node bin/x.mjs --write`), and a glob must match at least one file.
- a `law` key that is not digits from 1 to 7 joined by " + ", or that names one Law twice.
- a command whose body runs `node bin/<script>.mjs`, with or without flags before the path, for a script the plugin bundle does not ship, and that does not say `needs: clone`.
- a command file with no `description`, with an empty one, or with one written as plain text on the line after the key (a `>-` block is not caught: the installer's reader accepts one). The installer refuses a whole package for one such file, and the check reads the line with the installer's own reader, `frontmatterDescriptionOf` in `src/lib/skill-export.mts`. A skill file has no rule of its own for this: without a description on that line it fails on the "Use when" sentence.

Two rules of a skill file are not read here: `tier` and the Law tag. `verify:skill-tiers` and `verify:skill-law-tag` check them inside `verify:all`. `npm run fix:counts` exits 0 and writes with either wrong, and CONTRIBUTING.md says so.

**How a Law tag is read.** `lawsOf` in `src/lib/skill-catalog.mts` gives the Laws the tables and the matrix print. The Laws are the seven rules of the core skill, `SKILL.md`. The order: the words "all 7 Laws" make a skill an All 7 skill; then "Law activator", which the tables print as "activator"; then the short form `Law N + M`, which gives exactly those two Laws; and otherwise every `Law N` in the description counts. A command file can state its Laws in a `law` key instead, and the description is read only when it has none. Since round 5 there is one exception to the first rule: a description that says `Guidance for Law N` or `Enforces Law N`, and does not say `Guidance for all 7 Laws` or `Enforces all 7 Laws`, is tagged with its numbered Laws, and "all 7 Laws" elsewhere in it is not the tag. CONTRIBUTING.md states the order under the Law tag rule. No lint reads which tag the author meant.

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

Not pinned: the number of commands the npm installer copies (`COMMAND_FILES` in `src/bin/install.mts`, stated as "10 commands" in three docs). It is a different number from the count of slash commands and is kept by hand.

**The fix:counts chain.** `npm run fix:counts` is: build, `check-generated-docs --write`, `check-skill-count --write`, `check-skill-count-prose --write`, `check-command-count --write`, `capture-readme-demos`, `render-readme-assets --write`, build. Its name did not change, and the three older writers run in the order they ran before.

**The dry-run picture.** The command records the README's demo runs again and draws the pictures, each writing only the files that changed. The caption of the dry-run picture and its alt text in `README.md` take the skill count from the recorded line `would write N skills`. The renderer stops with an error when the recording holds no such line. The capture step never writes an installer dry run that did not exit 0: it prints one `FAIL readme-demos` line with what the installer printed, leaves the recording as it was, and exits 1.

**The chained lint.** `verify:skill-count-prose` runs `check-skill-count-prose` and then `check-generated-docs`. The `verify:all` chain has the same entries in the same order, and is still 20 invariants plus typecheck. The check also fails when `docs/skill-catalog.html` or the bundled skills README differs from its render.

**What a failing run prints.** One line per problem, then the lines that say what fixes the kinds of problem listed: a frontmatter key is corrected by hand in its skill or command file, a case file is written by hand, a lost marker pair is put back by hand, and a stale block or count is written again by `npm run fix:counts`. When something needs a person, the last line says the command repairs none of it and names the command as the step after.

**Changes to the older lints.**

- `check-skill-count-prose` no longer takes a skill total stated only inside an HTML tag, such as the alt text of a picture, for the file stating the total. Its `--write` rewrites the old total in every sentence of a file, also when one sentence already states the new total.
- `verify:skill-mirror` prints the same findings as before. Its closing text changed in `da7a654`: it now says the build writes the bundle copy from the source file, and names `npm run fix:counts` as the command to run.
- The last stderr line of `check-skill-count`, `check-skill-count-prose` and `check-command-count` still names `npm run fix:counts`, as their tests pin.

**The routing eval.** `npm run eval:routing` ranks every skill's name and description against each prompt in the case files by shared words. No model is involved. A positive prompt passes when its skill is in the top three. A negative prompt passes when the skill does not outrank the prompt's owner. The floor is a separate rule: 72% of the positive prompts must rank their skill first.

**A failing routing prompt.** `check-generated-docs` writes the number of failing prompts into `evals/README.md` and compares it. It does not fail on one, so `npm run verify:all` passes with a line that says "1 prompt failing". `npm run eval:routing` exits 1 on a failing prompt, and so does the test suite (`skill routing: this repository` in `test/skill-routing.test.mjs`), which CI runs on every pull request. A failure in check mode only was not built because of what it costs in tests: the fixture the check's own tests are built on, set up about 50 times in `src/test/check-generated-docs.test.mts`, has two skills with one description and 4 failing prompts. Step 2 of the path runs the full eval before the tables are written.

**A rank-1 rate below the floor.** `npm run eval:routing` can fail with every prompt passing, because a prompt passes inside the top three and the floor counts first places. The run then says how many prompts the floor needs and lists every positive prompt whose skill is not first, with the skill that is. A new skill's prompts are added to the total, so a skill that is first on few of its own prompts lowers the rate.

**The contributor text.** CONTRIBUTING.md has a four-step path for a skill, a three-step path for a slash command, the rules of the keys, the blocks and pins by file, and the list of what is still by hand.

## The commits

From `git log --first-parent 402f5a5..3379d5f`, oldest first. "Planned" is one of the five commits of the design, "repair" answers the checker of that commit, and "round N" answers pass N. Later commits change only this plan, its two logs and wording in CONTRIBUTING.md.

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
| `49adfb9` | round 5 | CONTRIBUTING.md, the changelog, `evals/README.md` and this document follow round 5 |
| `efa6cfd` | after round 5 | Three wording fixes from the last independent probe, which passed on `49adfb9` with no blocking item: the hand edit a script-backed skill needs, what the description check does not catch, and what to do about a time-budget test under load |
| `3379d5f` | merge | `main` at `928978f` merged in (three docs-only pull requests) |
| `444226c` | review | This plan states its merge gates and its design decision, the pass logs move to a sibling file, and CONTRIBUTING.md covers two skill changes at once, retiring a skill and the full Law tag order. No code |

## Merge gates

The gates are set in round 6 of the [gauntlet plan](2026-11-30-gauntlet-reference-bar.md). The candidate is the head of pull request #396, `444226c` when this was written. The contributor path ran on `3379d5f`, and the two commits since change no code: this plan, its two logs, and sections of CONTRIBUTING.md. `npm run verify:all` and CI ran on `444226c`.

| Gate | Check | Result |
|---|---|---|
| The contributor path | An agent that did not build the branch, in a clean clone after `npm ci`, writes a tier-2 skill with the five required keys and its case file, runs `npm run fix:counts`, then `npm run verify:all`, `npm run eval:routing` and `npm test`. The skill's `backed-by` names a hook or a bin file, not a script: a script-backed skill has one documented hand edit, which is not this gate | **Met** on `3379d5f`: a fresh clone, `npm ci`, two files, `npm run fix:counts`, then all three checks green on the first run (`npm test`: 5,372 tests, 0 failures) with no other hand edit and no other writing command. Retiring the skill returned the tree to clean. The run is in the review log. Two readings of the gate's words were made and are the owner's to accept: the agent ran the two read-only eval commands step 2 names, and its skill did not cite a script |
| Skill files unchanged where reviewers read them | `git diff origin/main -- SKILL.md skills/`, leaving out `skills/README.md` | **Met**: 0 removed lines, 0 changed `description:` lines, and every added line is a `summary`, `does` or `backed-by` key or its indented text |
| No new step for a contributor | The `verify:all` chain keeps 20 entries and `npm run verify:invariant-count` passes | **Met**: 20 entries, `OK invariant-count`. The new checker runs under the existing `verify:skill-count-prose` entry. That placement exists to keep the count at 20, and for no other reason |
| This plan is reviewed | Four isolated reviewers read it cold. Whether to delete tables in favour of the catalogue the build already renders is one of the questions they raised | **Pending** the owner's answer under "Design decision" below. Two rounds, log in [2026-12-03-generated-skill-tables.review.md](2026-12-03-generated-skill-tables.review.md) |
| G1 | `npm run verify:all` | **Met** on `444226c`: exit 0, 22 OK lines (the 20 entries, plus the second line each of the chained check and `scripts-citation-drift`) |
| G2 | The suite, read by the gauntlet plan's rule: CI on Linux decides, and on this host a time-budget failure counts as passing when its file passes alone | **Met**: 11 of 11 checks passed on pull request #396 at `444226c`. The clean clone ran the suite with 0 failures of 5,372. One run on the loaded development host had 1 failure, `completes within 2000ms` at 2,002.8 ms in `test/hook.test.mjs`, which passes alone (15 of 15) and which the branch does not touch |
| G3 | The first-screen tests | **Met**: part of the suite, no failure |
| G4 | Every number the change adds to a doc is written by a command | **Met** for the tables and counts: `npm run fix:counts` on `444226c` prints no `wrote` and no `fixed` line. The numbers in this plan and its log are from the runs they describe |

Also on `3379d5f`: `npm run eval:routing` prints `OK routing: every prompt reaches its skill.`, and `node bin/check-test-count.mjs --actual-from <log>` prints `OK test-count: all 3 claim(s) state 5372 tests`.

## Design decision and the alternatives

**What the reviewers asked for** was that the hand-kept tables and count sentences "go away". There are two ways to make hand work go away: generate the text, or delete it. This branch generates all of it. A review of this plan found that the choice was never written down, and that deleting was never weighed table by table.

**How the design was chosen.** Three designs were drafted and judged against five criteria before any code: the claim is literally true, no reader loses information, staleness fails in `verify:all`, size and risk, and frontmatter that is safe for an agent to load.

| Design | What it did | Why it lost or won |
|---|---|---|
| Keys in the skill file, marker blocks in the docs (built) | Each skill file carries the text of its rows. `fix:counts` writes the blocks and counts, and a checker chained into an existing lint compares them | Won: the only one with no hand row left on the path and every table keeping its columns |
| Fewer keys, shorter tables | No `summary` key. The short table prints the first sentence of `does` and of `backed-by`, and a link replaces the "when it pays off" column | Lost on reader loss: cells of about 250 characters, three "Backed by" cells that stop saying the hook is off by default, and the Law matrix split in two |
| Inline count tokens and a renamed command | Much the same coverage, with a comment token around every number and `fix:counts` renamed | Lost on risk: three existing tests pin the command's name, and the tokens put noise in seven docs |

**What was not weighed then, and is now.**

| Alternative | What it would remove | What a reader would lose | Cheaper before the merge? |
|---|---|---|---|
| Delete the short table of `docs/skills.md` | One block. Not the `summary` key by itself: the generated row of the spine table in `docs/skill-use-cases.md` prints it too, and would need the first sentence of `does` | The one-screen list by tier with a line for each skill. The full table below it has the same skills with longer text | Yes if `summary` goes with it: the key is in 22 shipped files |
| Replace the four tier tables of `skills/README.md` with a link to `docs/skills.md` | Four blocks and one renderer | The index a person sees when they open the `skills/` folder | No |
| Link to `docs/skill-catalog.html` and delete both tables of `docs/skills.md` | `summary`, `does`, `backed-by` and most of the key rules | The catalogue prints each skill's name, tier, a badge and its whole description. It does not print what the code behind a skill does or that a hook is off by default, and an HTML file does not render on GitHub | Yes |
| Keep the row text in the case file, `evals/cases/<name>.json`, not in the skill file | The three keys from the 22 skill files an agent loads: 8,514 characters, 387 a file on average, 2.8% of their text. Also the rule against the second person, which exists because the agent reads the skill file. Still two hand-written files | Nothing. The cost is that a skill's row no longer sits beside the skill, and the case file holds two kinds of thing | Yes: it is the one change that touches every shipped skill file |
| Keep the row text in a sidecar file | The same | Nothing | Rejected: a third hand-written file |
| Print the short cell from the description (`summarize` in `src/lib/skill-catalog.mts`) | The `summary` key | `summarize` strips only the Law sentence, so the cell is the whole description, about 250 characters where the hand-written line is under 160 | Yes |
| Keep the hand-written rows and add a lint that fails when a skill has no row, and pin the three unread counts | Almost all of this branch: about 2,100 lines of source and 3,900 of tests | Nothing. A contributor still writes four rows by hand, and `verify:all` names the one that is missing. The `scripts/README.md` "Cited by" cell already works this way | Yes: it replaces the branch |
| Drop the routing numbers from `evals/README.md` | One block and its renderer, and the state where `verify:all` passes while printing "1 prompt failing". The eval call stays: it is also what stops `fix:counts` on a missing or broken case file | One sentence of numbers that `npm run eval:routing` prints anyway | No |
| Take the skill count out of the dry-run picture's caption and alt text, and compare the recording without it | The capture and render steps of `fix:counts` (about four seconds a run), the fourteenth pin, and the stop that guards the recording | The picture would not say how many skills. The demo test would stop checking that one number | No |

**Decision for the owner.** Three ways to go, and the reviewers did not agree with the lead's first recommendation.

1. **Merge as built.** Every gate is met but the review. The simplifications follow as their own changes. Cost: 22 shipped skill files gain keys that a follow-up may move or remove, and the repository carries about 2,100 more lines of source.
2. **Settle where the row text lives, then merge.** Move `summary`, `does` and `backed-by` from the skill files to the case files, or drop `summary`, before anything ships. One more build pass and the gates again. Everything else in the table can follow.
3. **Replace the branch with the small lint.** Keep the hand rows, fail on a missing one, pin the three counts. Least code to carry. It does not make adding a skill two files.

The lead recommends 1. The built design works, is tested and is green, the keys are harmless to an agent that loads them, and skills are added rarely, so a further pass on contributor tooling buys little against the adoption work the owner has just chosen. The case for 2 is the reviewers': it is the only change that is cheaper before the merge than after. The case for 3 is this repository's own rule to take the boring approach first, which the lead did not apply when scoping the build.

## What the review proposed and is not done

Each is a real simplification or a defect of the design. None is needed for the gates, and each is cheaper as its own change than folded into this one.

- **One table of pinned counts.** Four programs now own count strings (`check-skill-count`, `check-skill-count-prose`, `check-command-count` and the pins of `check-generated-docs`), with two derivations of the skill count and two rules (pin the string, or "the file states it once"). The overlap caused two defects during this work. `PINS` and `rewritePin` could hold every count.
- **A `law` key for skills.** Commands take an explicit `law` key and fall back to the description. Skills read the Law from the description's words by a precedence that grew a special case in pass 5. An optional `law` key on a skill would replace the special case.
- **Stop `fix:counts` on a wrong `tier` or a missing Law tag.** Today the command exits 0 and `verify:all` then fails. `validateSkills` can call the two lints' predicates. Three fixture descriptions need a Law tag first.
- **Call the installer's parser** from the validators, where two rules and two parity tests mirror it key by key.
- **The glob and command-word reading of `backed-by`** serves no shipped skill. Plain paths and folders would do.
- **Two sources for what backs a skill.** `backed-by` is the author's sentence, checked only for paths that exist. The badge in `docs/skill-catalog.html` comes from `HOOK_BY_SKILL` and the shipped files. They disagree on four skills, where the badge says `hook` and the sentence says the hook is off by default or only logs. `docs/skills.md` tells the reader which to trust: the sentence. This mismatch is older than the branch, which moved the hand-written cells into the skill files without changing them.
- **The checker's place in the chain.** It sits under `verify:skill-count-prose` only to keep the count of invariants at 20. Once the gauntlet's reviewer target has closed, it can be its own entry with a name that says what it does.

## What is still by hand

For the owner. None of these is done in this work. CONTRIBUTING.md lists the same under "What is not automated".

1. **The two source files.** `skills/<name>.md` with its keys, and `evals/cases/<name>.json`. No lint checks that `summary`, `does` or `backed-by` say what the skill and the code do, or that a Law tag fits.
2. **The words around the pictures.** The caption and the alt text of each README picture are hand-written. One number in them is read from the recording, the skill count of the dry-run picture. Any other number is corrected by hand.
3. **The npm installer's command list.** `COMMAND_FILES` in `src/bin/install.mts` is by hand, and so are the sentences that say "10 commands" in `docs/commands.md`, `docs/claude-code.md` and the landing page.
4. **Editorial tables.** `docs/skill-use-cases.md` (a generated row covers a new skill until someone writes one), the README job table, the habit tables in `docs/using-this-plugin.md` and the ported-skills table in `skills/README.md`. One sentence of `docs/skill-use-cases.md` follows a tag by hand: under "Iterate at scale (Law 6)" it says no bundled skill covers the step, which a skill tagged Law 6 makes untrue.
5. **Rename and retirement.** There is no one command. CONTRIBUTING.md lists the files such a change touches. Retiring the probe skill in round 3 took the deletion of its two files and one `npm run fix:counts`, but that skill was named in no other file.
6. **The "Cited by" cell in `scripts/README.md`** for a skill whose `backed-by` names a script. `verify:scripts-citation-drift` fails until it is written.
7. **Numbers on the landing page.** The four version markers in `docs/landing/index.html` at a release, and the test count in its two spots when a change adds tests. `verify:landing-version` checks the markers, and CI checks the test count against the run.
8. **Two skill changes at once.** Generated tables and counts are committed, so two pull requests that each add a skill rewrite the same strings. CONTRIBUTING.md says what to do after merging `main`: take either side of a conflict in generated text, commit the merge, run `npm run fix:counts`, then run `npm run eval:routing`, because two descriptions that each passed alone can together push another skill's prompt out of the top three. Tried with two skills merged in turn, in the review log. This rests on a repository setting: a pull request must be up to date with `main` before it merges. With that setting off, two such pull requests merge cleanly and `main` states 23 with 24 skills, which `verify:skill-count` then fails in the push run on `main`.
9. **Backing out.** Reverting the squash commit restores the hand tables. A skill added after the merge would then need its rows and counts written by hand. Nothing outside this repository reads the new keys.
10. **`main`.** The branch holds `origin/main` at `928978f` through a second merge, made on 2026-12-03 before the pull request was opened. It was not rebased.

## Logged follow-ups

Defects and loose ends found on the way and left alone, because they are outside this change.

- **One stale skill total among several passes.** `verify:skill-count-prose` asks each file to state the right total once. A sentence set to another total by hand passes when the file states the right one elsewhere, and `fix:counts` leaves it. Round 3 closed this for one sentence, `N skills and M slash commands` in `docs/skills.md`. The add path does not produce the state, since it moves every occurrence together.
- **`verify:all` passes with a failing routing prompt.** Decided in round 3, with the reasons under [What the branch does now](#what-the-branch-does-now). If it is ever reversed, the fixture of `src/test/check-generated-docs.test.mts` needs descriptions that route.
- **`HOOK_BY_SKILL` badges.** `docs/skill-catalog.html` shows a `hook` badge for `recall`, `verification-loop`, `goal-monitor` and `skill-distillation`. `docs/skills.md` says their hooks are off by default or only log. The `backed-by` text was written by hand for this reason and is not derived from that map.
- **A stale docstring** in `src/bin/check-skill-count.mts`: the failure text says the count comes from `*.md` files under `skills/`. The code counts directories in the built bundle.
- **Hard-coded skill names** in the bundle README text of `src/bin/generate-plugin-manifests.mts`. A retirement of one of them leaves stale text.
- **Wording of two problem lines of `check-generated-docs`.** "the routing numbers differs" and "the rows for ... differs" put a singular verb after a plural subject. The marker wording and the Fix line for a case file, logged here before, were fixed in round 3.
- **Context cost of the new keys.** The three keys are part of each skill file an agent loads: 8,514 characters over 22 files. There is no budget to judge that against.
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
- **Three tests of `test/reconcile.test.mjs` read the checkout they run in** and fail while a merge is in progress there. They pass after the merge commit. Found by the two-branch probe.
- **A skill whose body runs a `bin/` script the plugin bundle does not ship passes every check.** Commands have the `needs: clone` rule for this and skills have none. Found by the gate's checker.
- **Time-budget tests under load.** `completes within 2000ms` (`test/hook.test.mjs`) and `completes a single invocation in under 500ms` (`test/observe.test.mjs`) fail on this host when other sessions are busy, on the commit before this work as well. `emits NDJSON responses on stdout` (`test/mcp-server.test.mjs`), which gives the server 600 ms to answer, failed the same way in round 2 and in the first suite run of round 5.
