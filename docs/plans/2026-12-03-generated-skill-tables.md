# Generated skill tables: adding a skill is two hand-written files and one command

- Date: 2026-12-03
- Status: built on `feat/generated-skill-tables`, based on `402f5a5`. Five planned commits and four repair commits, then two commits of round 2, which put the dry-run picture inside the command ([Round 2](#round-2-the-dry-run-picture-is-inside-the-command)). Not pushed, no pull request.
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

**The pins.** Thirteen count strings in six docs, which no lint read before: the command count and the count of commands without a same-name skill in `docs/skills.md` and `docs/commands.md`, the size of the spine in `docs/skill-use-cases.md` (two strings), `N skills and M slash commands` in `docs/using-this-plugin.md`, five strings in `docs/claude-code.md` and two in `docs/landing/index.html`. Round 2 added a fourteenth in a seventh doc: the skill count in the alt text of the dry-run picture in `README.md`.

**The fix:counts chain.** `npm run fix:counts` is now: build, `check-generated-docs --write`, `check-skill-count --write`, `check-skill-count-prose --write`, `check-command-count --write`, `capture-readme-demos`, `render-readme-assets --write`, build. Its name did not change, and the three older writers run in the order they ran before. The capture and the renderer joined the chain in round 2.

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

## Round 2: the dry-run picture is inside the command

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

## What is left

For the owner. None of these is done in this work.

1. **The dry-run picture.** Closed in round 2, above. What stays by hand around the pictures is the wording of each caption and alt text, and any number in them other than the dry-run skill count.
2. **The npm installer's command list.** `COMMAND_FILES` in `src/bin/install.mts` is by hand, and so are the sentences that say "10 commands" in `docs/commands.md`, `docs/claude-code.md` and the landing page.
3. **Editorial tables.** `docs/skill-use-cases.md` (a generated row covers a new skill until someone writes one), the README job table, the habit tables in `docs/using-this-plugin.md` and the ported-skills table in `skills/README.md`.
4. **Rename and retirement.** There is no one command. CONTRIBUTING.md lists the files such a change touches.
5. **The comparison was not rerun.** The reviewers' ask is built. Its effect on their pick is not measured.
6. **`origin/main` moved** during the work, from `402f5a5` to `5f64c68`: two docs-only commits that touch `docs/deferred.md` and `docs/plans/2026-11-30-gauntlet-reference-bar.md`. This branch touches neither file. It was not rebased.

Defects found on the way and left alone, because they are outside this change:

- **One stale skill total among several passes.** `verify:skill-count-prose` asks each file to state the right total once. In the copy, "The 23 skills and" in `docs/skills.md` was set to 21 by hand: the lint exited 0 and `fix:counts` left the 21. The add path does not produce this, since it moves every occurrence together.
- **The README alt text can satisfy the README check.** Reported by the checker of commit 4: after a skill is added and then retired, `README.md` can keep the higher total beside a correct tier breakdown, because the alt text of the dry-run picture states the lower one. Fixed in round 2, where it became reachable in one step: `check-skill-count-prose` no longer reads a total inside an HTML tag as the file stating it.
- **`HOOK_BY_SKILL` badges.** `docs/skill-catalog.html` shows a `hook` badge for `recall`, `verification-loop`, `goal-monitor` and `skill-distillation`. `docs/skills.md` says their hooks are off by default or only log. The `backed-by` text was written by hand for this reason and is not derived from that map.
- **A stale docstring** in `src/bin/check-skill-count.mts`: the failure text says the count comes from `*.md` files under `skills/`. The code counts directories in the built bundle.
- **Hard-coded skill names** in the bundle README text of `src/bin/generate-plugin-manifests.mts`. A retirement of one of them leaves stale text.
- **Wording of `check-generated-docs` output.** Every marker line says "edit the frontmatter, not this block", which is not the fix for the routing block (a case file) or the two unplaced-row blocks (a hand-written row). Two problem lines put "differs" after a plural subject. For a missing case file the Fix line says the file "is edited by hand in that file".
- **Context cost of the new keys.** The three keys are part of each skill file an agent loads. The added characters were not counted against a budget.
