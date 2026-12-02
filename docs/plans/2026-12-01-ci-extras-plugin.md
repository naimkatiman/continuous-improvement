# ci-extras: an optional plugin, so the default bundle is the two pillars

- Date: design judged 2026-12-01, this file written 2026-12-02.
- Status: **experiment.** Branch `experiment-ci-extras`, local only, off `origin/main` at `2e77c87`. It is not to be merged, pushed, released or version-bumped without the owner's decision. Every commit on it is there so the owner can see what the split costs and buys before deciding. All eight planned commits have landed, with one repair commit between 5 and 6: nine commits, nothing pushed. What it measured is under [Result](#result).
- Why: in [2026-11-30-gauntlet-reference-bar.md](2026-11-30-gauntlet-reference-bar.md) the reviewers who picked a reference repository over this one gave one reason, that the default bundle ships more than its idea needs. The idea is the two pillars in [2026-11-25-two-pillars.md](2026-11-25-two-pillars.md).
- Source: three designs were written and judged. The judged plan and the scouts' reports are kept outside the repository at `D:\Ai\ci-gauntlet-20261130\briefs\bundle-split\` on the owner's machine (`judge_designs.txt` is the binding one). This file is that plan, corrected for the base it is built on.

## Goal

A fresh install of `continuous-improvement` gives the two pillars and nothing beside them: `be-ambitious`, the hooks, the log and the loop. The companion router and the recommendation skills move to a second plugin, `ci-extras`, in the same marketplace. Nobody gets it unless they ask for it, and anyone who had those skills can get them back with one command.

| | Today | After |
|---|---|---|
| Skills in the default plugin | 22 | 18 |
| Commands in the default plugin | 26 | 22 |
| Hook scripts the default plugin registers | 13, on 14 registrations | 12, on 13 |
| Commands the npm installer writes | 10 | 8 |
| Marketplace entries | 5 | 6 |

The "after" column is arithmetic from the files at this base. Each number is read again from the tree by the commit that changes it.

## What moves

| Unit | From | To |
|---|---|---|
| Skills `superpowers`, `wild-risa-balance`, `model-forward`, `proceed-with-the-recommendation` | `skills/` | `extras/skills/` |
| Commands `superpowers`, `companion-preference`, `model-forward`, `proceed-with-the-recommendation` | `commands/` | `extras/commands/` |
| `route-recommendation.mjs`, `route-recommendation.routes.json`, `scan-past-mistakes.mjs`, and their rows in the scripts README | `scripts/` | `extras/scripts/` |
| The `Skill` registration of `hooks/companion-preference.mjs` | the default plugin's `hooks.json` | the `ci-extras` `hooks.json` |

The three restore commands, which `extras/README.md` and the changelog carry:

```
/plugin install ci-extras@continuous-improvement
npx continuous-improvement install --extras
npx continuous-improvement install --target <agent> --hooks --extras
```

## Layout

```
extras/                          source root
  README.md                      "Optional. Not installed by default." and the three restore commands
  skills/    superpowers.md  wild-risa-balance.md  model-forward.md  proceed-with-the-recommendation.md
  commands/  superpowers.md  companion-preference.md  model-forward.md  proceed-with-the-recommendation.md
  scripts/   route-recommendation.mjs  route-recommendation.routes.json  scan-past-mistakes.mjs  README.md
plugins/continuous-improvement/  generated: 18 skills, 22 commands, 11 hook .mjs, no Skill group
plugins/ci-extras/               generated: plugin.json (dependencies: ["continuous-improvement"]),
                                 skills/<4>/SKILL.md, skills/README.md, commands/<4>, scripts/<4>,
                                 hooks/hooks.json, hooks/companion-preference.mjs, lib/<5 files the hook imports>,
                                 LICENSE, README.md
```

The marketplace stays one file with six entries: the default plugin, then `ci-extras` (source `./plugins/ci-extras`, version from `package.json`), then the four companions. The `ci-extras` description must not contain "N bundled skills", because `verify:skill-count` reads that phrase.

Stays where it is:

- `third-party/` and the four companion entries.
- `hooks/` (12 `.mjs`) and `src/hooks/companion-preference.mts` with its install hint, so the golden fixtures do not change. The script keeps shipping in npm and in every `--target` runtime copy. Only its registration moves.
- `optional-companions.json`, `hooks/route-table.json`, `bin/companion-preference-status.mjs`, every `tier:` value.
- `commands/release-train.md` stays in the default plugin. It gets its own precondition text and "when ci-extras is installed" wording where it leans on `superpowers` and `proceed-with-the-recommendation`.
- All 20 invariant names.

## Gates

Before a commit starts:

```
git log --oneline origin/main..HEAD
git status --porcelain
```

The second prints nothing, or the builder stops.

Every commit, in this order:

```
npm run build
npm run verify:all
node --test "test/*.test.mjs"
git status --porcelain -- plugins extras
git ls-files -s -- plugins extras | grep -E '\.(mjs|sh)$' | grep -v '^100755'
git diff --exit-code -- .claude-plugin bin hooks test lib plugins docs/skill-catalog.html
```

| Gate | Pass |
|---|---|
| `npm run build` | exit 0 |
| `npm run verify:all` | exit 0, all 20 invariants and the typecheck |
| The suite | No failure, except under the load rule below |
| `git status --porcelain -- plugins extras` | Nothing untracked that should be tracked. `verify:generated` uses `git diff` and cannot see an untracked file |
| The `ls-files` line | Prints nothing: every bundled `.mjs` and `.sh` is 100755 in the index. A new one needs `git update-index --chmod=+x <path>` after staging, or Linux CI fails on the mode |
| The `git diff` line, run after staging | exit 0. It is the line CI runs. Local `verify:generated` leaves out `docs/skill-catalog.html` |

After the commit, `git status --porcelain` prints nothing.

**Load rule.** This machine fails time budgets under load. A failure in `test/hook.test.mjs`, `test/observe.test.mjs`, `test/config-guard.test.mjs`, `test/mcp-server.test.mjs`, `test/mcp-server-roots.test.mjs`, `test/session.test.mjs` or `test/hook-runtime-portability.test.mjs` counts as load only if the failing assertion is about elapsed time or a spawn timeout and the commit does not touch the code it runs. Rerun that file alone once. Report every failing test by name, with the ones judged to be load and why.

Gates that belong to one commit:

| When | Gate |
|---|---|
| After commit 2 | `git diff --stat HEAD~1 -- plugins .claude-plugin docs/skill-catalog.html` shows only the compiled copies of the `.mts` files the commit changed. No skill, command, manifest or catalog byte changes |
| Commit 3 | The failing tests are written first: `--extras`, keep what an earlier install wrote, `install --extras` without `--hooks` does not error, uninstall |
| After commit 4, before 5 | A real install from the worktree path into a scratch `CLAUDE_CONFIG_DIR`: `claude plugin marketplace add <path>`, install `ci-extras@continuous-improvement`, then `claude plugin details`. The default plugin must arrive as a dependency. If this cannot run unattended, stop and hand it to the owner. Never against the real `~/.claude` |
| Before commit 6 | The test that spawns the bundled hook from `plugins/ci-extras/` is written and seen to fail first |
| Commit 8 | The landing test count comes from one full run of the suite. It is not counted by hand. CI compares it with the real run |

