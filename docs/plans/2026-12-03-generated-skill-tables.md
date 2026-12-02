# Generated skill tables: adding a skill is two hand-written files and one command

- Date: 2026-12-03
- Status: built on `feat/generated-skill-tables`, based on `402f5a5`. Five planned commits and four repair commits. Not pushed, no pull request.
- Contributor text: [CONTRIBUTING.md](../../CONTRIBUTING.md#evolution--adding-a-new-skill)

## Goal

This repository was compared blind against three other skill repositories by 74 reviewers, each playing a team lead who picks a standard for eight engineers. Against one of the three it lost 20 times out of 20. The reviewers gave this repository evidence and honesty, and gave the other one coherence and maintainability. Asked for the smallest change that would reverse their pick, 15 of those 20 named the same thing: make adding or editing a skill a two-file change, `skills/<name>.md` plus `evals/cases/<name>.json`, and generate every skill table and every stated count from the files on disk, so the hand-maintained tables and count sentences go away.

Before this work the add-a-skill section of CONTRIBUTING.md had seven steps. One of them was hand work that no lint asked for: a row in two tables of `docs/skills.md`, a row in `skills/README.md`, a row in the Law Coverage Matrix, and three count sentences that no lint read.

The comparison was not run again after this work. Whether the change moves the reviewers' pick is not measured.

## What changed

**Keys.** Each skill file carries the text its table rows print, in three new frontmatter keys: `summary` (at most 160 characters), `does` and `backed-by` (left out when no code backs the skill). Each command file carries `summary` (at most 62 characters), `group` (one of memory, git, planning, orchestration, reference) and the optional `needs` (`mcp` or `clone`) and `law`. No `description` changed. The keys ship inside the files, so every agent's copy of a skill holds them.

**The bin.** New `bin/check-generated-docs.mjs` (source `src/bin/check-generated-docs.mts`, rules in `src/lib/catalog.mts`, renderers in `src/lib/catalog-render.mts`). It checks the keys, renders the blocks, derives the counts, and compares. With `--write` it writes the blocks and counts.

**The blocks.** Eleven blocks sit between `generated:<id>` marker pairs:

| File | Marker ids |
|---|---|
| `docs/skills.md` | `skills-by-tier`, `skills-full` |
| `skills/README.md` | `tier-featured`, `tier-1`, `tier-2`, `tier-companion` |
| `docs/commands.md` | `command-list` |
| `CONTRIBUTING.md` | `law-matrix` |
| `evals/README.md` | `routing-stats` |
| `docs/skill-use-cases.md` | `spine-unplaced`, `use-cases-unplaced` |

**The pins.** Thirteen count strings in six docs, which no lint read before: the command count and the count of commands without a same-name skill in `docs/skills.md` and `docs/commands.md`, the size of the spine in `docs/skill-use-cases.md` (two strings), `N skills and M slash commands` in `docs/using-this-plugin.md`, five strings in `docs/claude-code.md` and two in `docs/landing/index.html`.

**The fix:counts chain.** `npm run fix:counts` is now: build, `check-generated-docs --write`, `check-skill-count --write`, `check-skill-count-prose --write`, `check-command-count --write`, build. Its name did not change, and the three older writers run in the order they ran before.

**The chained lint.** `verify:skill-count-prose` runs `check-skill-count-prose` and then `check-generated-docs`. The `verify:all` chain has the same entries in the same order, and is still 20 invariants plus typecheck. The check also fails when `docs/skill-catalog.html` or the bundled skills README differs from its render.

**The contributor text.** CONTRIBUTING.md now has a four-step path for a skill, a three-step path for a slash command, the rules of the keys, the blocks and pins by file, and a shorter list of what is still by hand.

## Gates

Run on 2026-12-03 in the worktree, on the tree of the last commit. The suite count at the start of the work was 5,162. It is 5,328 now: the work added 166 tests.

1. `npm run build` exits 0. Afterwards `git status --porcelain` lists only the three files of the last commit, and nothing once it is committed.
2. `npm run verify:all` exits 0. Among its lines:
   - `OK skill-count-prose: all 5 doc surface(s) state the derived count (total=22: 1 core + 1 featured + 7 tier-1 + 12 tier-2 + 1 always-bundled).`
   - `OK generated-docs: 22 skills and 26 commands carry the text their rows print. The 11 generated blocks, the 13 pinned counts and the 2 build outputs match them.`
   - `OK invariant-count: all 4 doc surface(s) state 20 invariants + typecheck, matching the verify:all chain.`
   - `OK docs-substrings: all 194 substring assertion(s) match their target files.`
3. `node --test "test/*.test.mjs"`: `tests 5328`, `pass 5308`, `fail 0`, `skipped 20`.
4. `node bin/check-test-count.mjs --actual-from <log>`: `OK test-count: all 3 claim(s) state 5328 tests, matching each other and the actual run.`
5. `npm run eval:routing`: `OK routing: every prompt reaches its skill.`

Also checked: `git diff 402f5a5 -- SKILL.md skills commands` holds no changed `description:` line. A second `npm run fix:counts` on the committed tree changes no file.

## The path, run end to end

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

**The one failure.** `npm test` after the skill was added: `pass 5307`, `fail 1`. The failing test is `is what this checkout's hooks and tools print now`, in the suite `the demo capture` of `test/render-readme-assets.test.mjs`. The recorded installer dry run says `would write 22 skills` and the installer now prints 23. The message names the fix: `npm run build && node bin/capture-readme-demos.mjs`, then `node bin/render-readme-assets.mjs --write`. After those two commands `npm test` reported `fail 0`. The picture then stated both numbers: the caption is a literal in `src/bin/render-readme-assets.mts` and the README alt text is a second literal. After both were corrected by hand, a build and a second render, `test/render-readme-assets.test.mjs` passed 20 of 20 and the picture stated 23 twice. This test already failed this way before the work. CONTRIBUTING.md step 4 now says so.

**Other probes on the copy**, each as CONTRIBUTING.md states it:

- `does` removed: `fix:counts` exit 1, ``skills/retry-budget.md: `does` is missing or empty. Add it to the frontmatter as a `>-` block.`` No table or count written.
- Case file removed: exit 1, `evals/cases/retry-budget.json: missing. Every skill needs a case file with at least 3 positive and 2 negative prompts.`
- `backed-by` naming a file that does not exist: exit 1, the file and the key named.
- `backed-by` naming `scripts/git-state-snapshot.sh`: `fix:counts` exit 0, then `verify:scripts-citation-drift` exit 1 until `scripts/README.md` lists the skill.
- `summary` edited, build only: `verify:skill-count-prose` exit 1, `docs/skills.md: the short skill table differs from the skill files (block generated:skills-by-tier)`, last line names `npm run fix:counts`.
- Step 3 never run for a new skill: `verify:all` exit 1 in a count lint whose last line names `npm run fix:counts`.
- Two command files added (one with `law: "5"`): `fix:counts` wrote the list, the matrix and the counts, `verify:all` exit 0, `npm test` `fail 0`. New paths: the two files and their bundle copies under `plugins/continuous-improvement/commands/`.
- Everything committed in the copy: `npm run verify:generated` exit 0.

## What is left

For the owner. None of these is done in this work.

1. **The dry-run picture.** Adding a skill still fails one test until two commands are run and two literals are corrected by hand (`src/bin/render-readme-assets.mts`, the caption, and the alt text in `README.md`). This is the one place where the path is more than two files and one command. Removing it needs a code change: draw the caption count from the capture, and either let `fix:counts` record the capture again or stop the capture from printing the count.
2. **The npm installer's command list.** `COMMAND_FILES` in `src/bin/install.mts` is by hand, and so are the sentences that say "10 commands" in `docs/commands.md`, `docs/claude-code.md` and the landing page.
3. **Editorial tables.** `docs/skill-use-cases.md` (a generated row covers a new skill until someone writes one), the README job table, the habit tables in `docs/using-this-plugin.md` and the ported-skills table in `skills/README.md`.
4. **Rename and retirement.** There is no one command. CONTRIBUTING.md lists the files such a change touches.
5. **The comparison was not rerun.** The reviewers' ask is built. Its effect on their pick is not measured.
6. **`origin/main` moved** during the work, from `402f5a5` to `5f64c68`: two docs-only commits that touch `docs/deferred.md` and `docs/plans/2026-11-30-gauntlet-reference-bar.md`. This branch touches neither file. It was not rebased.

Defects found on the way and left alone, because they are outside this change:

- **One stale skill total among several passes.** `verify:skill-count-prose` asks each file to state the right total once. In the copy, "The 23 skills and" in `docs/skills.md` was set to 21 by hand: the lint exited 0 and `fix:counts` left the 21. The add path does not produce this, since it moves every occurrence together.
- **The README alt text can satisfy the README check.** Reported by the checker of commit 4 and not reproduced here: after a skill is added and then retired, `README.md` can keep the higher total beside a correct tier breakdown, because the alt text of the dry-run picture states the lower one.
- **`HOOK_BY_SKILL` badges.** `docs/skill-catalog.html` shows a `hook` badge for `recall`, `verification-loop`, `goal-monitor` and `skill-distillation`. `docs/skills.md` says their hooks are off by default or only log. The `backed-by` text was written by hand for this reason and is not derived from that map.
- **A stale docstring** in `src/bin/check-skill-count.mts`: the failure text says the count comes from `*.md` files under `skills/`. The code counts directories in the built bundle.
- **Hard-coded skill names** in the bundle README text of `src/bin/generate-plugin-manifests.mts`. A retirement of one of them leaves stale text.
- **Wording of `check-generated-docs` output.** Every marker line says "edit the frontmatter, not this block", which is not the fix for the routing block (a case file) or the two unplaced-row blocks (a hand-written row). Two problem lines put "differs" after a plural subject. For a missing case file the Fix line says the file "is edited by hand in that file".
- **Context cost of the new keys.** The three keys are part of each skill file an agent loads. The added characters were not counted against a budget.