## Commits

Each one passes the gates above. `.mts` under `src/` is the source, and the `.mjs` the build writes is committed with it. `plugins/` is never edited by hand.

1. `docs(plan)`, `57eb50b`: this file. **Landed.**
2. `refactor(build)`, `a5d7317`: a `BUNDLES` list holding the default bundle only (`CORE_BUNDLE`), and a skill writer that takes a bundle as its argument. `skill-mirror` and `everything-mirror` loop the list, and their commands exit 1 when a configured bundle yields no pairs. `routing-targets` unions every bundle's generated skills, and `superpowers-companion-table` looks in every bundle's skill sources. The tier breakdown drops terms that are zero. Generated output is unchanged. **Landed**, with two things the judged plan did not have:
   - The breakdown check compares a whole run of terms and no longer searches for a substring. With a zero term dropped, `1 core + 6 tier-1 + 11 tier-2` is the start of the stale `1 core + 6 tier-1 + 11 tier-2 + 1 always-bundled`, so a substring test would pass commit 6 with the docs unchanged.
   - `plugins/continuous-improvement/lib/plugin-metadata.mjs` changes, because the bundle carries a copy of the compiled file that now holds `BUNDLES`. It is the one path the commit-2 gate prints.
3. `feat(install)`, `5d4973e`: `--extras` on both installers. It does nothing when there is no extras bundle yet, and is tested on fixture roots. **Landed**, with what the judged plan left open:
   - `EXTRAS_COMMAND_FILES` already names the two commands that will move, `proceed-with-the-recommendation.md` and `superpowers.md`, and `COMMAND_FILES` still has all 10. A name on the optional list does nothing until `plugins/ci-extras/commands/` carries its file, so commits 5 and 6 only take the name out of `COMMAND_FILES`.
   - A plain install from a package with no optional plugin prints nothing new, so no captured output changes in this commit. From commit 4 a plain `--target <agent> --hooks` install prints `Optional skills (ci-extras) not installed: ...`, and that line is in the dry-run demo commit 4 captures again.
   - Every `--hooks` install copies the optional plugin's scripts into the runtime's one `scripts/` folder, asked for or not, because a runtime is shared by every install of its version. A script name that is in both `scripts/` folders stops the install.
   - A skill or command name that is in both plugins stops a `--hooks` install before anything is written.
   - There is no flag that removes the optional copies alone (the judged plan left `--no-extras` out). Delete the copy, and a later install without `--extras` does not bring it back.
4. `feat(extras)`, `cbc6de6`: the pilot. `ci-extras` exists with `model-forward` and its command. Counts go 22 to 21 and 26 to 25. The installer demo is captured again, here and in commits 5 and 6, because a test pins it to the skill count. **Landed**, and the [smoke test](#smoke-test) passed. What the judged plan did not have:
   - The routing eval reads every bundle's skill sources, `extras/skills/` included. `evals/cases/` keeps one file per skill, and with the root `skills/` alone the suite failed five ways: a case file for a skill that was not found, two negative prompts owned by it, and a rank-1 rate of 70.8% under the 72% floor. The eval still ranks 22 skills and still measures 74.2%.
   - `verify:scripts-citation-drift` does not get its `extras` and `plugins/ci-extras` runs yet. The checker fails on a root with no `scripts/` directory, and the scripts move in commit 5, which adds both runs.
   - The command lines of `check-skill-mirror` and `check-everything-mirror` now fail on a repository that has no `plugins/ci-extras`. Their two "clean synthetic repo" tests each got one optional-bundle pair, and each file got a test for the missing optional bundle.
   - `skills/README.md` in the optional bundle names `extras/skills/*.md` as its source. The renderer takes that text as an argument and the default bundle's file is unchanged.
   - The plugin manifest type has an optional `dependencies` field. The hooks getter for the optional plugin is not written yet: it comes with the hook registration in commit 6.
   - `npx continuous-improvement install --extras` adds nothing for Claude Code yet. That installer never wrote `/model-forward`, and its optional list names only the two commands that move in commits 5 and 6.
   - `docs/claude-code.md` said about 16,700 characters over 46 files after this commit, from a measurement of 16,738. That measurement was 678 too low: the script read the `ship` description, a YAML block scalar (`description: >-`), as the 2 characters of its indicator. With the block folded the figures are 18,121 over 48 files at the base and 17,416 over 46 files after this commit. So the page's 18,100 at the base was right, and this line was wrong to call it stale. The page is corrected in the repair after commit 5.
   - Unpinned lines edited here, beside the ones `fix:counts` rewrites: `README.md` alt text; `docs/claude-code.md` table row (`21 / 25` and `2 / 10`), listing sentence (32 names, 21 and 25, 14 shared, 46 files), "the other 21" and "six plugins"; `docs/commands.md` fenced list; `docs/skills.md` heading, both tables and the row numbers; `docs/skill-use-cases.md` "the other 20", the spine ("9 skills" and "9-skill spine" are 8 now, two lines the table below did not have), the plugin count and table, and the stance rows; `docs/using-this-plugin.md`; landing "21 skills, 25 commands" and "32 names"; `skills/README.md`; `CONTRIBUTING.md` law table; `llms.txt` path; `evals/README.md`.
5. `feat(extras)`, `f15f92f`, repaired by `fix(extras)`, `1e8de42`: `wild-risa-balance`, `proceed-with-the-recommendation` (skill and command) and the three scripts. Counts go to 19 and 24, the installer list to 9. **Landed.** What the judged plan did not have:
   - `extras/scripts/README.md` is a new file with the two inventory rows. The root `scripts/README.md` stays, without them, and points there. `verify:scripts-citation-drift` now runs four times: the root, the default bundle, `extras` and `plugins/ci-extras`.
   - The scripts are in `ci-extras` because the skill runs them as `${CLAUDE_PLUGIN_ROOT}/scripts/<name>`, and Claude Code sets that to the root of the plugin the skill came from. `test/extras-bundle.test.mjs` checks, for both plugins, that every script a skill or command names that way is in the same plugin, runs both scripts from the bundle, and checks that a runtime copy of this package has them beside the default scripts.
   - `verify:routing-targets` reads the orchestrator skill from `extras/skills/` only. A copy left under the root `skills/` is not read.
   - The "Required vs Optional companions" text moved from the default bundle's generated README to the optional bundle's. The default bundle's README names the optional plugin in one paragraph.
   - The floor in `test/skill-export.test.mjs` (more than 20 skills) is now on the two catalogs together, with a floor of more than 15 on the default plugin alone.
   - `/superpowers` and the `superpowers` skill still ship in the default plugin until commit 6. Their rows about the two moved skills say `ci-extras`: the command's table has a sixth row for the optional plugin under a heading that still says four sources, and the skill names `ci-extras:proceed-with-the-recommendation`. Commit 6 moves both files and can fold that row back.
   - `commands/release-train.md` got its one "when `ci-extras` is installed" clause for the orchestrator here, because that skill moved here. Its precondition text and the two `superpowers` lines are still commit 6.
   - The default plugin has no `featured` skill now, so the breakdown reads `1 core + 6 tier-1 + 11 tier-2 + 1 always-bundled`, and the spine in `docs/skill-use-cases.md` is 7 skills.
   - Measured from the built plugins: 30 listed names, 13 shared, 43 files, 16,105 characters (the two skills 1,082 and the command 229, which is the 1,311 the default plugin lost). `docs/claude-code.md` says about 16,100. The commit itself wrote 15,400, from the measurement that missed the `ship` block scalar (see commit 4).
   - Unpinned lines edited here: `README.md` alt text; `docs/claude-code.md` table row (`19 / 24` and `2 / 9`), the uninstall sentence, the listing sentence, "the other 21" and the `ci-extras` sentence; `docs/commands.md` fenced list, both installer sentences and the optional-commands paragraph; `docs/skills.md` heading, both tables, the row numbers, the optional table, the companions paragraph and the single-file example (now `tdd-workflow`); `docs/skill-use-cases.md` spine, "the other 18" and each row that names a moved skill; `docs/using-this-plugin.md`; landing "19 skills, 24 commands", "30 names" and "9 commands"; `skills/README.md`; `CONTRIBUTING.md`; `extras/README.md`; `optional-companions.json` `_doc`; and the "pairs with" lines of `roast`, `deploy-receipt`, `goal-monitor`, `grill-me` and `ship`.
   - **Repaired** by a `fix(extras)` commit on top, after an independent check of commit 5 found three things no checker or test reads:
     - Markdown links to a moved skill's old path. `docs/testing/proceed-with-the-recommendation.TESTING.md:111` and `docs/plans/2026-05-13-dispatcher-companion-override-and-once-mode.md:6` linked to `skills/proceed-with-the-recommendation.md`, and `docs/plans/2026-08-07-six-rules-context-engineering.md:28` to `skills/model-forward.md` (broken since commit 4). All three now resolve under `extras/skills/`. The two dated plans keep their link text as written.
     - `evals/README.md:51` still said 21 skills in the default plugin and 1 in `ci-extras`. It is 19 and 3.
     - The listing size in `docs/claude-code.md` was 678 characters too low (15,400, now 16,100).
   - For commit 6: after the moves, compare every relative markdown link outside `third-party/` with the tree before and after, update `evals/README.md:51` (18 and 4), and measure the listing with block scalars folded.
6. `feat(extras)`, `a5b0bbc`: `superpowers` (skill and command), `/companion-preference`, the hook registration, the `release-train` wording and the `superpowers` entries in `.cloudplugin/marketplace.json`. Counts go to 18 and 22, the installer list to 8. **Landed**, and a [second smoke run](#smoke-test) passed. What the judged plan did not have:
   - The bundled-hook test was written and seen failing before anything moved (`Cannot find module ...plugins\ci-extras\hooks\companion-preference.mjs`). It runs the hook twice: in place under `plugins/ci-extras/`, and from a copy of that folder alone in a temp directory, which is how an installed plugin is kept. Each run sends a `Skill` call for `tdd-workflow` under `strict-companions` and must get a deny on stdout, nothing on stderr and one telemetry row. A second test walks the hook's imports from the built files and requires `lib/` in the bundle to be exactly those five.
   - `getExtrasHooksConfig()` is the optional plugin's whole `hooks.json`: one `PreToolUse` group, matcher `Skill`. The default plugin's table has no `Skill` group, so on Claude Code a Skill call starts one process (the logger) where it started two. `hooks/` at the repository root still has 12 scripts and `src/hooks/companion-preference.mts` is untouched, so the golden fixtures did not change. The golden test reads both `hooks.json` files to know what is wired.
   - The generator copies `hooks/` into the default bundle without `companion-preference.mjs`, and copies that script and the five `lib/` files into `plugins/ci-extras/`. The list of five is in the generator and in the test. A sixth import added to the hook without a list entry fails the closure test and the two runs.
   - `verify:superpowers-companion-table` reads `extras/commands/superpowers.md` only. Its table is back to one row for the two plugins of this marketplace, under the heading the checker pins ("four sources").
   - The three moved files said "this plugin" for `continuous-improvement`. Each such phrase now names the plugin it means, and the frontmatter descriptions of the `superpowers` skill and command say "continuous-improvement, this plugin and four optional companion plugins". That is 51 more listing characters in `ci-extras` (1,015 where the default plugin carried 964). The routing eval still ranks 22 skills at 74.2%.
   - `commands/release-train.md` stays in the default plugin and now states its own precondition: the four parts of the plan, in order. It names the `superpowers` skill and the `/superpowers` table only as things `ci-extras` adds.
   - `skill-catalog.mts` lost its `superpowers` row, so `docs/skill-catalog.html` no longer lists a skill the default plugin does not ship. `agent-support.mts` says companion-preference is the hook of the optional plugin (Codex row), and the matrix was regenerated with `check-agent-matrix --write`.
   - `.cloudplugin/marketplace.json` lost the `superpowers` skill entry, the `superpowers` command entry and the `superpowers` tag.
   - Measured from the built plugins: the default plugin has 28 listed names, 12 shared, 40 files and 15,141 characters (16,105 less the 964 that moved: 549 for the skill, 286 and 129 for the two commands). `ci-extras` has 4 skills, 4 commands, 5 listed names and 3,031 characters. `docs/claude-code.md` says about 15,100 and about 3,000.
   - Hook counts were edited where they were typed: 13 registrations over 12 scripts in `docs/claude-code.md`, `docs/discipline.md` and the landing page. The landing hook table lost row 02 and renumbered to 13 rows, its heading reads "13 hooks. Three are on.", and the Skill line of its cost list is 1. The cost list keeps seven items, because a test of the page's scene counts them. `docs/discipline.md` keeps the companion-preference row, as the last row, marked as the optional plugin's.
   - Unpinned lines edited here, beside the ones `fix:counts` rewrites: `README.md` alt text, the trailing word "companion" after the breakdown, and the clone note; `QUICKSTART.md` (the companion-preference bullet under "What is on after this step" is gone); `CONTRIBUTING.md` activator row; `docs/claude-code.md` table row (`18 / 22` and `2 / 8`), the uninstall sentence, process starts, the listing sentence, "17 still ship" and the `ci-extras` sentence; `docs/commands.md` fenced list, both installer sentences and the optional-commands paragraph (four commands); `docs/skills.md` heading, both tables, the optional table and the tier paragraph; `docs/skill-use-cases.md` "the other 17", the plugin table and each row that names `superpowers`; `docs/using-this-plugin.md`; `docs/discipline.md`; the landing lines above plus "18 skills, 22 commands", "28 names" and "8 commands"; `skills/README.md`; `extras/README.md`; `evals/README.md` (18 and 4).
   - One relative link was repaired: `docs/plans/2026-05-13-dispatcher-companion-override-and-once-mode.md:6` pointed at `skills/superpowers.md`. The link in `extras/commands/superpowers.md` to `docs/THIRD_PARTY.md` is right in the source and wrong in the generated bundle, as it was in the default bundle before the move (see the owner's list).
   - Not done here, by the plan: `.github/workflows/skills-drift.yml` still names `plugins/continuous-improvement/skills/superpowers/SKILL.md`, which is gone. That is commit 7, and until it lands the workflow's dispatcher path does not exist.
7. `ci`, `35942c7`: the paths in `.github/workflows/skills-drift.yml`. **Landed.** What the judged plan did not have:
   - The workflow runs on a pull request that touches `third-party/superpowers/**`, `extras/skills/superpowers.md` or `plugins/ci-extras/skills/superpowers/SKILL.md`. It reads the bundled copy, as it did before the move.
   - One check is new. The step that reads the dispatcher stops when `extras/skills/superpowers.md` is missing or is not byte for byte the bundled copy. Without it, a pull request that edited the source and did not rebuild would start the workflow and have the old bundled text checked. `verify:skill-mirror` in `ci.yml` makes the same comparison, so this fails nothing that workflow passes.
   - The failure text names the source file and `npm run build`, because the bundled copy is generated.
   - How it was checked: the workflow's own three `run:` blocks were run with bash from the repository root, with only `/tmp/` pointed at a scratch folder. Before the edit the second step stopped with `ERROR: plugins/continuous-improvement/skills/superpowers/SKILL.md does not exist`. After it: `14 dispatcher skills, 14 upstream skills, exact match`. Eight scratch copies with one defect each gave the expected result: source and bundle differing either way, either file missing, a name the snapshot lacks, a snapshot skill the dispatcher does not name, and a stale copy left at the old path, which is not read.
   - Not checked: a run on GitHub. Nothing is pushed. The file parses as YAML and the two renamed files are in this branch's diff against `origin/main`, so a pull request of this branch would start the workflow.
   - The other three workflows name no moved path. The generated-diff line in `ci.yml` and `release.yml` lists `plugins`, which covers `plugins/ci-extras`, and `extras/` holds sources only.
8. `docs`, the commit that carries this line: README, CHANGELOG, the docs pages, the landing page and this file. **Landed.** What it did:
   - `README.md` has a new part under Install, "What the default install holds, and the optional plugin", with the three restore commands. Its first 59 lines, the reviewed first screen, are byte for byte what they were at the base: no count and no skill name on them went false.
   - `CHANGELOG.md` has two entries under Unreleased: the optional plugin and `--extras` (Added), and the move itself (Changed), with the `strict-companions` warning and what was and was not checked.
   - `docs/claude-code.md` says what the optional plugin is and what each install path adds, what an update from a release up to 3.28.0 does, and that `strict-companions` denies nothing without `ci-extras`. `docs/discipline.md` says the same of the setting.
   - The always-on projection is the one the second smoke run printed: about 4,175 tokens for the default plugin and about 780 for `ci-extras`, on Claude Code 2.1.330. It is in the README, `docs/claude-code.md`, the landing page and the changelog. The earlier figure (about 4,500 at 41 names, on 2.1.325) stays in `docs/claude-code.md` and on the landing page as the earlier one.
   - The landing page names the optional plugin in the bundle list and in the install drawer.
   - `docs/commands.md` lists `--extras` among the installer's flags, and `docs/using-this-plugin.md` explains "Optional plugin" in its legend.
   - The landing test count is 5,251, in the strip and in the tape. It is the `tests 5251` line of one full run of `node --test "test/*.test.mjs"` made for this commit, with 5,231 passing, 20 skipped and none failing. `node bin/check-test-count.mjs --actual-from <that log>` passes, which is the line CI runs. A second full run, after the count and this file were edited, counted 5,251 again and failed one time budget under load: "completes within 2000ms" in `test/hook.test.mjs` took 2,039 ms, and 993 ms when that file was run alone. This paragraph was added after that run.
   - Every row of the count table below was read again. Each one holds its "after" value. One row ended differently from what the table says: the `model-forward` row of `docs/skill-use-cases.md` did not leave. It stays under a heading that says the skill is in the optional plugin.
   - No test was added or changed, and no `.mts` was touched, so the build wrote nothing new.

After commit 8, before the branch was pushed:

- **Merge of `main`, `1e913db`.** `origin/main` was at `402f5a5`, five commits past the base: the five behaviour evals (#386), the `ship` step-3 change (#387) and the round-4 ledger (#388). It was merged, not rebased. Two files conflicted. `README.md` keeps this branch's Skills line and takes main's Evals line. `docs/landing/index.html` took a new test count. One full run of the merged tree counted 5,280 tests with none failing: this branch's 5,251 and the 29 that came with the evals.
- **The refresh tool reads `extras/` again.** The checker of commit 6 found that moving `skills/superpowers.md` took it out of `REFERENCE_SOURCES` in `src/bin/refresh-third-party.mts`, so a snapshot refresh that drops an upstream skill no longer stopped on the 9 companion skills named only in that file. `REFERENCE_SOURCES` now holds `EXTRAS_SOURCE_DIR`. Two tests were added and seen failing first: one on a fixture whose only mention is under `extras/`, one that every bundle's source root in `BUNDLES` is in the list. The landing count is 5,282.
- **The uninstall gap of commit 3 is closed by commit 6.** The checker of commit 3 found no test caught `EXTRAS_COMMAND_FILES` leaving the uninstall loop, because both names were still in `COMMAND_FILES`. With both names moved, the same change to the built `bin/install.mjs` now fails two tests in `test/install-extras.test.mjs`. The file was put back and shows no diff.

What the pieces are, for commits 2 to 6:

- **`src/lib/plugin-metadata.mts`.** `EXTRAS_PLUGIN_NAME`, `EXTRAS_SOURCE_DIR`, `BUNDLES`, a manifest getter and a hooks getter for the extras plugin. The extras entry is added inside `getClaudeRepoMarketplaceManifest`, so the test that pins the generator's `[]` argument does not change. The `Skill` group leaves `getPluginHooksConfig`. No new lib file, so there is no new bundle copy to list.
- **`src/bin/generate-plugin-manifests.mts`.** The default bundle skips `hooks/companion-preference.mjs`. The extras bundle is deleted before it is written, or a removed source leaves a stale file. The catalog page stays the default plugin's.
- **`package.json`.** The build's chmod step covers `plugins/ci-extras/{hooks,lib,scripts}` and tolerates a missing directory. `verify:skill-tiers`, `verify:skill-law-tag` and `verify:doc-runtime-claims` gain a run with root `extras`. `verify:scripts-citation-drift` gained runs for `extras` and `plugins/ci-extras` in commit 5, when those roots got a `scripts/` directory. `files` and `verify:generated` do not change.
- **`check-docs-substrings`.** 83 `file:` strings point at the moved files or their mirrors and are repathed as each file moves.
- **Installers.** A fresh install gets the default set. `--extras` adds the rest. What an earlier install wrote is kept and refreshed. One printed line says which happened. Uninstall removes both lists.
- **New test `extras-bundle.test.mts`.** Exactly these 4 skills and 4 commands, none shared with the default bundle. Every relative import of the bundled hook exists in the tree and the hook runs. `git ls-files -s` shows 100755 for `.mjs` and `.sh` in both bundles. No script name is shared between `scripts/` and `extras/scripts/`.

## Result

Read from the tree at commit 8, against the base `2e77c87`.

| | Base | After |
|---|---|---|
| Skills in the default plugin | 22 | 18 |
| Commands in the default plugin | 26 | 22 |
| Hook registrations in the default plugin, and scripts | 14 over 13 | 13 over 12 |
| Process starts for a Skill call on the default plugin | 2 | 1 |
| Commands the npm installer writes | 10 | 8, and 2 more with `--extras` |
| Listed names, and characters of names and descriptions | 33, about 18,100 | 28, about 15,100 |
| Always-on listing Claude Code projects for the default plugin | not measured | about 4,175 tokens |
| The same for `ci-extras` | none | about 780 tokens |
| Marketplace entries | 5 | 6 |
| Tracked files | 1,254 | 1,272 |
| Tests in the suite | 5,133 | 5,251 (5,282 with `main` merged in and the refresh fix) |

- **The projection has no measured base.** The first smoke run, on the commit-4 tree, printed about 4,780 tokens for the default plugin and about 182 for `ci-extras`, which then held only `model-forward`. Their sum, about 4,960, stands in for the base. On that reading the default listing is about 785 tokens lighter, 16%.
- **The repository is larger, not smaller.** The branch changes 175 files against the base: 18 added, 23 renamed, 134 edited, about 7,950 lines added and 1,170 removed. Most of the added lines are tests, the five `lib/` copies in `plugins/ci-extras/` and this file. Nothing was deleted.
- **What an existing user sees** is not measured. No update across the split was run, and nothing tells a user that four skills left.
- **`origin/main` had moved.** At commit 8 it was two commits past the base (`0eb84a9`, `958c9b9`), and every other number in this table is of the branch as it stood then. `main` was merged in afterwards (see "After commit 8").

## Smoke test

**Passed** on 2026-12-02, on the owner's Windows machine, with Claude Code 2.1.330. It ran on the commit-4 tree before that tree was committed (HEAD was commit 3, `5d4973e`, and a directory marketplace is read from the working tree). `CLAUDE_CONFIG_DIR` pointed at a new empty folder under the session's scratch directory. Nothing prompted, and nothing asked for a login.

| Step | Result |
|---|---|
| `claude plugin marketplace add <this worktree>` | exit 0. `Successfully added marketplace: continuous-improvement (declared in user settings)`. The scratch `settings.json` got a `directory` source for the worktree path |
| `claude plugin install ci-extras@continuous-improvement` | exit 0. `Successfully installed plugin: ci-extras@continuous-improvement (scope: user) (+ 1 dependency: continuous-improvement)` |
| `claude plugin list` | Two plugins, both 3.28.0 and enabled: `ci-extras@continuous-improvement`, read from `plugins/ci-extras`, and `continuous-improvement@continuous-improvement`, read from `plugins/continuous-improvement` |
| `claude plugin details ci-extras@continuous-improvement` | 2 components, the `model-forward` skill and the `model-forward` command. No hooks, no MCP server. Always-on cost projected at about 182 tokens |
| `claude plugin details continuous-improvement@continuous-improvement` | 46 skill and command files, no `model-forward`. Always-on cost projected at about 4,780 tokens |

So the default plugin arrives by dependency: the scratch `installed_plugins.json` records it with `"auto": true`, and nobody asked for it by name. The cached `ci-extras` copy holds the six files the build wrote. The real `~/.claude` was not used: its `installed_plugins.json` and `known_marketplaces.json` kept the modification times they had before the run.

Not tested: a marketplace added from GitHub (the branch is not pushed), an update from a version that had `model-forward` in the default plugin, and whether uninstalling `ci-extras` leaves the default plugin in place.

**Second run, with the hook.** On 2026-12-03, same machine and Claude Code 2.1.330, on the commit-6 tree before it was committed (HEAD was `1e8de42`), into another new empty `CLAUDE_CONFIG_DIR`.

| Step | Result |
|---|---|
| `claude plugin marketplace add <this worktree>` | exit 0 |
| `claude plugin install ci-extras@continuous-improvement` | exit 0, `(+ 1 dependency: continuous-improvement)` |
| `claude plugin list` | Both plugins, 3.28.0, enabled |
| `claude plugin details ci-extras@continuous-improvement` | 8 skill and command files (4 skills, 4 commands), `Hooks (1)  PreToolUse`, no MCP server. Always-on cost projected at about 780 tokens |
| `claude plugin details continuous-improvement@continuous-improvement` | 40 skill and command files, with no `superpowers` and no `companion-preference`. Hooks on six events. Always-on cost projected at about 4,175 tokens |

The real `~/.claude` was not used: its `installed_plugins.json` and `known_marketplaces.json` kept their modification times. Claude Code listed the hook. Not tested: a live session in which the hook fires on a real Skill call from the plugin cache. The suite covers that path by running the bundled script from a copy of the bundle.

## The builder must not

- Edit `CLAUDE.md` or `AGENTS.md`. Nothing fails if they are left. The stale lines go to the owner (below).
- Move, delete or edit anything under `third-party/`, remove a companion entry, or add a second marketplace.
- Ship code that reads Claude Code's plugin cache or `installed_plugins.json`, or change the shape of a hook's output.
- Put a moved command name in `RETIRED_COMMAND_FILES`. Every install deletes those names, including right after `--extras` copied them.
- Add `--extras` to `newFlags` in the hook-argument parser. `install --extras` alone would then demand `--hooks`.
- Name a constant `*SKILL_SOURCE`. A test pins exactly two constants of that shape in `bin/install.mjs`.
- Move `src/hooks/companion-preference.mts`, or delete its tests or golden fixtures.
- Drop, rename, weaken or skip an invariant or a test.
- Hand-edit a generated `.mjs` or anything under `plugins/`.
- Change a `tier:` value.
- Fix the side findings: the `f2cbfbe` pin written in `commands/superpowers.md`, the `context-budget` and `ralph` rows left in the hook's `OVERRIDES`, and the `isCompanionInstalled` probe that checks `~/.claude/plugins/<plugin>` and not the cache path.
- Use `git add .` or `git add -A`, bump the version, push, open a pull request, switch branch or force anything.
- Work in another worktree or the main checkout, or smoke-test against the real `~/.claude`.
- Get the test count by counting.

## For the owner, not built

- **Whether to merge at all.** This branch is the measurement, not the decision.
- **The release notice.** Claude Code prints nothing when skills leave a plugin on update. A user who set `strict-companions` loses the deny without being told, because the hook that applies it moves with the registration. Decide the notice before any version bump.
- **`third-party/`.** 379 of the 1,254 tracked files. Renaming the folder would not answer what the reviewers wrote. Pinned upstream sources (`github` or `git-subdir` with a `sha`) would remove about 370 files and keep the install names, but that deletes the vendored trees, and three checkers read them.
- **The comparison harness.** `extras/skills/*.md` will be in the reviewers' packet, where they read as optional. The split also adds about 25 to 35 tracked files. It does not lower the total reviewers quote.
- **Wording.** The "mandatory workflow" text in `superpowers.md` is unchanged by the move.
- **Open decisions.** Promote `be-ambitious` to featured, now that the only `featured` skill leaves the default plugin. Move `/release-train` to `ci-extras`.
- **Rules files.** The builder may not edit `CLAUDE.md` or `AGENTS.md`. Both are 77 lines at commit 8 and the same lines are stale in each:
  - Line 8: "ships 5 plugins: 1 native + 4 vendored companions". It is 6, with `ci-extras`.
  - Line 9: the source layout has no `extras/` and no `plugins/ci-extras/`.
  - Line 54: the generated plugin manifests are listed as two files. `plugins/ci-extras/.claude-plugin/plugin.json` is a third.
  - Line 73: the link to `skills/proceed-with-the-recommendation.md`. The file is `extras/skills/proceed-with-the-recommendation.md`.
  - Line 74: the link to `skills/wild-risa-balance.md`. The file is `extras/skills/wild-risa-balance.md`.

  Both links have been dead since commit 5. A test keeps `AGENTS.md` equal to `CLAUDE.md` with the names swapped, so edit `CLAUDE.md` and regenerate the other.
- **Before a pull request.** Done after commit 8: `main` at `402f5a5` is merged in and the landing test count is from a run of the merged tree (see "After commit 8" above). If `main` moves again before a merge, do the same again.
- **Old dispatcher path under `third-party/`.** `third-party/MANIFEST.md:89` and `third-party/superpowers/OUR_NOTES.md:7`, `:18`, `:24` and `:34` still name `plugins/continuous-improvement/skills/superpowers/SKILL.md`, which is gone. One of them tells a contributor to wire a fork-only skill into that path. The file is `extras/skills/superpowers.md`, built to `plugins/ci-extras/skills/superpowers/SKILL.md`. The builder may not edit `third-party/`. `reports/daily-improvement.md:674` and `:712` name it too, as dated records.
- **The version.** There is no bump. Claude Code keeps a cached plugin until the version changes, so nobody on 3.28.0 gets the split until a release raises it. The docs say "releases up to 3.28.0" for the plugin that still held the four skills.
- **The drift workflow has not run on GitHub.** `skills-drift.yml` was run block by block on this machine only. Its first real run is the pull request.
- **Wording of a dry run.** `install --target <agent> --hooks --dry-run --extras` prints "optional skills (ci-extras) written" and then "Dry run: nothing was written". Seen again at commit 8. The line is commit 3's.
- **Old paths in dated records.** `CHANGELOG.md` entries before this one, `docs/audits/`, `docs/testing/`, dated files under `docs/plans/` and `reports/` give `skills/` and `scripts/` paths for the moved files in backticks. They are records and were left. Markdown links among them were repaired (commits 5 and 6).
- **`docs/deferred.md`.** Its 2026-06-18 and 2026-11-20 sections still list `superpowers` and `/companion-preference` as open retirement decisions. A new section at the end of that file says where the split leaves them.
- **Small things seen and left.** The header comment of `extras/scripts/route-recommendation.mjs` says a 26-row table and the table has 29 rows. The curl URLs inside the moved `proceed-with-the-recommendation` skill and command point at `main/extras/skills/`, which resolves only after a merge. `reports/actions-security.md:48` cites line 10 of the drift workflow for a job that is on line 11. The generated-diff line in `ci.yml` uses `git diff` and cannot see an untracked generated file. The README links to `extras/README.md`, and the npm package does not pack `extras/`, so that link works on GitHub and not inside the tarball.
- **Relative links inside the generated bundles.** A bundle file is a byte copy of its flat source, but a bundled skill sits one folder deeper (`skills/<name>/SKILL.md`), so a relative link that is right in the source is wrong in the bundle. This was so before the split (`roast`'s links to sibling skills). The split adds links to `../extras/...` from the default bundle's `roast` skill and `scripts/README.md`, and to `../../scripts/README.md` from the optional bundle's `scripts/README.md`. An installed plugin has no `extras/` folder. Nothing was changed for this. Since commit 6 the `/superpowers` command's link to `docs/THIRD_PARTY.md` is one of them: right from `extras/commands/`, wrong from `plugins/ci-extras/commands/`, as it was wrong from the default bundle before.
- **A comment in the hook source.** `src/hooks/companion-preference.mts` says twice, in its header comment, that its contract is in `skills/superpowers.md`. The file is `extras/skills/superpowers.md` since commit 6. The builder left the hook source byte for byte as it was, as this plan requires, so the comment is the owner's to change.
- **The hook's install hint and probe.** Under `strict-companions` the deny reason says `/plugin install <plugin>@continuous-improvement`, and the hook treats a companion as installed when `~/.claude/plugins/<plugin>` exists. Both are unchanged, and both were side findings before the split.

## Deviations, by commit

Everything a commit did that the judged plan, or the task it was given, did not say. "Not seen failing" means a test that passed before the code it guards was written.

**Commit 1, `57eb50b`**
- The judged plan's list of 10 unpinned lines was replaced by a tested one. 67 single-number changes were tried against the checkers and the suite. Three of the judged plan's lines turned out to be pinned.
- To test them, tracked doc and asset files were changed for a moment, one number at a time, and written back byte for byte. Nothing from the probes was staged.
- The stale rules-file lines were 8, 9, 73 and 74 at this base, not the judged plan's numbers, and the tracked-file total was 1,254, not 1,218.
- This file was 240 lines where the task asked for short.
- The commit message says three unguarded counts were already wrong. Precisely: three lines, in two rows. Not amended.

**Commit 2, `a5d7317`**
- The commit-2 gate prints one path where the task said none: the bundled copy of the compiled `plugin-metadata.mjs`.
- The breakdown check compares a whole run of terms. The plan had only zero elision, which a substring test would have let through commit 6 with stale docs.
- A run of terms with a further ` + ` on either side is not read as a count, so the template in `CONTRIBUTING.md` is left alone. Its test was written after the code.
- `check-routing-targets` and `check-superpowers-companion-table` were made list-aware here, not later.
- The zero-pairs guard is in the two commands, through a new `emptyBundles()`. The functions under them still return no drift for a missing tree, because existing tests pin that.
- A bundle has one `sourceRoot` string, not a list of roots. A file is looked for under it first, then under the repository root.
- When every tier is zero the breakdown is `0 core`, not an empty string.
- `CONTRIBUTING.md` got one sentence.
- The commit was amended once, message only (`6267de4` became `a5d7317`): the first message said all 28 tests were seen failing, and 23 were.
- 27 files, over the owner's 15-file guideline.

**Commit 3, `5d4973e`**
- `EXTRAS_COMMAND_FILES` named the two commands from the start. An empty list would have left the Claude Code path untestable.
- One existing test was edited: the parsed install object gained `extras: false`.
- A plain install prints no line about the optional plugin when the package has none. "One printed line either way" was read as: once there is something optional.
- The planner for the Claude Code path and the shared line live in `skill-export.mts`. No lib file was added.
- A script name in both `scripts/` folders stops the install. The plan said only "overlay".
- A name is rejected when it is a skill in one plugin and a command in the other, not only skill against skill.
- The help text named `ci-extras` one commit before the plugin existed.
- 10 of the 46 new tests were not seen failing: they guard behaviour that already held.
- 16 files.

**Commit 4, `cbc6de6`**
- `verify:scripts-citation-drift` did not get its two new runs until commit 5, because the checker fails on a root with no `scripts/` folder.
- The routing eval reads every bundle's skill sources. The judged plan did not have this coupling. The other way out was to delete eval cases.
- Four existing tests of the mirror commands got one optional-bundle pair in their fixtures, and their expected counts went from 2 to 3.
- The README renderer for bundled skills takes the source text as an argument.
- The hooks getter for the optional plugin waited for commit 6.
- The marketplace description names the optional plugin, the manifest type gained `dependencies`, and the optional plugin has its own keyword list.
- The listing size written to `docs/claude-code.md` was 678 characters too low, and the commit called the base figure stale when it was right. Repaired in `1e8de42`.
- Two counts that were wrong at the base were corrected and not only moved: the `22 / 28` table row and "the other 23".
- Docs beyond counts were edited so they say `model-forward` is optional.
- The smoke test ran on the working tree before the commit.
- 3 of the 16 new tests were not seen failing: they had nothing to look at yet. Two were made to fail with throwaway probe files.
- 57 files.

**Commit 5, `f15f92f`, and its repair, `1e8de42`**
- `verify:routing-targets` reads the orchestrator skill under `extras/skills/` only, and throws when it is not there.
- The floor of more than 20 skills is on the two catalogs together, with more than 15 on the default plugin alone. The plan said to update the pin, not to what.
- `/superpowers`, the `superpowers` skill and `/release-train` were edited one commit early where they named a skill that moved here.
- The default bundle's generated README lost its "Required vs Optional companions" section.
- Header comments in the moved scripts and two `_doc` strings give the new paths.
- The single-file install examples use `tdd-workflow`, because the old example's URL would be dead after a merge.
- Two routing-checker tests were not seen failing, and two more new tests passed before the move.
- A repair commit that no plan had: three links, the eval README counts and the listing size.
- 107 files.

**Commit 6, `a5b0bbc`**
- One of the 12 new tests was not seen failing in the repository. The same scenario was run against a scratch copy of the old checker, which threw.
- Prose in the three moved files was edited beyond paths: each "this plugin" that meant `continuous-improvement` now names it. That is 51 more listing characters.
- `/release-train` got a closing paragraph beside the lines the plan named.
- The landing page lost a hook row and was renumbered, and "Every switch but one is an environment variable" became "Every switch is".
- `docs/discipline.md` keeps the companion-preference row, marked as the optional plugin's. `QUICKSTART.md` lost its bullet.
- `.cloudplugin/marketplace.json` lost the `superpowers` tag as well as the two entries.
- Comments in `agent-install-plans.mts` and `hook-bridge.mts` were updated.
- One line and the alt text of the README were edited here, though the README was commit 8's.
- A second smoke install was run though the task did not ask for one.
- 83 files.

**Commit 7, `35942c7`**
- One check beyond the paths: the workflow stops when the source and the bundled dispatcher differ.
- The trigger gained the source file, and the failure text was reworded.
- This file was edited too.
- The workflow was run with bash on this machine, not on GitHub.

**Commit 8**
- Files the task did not name were edited, each for a sentence the split left wrong or short: `CONTRIBUTING.md`, `llms.txt`, `QUICKSTART.md`, `docs/THIRD_PARTY.md` and `docs/deferred.md`.
- The token projection was changed from the 4,500 of an earlier set to the 4,175 and 780 the second smoke run printed. That run read the commit-6 tree. `plugins/` has not changed since.
- `docs/deferred.md` got a new section, where the task asked only for sentences that had gone false.
- The count table below still shows the text at the base. It was not rewritten: a note above it says what holds now.

## Unpinned counts at this base

**State at commit 8.** Every pinned line, every captured line and every row of the table below was read again, and each holds its "after" value. Line numbers have moved, so find a line by its words. Two rows differ from the table: the `model-forward` row of `docs/skill-use-cases.md` stays, under an optional heading, and the character count on `docs/claude-code.md` is about 15,100. `evals/README.md` says 18 and 4.

Found at `2e77c87` on 2026-12-02 by grepping the docs, the landing page and the non-test sources for the skill, command, hook, plugin and listing counts, then testing each number two ways.

- One number was changed and the 20 `verify:all` checkers were run. 67 changes, one at a time: 12 were caught.
- The 55 that no checker caught were applied in two batches (51, then 4) and the full suite was run on each. It caught the captured installer demo, and the prose check's own test where every copy of a count in one file was wrong. It caught nothing else.

The files were restored byte for byte after each step, and `git status --porcelain` showed no tracked change at the end.

**Pinned. `npm run fix:counts` rewrites these.** `verify:all` fails when a file's claim is wrong everywhere in that file. Where a file states the count more than once, one wrong copy passes, so run the rewrite and read its output. The split was simulated in a scratch copy (4 skills and 4 commands removed) to see which lines the rewrite reaches:

- `package.json:4`, `llms.txt:3`, `.cloudplugin/marketplace.json:4`, `src/lib/plugin-metadata.mts:163` (the source of the generated manifests; the `.cloudplugin` line must match it word for word), `docs/landing/index.html:1614`.
- `README.md:233`, `CONTRIBUTING.md:294`, `docs/skills.md:1, 3, 13, 81, 109` and the "22 skills" and "23rd skill" on `:40`, `docs/skill-use-cases.md:5, 41`, `docs/using-this-plugin.md:105`.
- `docs/commands.md:7` and `:49` ("All 26 commands", "All 26 ship"). The fenced list on the same page is checked name by name and is edited by hand: `:36`, `:40`, `:45`, `:46`.

**Pinned by a test, and captured, not typed.** `demo/captures/demos.json:205` and `assets/readme/demo-install-dry-run.svg:3, 18` ("would write 22 skills"), with the description string at `src/bin/render-readme-assets.mts:302`. Refresh with `npm run build && node bin/capture-readme-demos.mjs`, then `node bin/render-readme-assets.mjs --write`.

**Unpinned. No checker and no test notices a wrong number on these lines.** Each is edited by hand, in the commit that changes the number or in commit 8.

| Line | Says today | After the split |
|---|---|---|
| `README.md:133` | alt text: "the 22 skills it would write" | 18, to match the captured image |
| `docs/claude-code.md:15` | Skills / commands `22 / 28` and `2 / 12` | `18 / 22` and `2 / 8`. Wrong today: the tree has 26 and 10 |
| `docs/claude-code.md:36` | uninstall removes "the 10 commands" | 8, plus the two an `--extras` install wrote |
| `docs/claude-code.md:42` | "14 registrations across the 13 scripts", "2 for a Skill call" | 13 across 12, and 1 |
| `docs/claude-code.md:44` | "33 names", "22 skills and 26 commands, 15 of which share a name", "the 48 files", "about 18,100 characters" | 28, 18 and 22, 12, 40, and a character count taken again |
| `docs/claude-code.md:67` | "The other 21 still ship" | 17 in the default plugin, 4 in `ci-extras` |
| `docs/claude-code.md:73` | "The marketplace lists five plugins" | six |
| `docs/commands.md:9` | "writes 10 of them", "the 11 commands without a same-name skill" | 8 and 10 |
| `docs/commands.md:51` | "writes 10 of them:" and the ten names | 8 names |
| `docs/discipline.md:60` | "registers 13 hook scripts" | 12 |
| `docs/skills.md:11` | "all 22, by tier" | 18 |
| `docs/skills.md:40` | "26 slash commands", "the 11 commands without a same-name skill" | 22 and 10 |
| `docs/skills.md:48` to `:69` | table rows numbered 1 to 22 | four rows leave, the rest renumber |
| `docs/skill-use-cases.md:15`, `:110` | "the other 23" | 17. Wrong today: 21. Line 110 is the `model-forward` row and leaves |
| `docs/skill-use-cases.md:31` | "ships **5 plugins**: 1 native + 4 vendored" | 6 |
| `docs/using-this-plugin.md:11` | "22 skills and 26 slash commands" | 18 and 22 |
| `docs/landing/index.html:1015` | "13 scripts" | 12 |
| `docs/landing/index.html:1037` | "13 of them on 14 hook registrations" | 12 on 13 |
| `docs/landing/index.html:1078` | "14 hooks. Four are on." | 13 hooks, three on |
| `docs/landing/index.html:1079`, `:1467` | "registers all 14" | 13 |
| `docs/landing/index.html:1102` | "14 hook registrations, 13 scripts" | 13 and 12 |
| `docs/landing/index.html:1107` to `:1199` | hook rows numbered 01 to 14; row 02 is `companion-preference` | row 02 leaves, the rest renumber |
| `docs/landing/index.html:1213` | "22 skills, 26 commands, 3 agents" | 18 and 22 |
| `docs/landing/index.html:1461` | "33 names with descriptions" | 28 |
| `docs/landing/index.html:1579` | "2 skills and 10 commands" | 8 |
| `evals/README.md:51` | "22 skills" with no split. Commit 4 added "(N in the default plugin and M in `ci-extras`)" | 22 stays; the split is 18 and 4. The grep below does not search this file |

How the "after" numbers were derived at this base: 22 skills less 4 is 18; 26 commands less 4 is 22; 15 names are shared by a skill and a command today, 3 of them move, leaving 12; listed names are 18 + 22 - 12 = 28; frontmatter files are 18 + 22 = 40; 11 commands have no same-name skill today, `companion-preference` moves, leaving 10. The generated `hooks.json` has 14 registrations over 13 scripts, and one registration and one script leave.

To find them again after the tree has moved:

```
grep -rnE '\b(22|18) skills|\b(26|22) (slash )?commands|\b(33|28) names|1[234] (hooks|hook scripts|hook registrations|registrations)|1[23] scripts|all (1[34]|22|18)\b|[Tt]he other [0-9]+\b|[0-9]+ / [0-9]+ \||(five|six|[56]) plugins|(the|and) [0-9]+ commands|writes [0-9]+ of them|[0-9]+ commands without' README.md QUICKSTART.md CONTRIBUTING.md llms.txt docs/*.md docs/landing/index.html
```

At this base it prints 33 lines: every line in the table above and the pinned prose lines beside them. It does not find the two numbered tables (`docs/skills.md:48` to `:69` and the landing hook rows), which carry row numbers and no count phrase.

## What changed from the judged plan

The judged plan was written against `feat/core-bundle` at `ca22236`. That work has merged, so the base is `origin/main` at `2e77c87`, and every `file:line` in the judged plan is found by its content, not its number.

- Its unpinned list had 10 lines. Three of them are pinned at this base: `docs/commands.md:7` and `:49` by `verify:command-count`, and landing `:1614` by `verify:skill-count`.
- The table above has the other 7 and the lines it did not have: `docs/claude-code.md:15`, `:42`, `:67` and `:73`, `docs/commands.md:9` and `:51`, `docs/discipline.md:60`, `docs/skills.md:11`, `:40` and the row numbers, `docs/skill-use-cases.md:15`, `:31` and `:110`, `docs/using-this-plugin.md:11`, and landing `:1015`, `:1037`, `:1079`, `:1102`, `:1467` and the hook rows.
- Its stale `CLAUDE.md` lines were 8, 9, 61 and 70 to 71. At this base they are 8, 9, 73 and 74. The line about open retirements no longer names a moved skill.
- It quoted 1,218 tracked files. This base has 1,254.

## Baseline

`origin/main` at `2e77c87`, on the owner's Windows machine, before any change on this branch. Counts read from the tree: 22 skills, 26 commands, 12 hook `.mjs`, 20 invariants.

| Check | Result |
|---|---|
| `npm run verify:all` | exit 0 |
| Full suite | 5,133 tests, 2 failing |

Both failures are time budgets, and both pass when the file is run alone:

- `test/hook.test.mjs:128`, "completes within 2000ms": 4,007 ms in the full suite, 1,341 ms alone.
- `test/observe.test.mjs:256`, "completes a single invocation in under 500ms (Windows budget)": 592 ms in the full suite, 127 ms alone.

The landing page claims 5,133 tests, which is what the run counted.

Which budgets fail changes from run to run. Two more full runs on 2026-12-02, made for the count list above with only those count numbers changed, each failed three tests on load, and not the same three: "completes within 2000ms" both times, a 5-second `spawnSync bash ETIMEDOUT` in `test/hook.test.mjs` on a different test each time, "reads 200 KB of separators as one token in under a second" in `test/config-guard.test.mjs` (1,435 ms), and "emits NDJSON responses on stdout" in `test/mcp-server.test.mjs`, which gives a spawned server 600 ms to answer. Read the assertion before calling a failure a regression.
