# Contributing to continuous-improvement

How to report a problem, change the code, and add a skill.

One distinction runs through this file. A skill or a slash command is text an agent reads: nothing checks that the agent followed it. Only a hook (a script under `hooks/`, or the logger `bin/observe.mjs`) runs as code, and only a hook can refuse a tool call. Write docs and skill text to match.

## Quick Start

You need Node.js 18, 20 or 22.

```bash
git clone https://github.com/naimkatiman/continuous-improvement.git
cd continuous-improvement
npm ci
npm test
```

`npm test` builds first, then runs every test file. You are set up when the summary line reports `fail 0`.

## The shortest path: change one skill

Changing the body of a skill that already exists takes four steps and touches two files. The body is everything below the frontmatter.

1. Edit `skills/<name>.md`. The core skill is the root `SKILL.md`.
2. Run `npm run fix:counts`. It runs the build, which copies your edit to `plugins/continuous-improvement/skills/<name>/SKILL.md`, the copy the plugin ships. After a body edit it writes no other file.
3. Run `npm run verify:all`. Every line must start with `OK`.
4. Commit the skill and its generated copy, each by path:

```bash
git add skills/<name>.md plugins/continuous-improvement/skills/<name>/SKILL.md
git commit -m "docs(skills): <what changed in <name>>"
```

An edit to the frontmatter changes more files, and `npm run fix:counts` in step 2 writes them. Add each one to the same commit: `git diff --stat` lists every file the command changed.

- **`summary`, `does` or `backed-by`**: the skill's rows in `docs/skills.md` and `skills/README.md` are written from these keys.
- **`description`**: the build rewrites the two catalogues made from it, `plugins/continuous-improvement/skills/README.md` and `docs/skill-catalog.html`. Its "Use when" sentence is a cell of the skill's row in `skills/README.md`. Its Law tag is the Law cell of the skill's row in `skills/README.md` and in the full table of `docs/skills.md`, and it decides the skill's row in the [Law Coverage Matrix](#law-coverage-matrix). Two more files can change. `docs/claude-code.md` states the character total of every name and description to the nearest hundred, so a longer or shorter description can carry it to the next hundred. The line under "Current numbers" in `evals/README.md` is written from a run of the routing eval against the descriptions.
- **A skill with no hand-written row in `docs/skill-use-cases.md`** has generated rows there, written from `summary` and the description.

After a description edit, run `npm run eval:routing` too: the prompts in `evals/cases/` are ranked against the description, and a reworded description can stop one of them reaching its skill. [evals/README.md](evals/README.md) says what a failure means.

You correct no table row and no number by hand. If you ran only `npm run build` after an edit to `summary`, `does` or `backed-by`, `npm run verify:all` fails, names the stale table, and names `npm run fix:counts` as the fix. After a description edit it fails the same way when a cell or a number that comes from the description moved, and passes when none did. Some tests assert on skill text: if you removed or reworded a sentence, run `npm test` as well, and a failure names the file and the string it expected. Adding a skill is the longer path: [Quick path: add a skill](#quick-path-add-a-skill).

## Ways to Contribute

### Report Issues
- Bug reports with reproduction steps
- Feature requests with use cases
- Documentation improvements

### Submit PRs
1. Fork the repo
2. Create a feature branch (`git checkout -b feat/my-feature`)
3. Write tests for new functionality
4. Run `npm run build` if you edited a source file (`src/`, `skills/`, `commands/`, `SKILL.md`). Run `npm run fix:counts` in its place if you edited the frontmatter of a skill or a command: it builds, then writes the tables and counts that come from the frontmatter
5. Run `npm run verify:all`. Every line must start with `OK`
6. Run `npm test`. All tests must pass
7. Commit with conventional format (`feat:`, `fix:`, `docs:`, etc.)
8. Open a PR against `main`. See [Pull Request Scope](#pull-request-scope) for the one-concern-per-PR rule

Adding a skill has its own shorter path: [Quick path: add a skill](#quick-path-add-a-skill). Editing one skill is shorter still: [The shortest path: change one skill](#the-shortest-path-change-one-skill).

### Pull Request Scope

**One concern per PR.** Every PR should answer one well-defined question: "Why is this change needed?" If the answer has multiple unrelated parts ("add feature X *and* refactor Y *and* regenerate build artifacts *and* update unrelated docs"), split it into separate PRs.

This rule extends the project's broader commit-hygiene principle:

> No bundled concerns: CI, tooling, and infra changes ship alone. Never in the same commit as product features.

Squash-merging is fine as long as each PR is one concern; merge-commit-merging is fine as long as each commit on the branch is one concern. Either way, **the unit of one-concern hygiene is the merge boundary, not just local commits**: clean local history can still produce a bundled merge.

#### PR Author Checklist

Before opening a PR, verify:

- [ ] **One concern.** The PR title fits the form `<type>(<scope>): <single observable outcome>` without "and" or commas. If you need a comma, split the PR.
- [ ] **Size budget.** ≤15 hand-edited source files OR ≤500 LOC of hand-edited source. Generated artifacts (bundle regen, lockfiles, snapshots) don't count toward the budget but must ride with the source change that produced them: never separately, never alongside unrelated source.
- [ ] **No drive-bys.** Edits unrelated to the stated concern get their own PR, even if they're small. "While I was here" is not a justification.
- [ ] **Bundle regen rule.** If a source change requires `npm run build`, the regenerated `bin/*.mjs`, `hooks/*.mjs`, `lib/*.mjs`, `test/*.test.mjs`, `.claude-plugin/` and `plugins/` files ship in the same PR as the source. `npm run verify:generated` rebuilds and fails on any uncommitted diff in those paths. CI runs the same check and adds `docs/skill-catalog.html`.
- [ ] **Skill mirror rule.** Edit a skill in `skills/<name>.md` (the core skill in the root `SKILL.md`), never in `plugins/`. `npm run build` deletes and rewrites `plugins/continuous-improvement/`, so an edit made there is lost. Commit the source and the regenerated `plugins/continuous-improvement/skills/<name>/SKILL.md` in the same PR. `npm run verify:skill-mirror` fails when the two copies differ.
- [ ] **Test/docs sync rule.** Tests that assert on prose content (`assert.match` against a `*.md` file like `README.md`, `CHANGELOG.md`, or any skill markdown) must ship in the same PR as the docs change adding the asserted substring. A rewrite of a docs file must keep every substring the tests assert on, or update the tests in the same PR. `npm run verify:docs-substrings` checks the manifest in `src/bin/check-docs-substrings.mts` and names the file and the missing string.

#### When you have multiple concerns

Sequence the PRs:

1. Land each source concern in its own PR. Each gets the bundle regeneration that its source change requires (one PR = source + its own regen output).
2. If unrelated companion skills, hooks, or commands need to ship, open separate PRs per concern. Stack them on top of each other if there are dependencies; otherwise open them in parallel.
3. Avoid the "feature-branch dumping ground" pattern: a long-lived branch that accumulates several unrelated changes and merges as one. If a branch is going to land more than one concern, split before merging.

A single PR that touches multiple skills (e.g. `proceed-with-the-recommendation`, `tdd-workflow`, `gateguard`), README mode descriptions, and bundle artifacts is **five concerns**, not one, even if every commit on the branch was clean locally. Five concerns get five PRs.

### Share Instinct Packs
Have a set of instincts that work well for a specific stack? Add them to `instinct-packs/`:

```json
[
  {
    "id": "your-instinct-id",
    "trigger": "when this happens",
    "body": "do this instead",
    "confidence": 0.6,
    "domain": "workflow"
  }
]
```

### Translate
Add a translated README to `docs/` as `README.<lang-code>.md`.

## Code Style

- Zero runtime dependencies (Node.js built-ins only at runtime). CI fails if `package.json` gains one
- TypeScript source lives in `src/` and compiled `.mjs` artifacts are committed in `bin/`, `hooks/`, `lib/`, and `test/`
- Tests use `node:test` and `node:assert/strict`
- Hooks run on every tool call, so keep them fast. `src/test/observe.test.mts` fails when one `bin/observe.mjs` call takes 500ms or more
- MCP server must work without any npm packages

## Architecture

> **Source of truth: `src/`, `skills/`, `commands/` and the root `SKILL.md`.** Edit `src/bin/*.mts`, `src/hooks/*.mts`, `src/lib/*.mts` and `src/test/*.test.mts` for code. The committed `bin/*.mjs`, `hooks/*.mjs`, `lib/*.mjs`, `test/*.test.mjs` and everything under `plugins/` are `tsc` and generator output. `npm run build` rewrites them, so a direct edit disappears. Full edit-then-build workflow in [Editing the CLI / MCP server / linter](#editing-the-cli--mcp-server--linter) below.

```
SKILL.md                    → The core skill: the 7 Laws as text an agent reads
skills/*.md                 → Source for the other bundled skills, one file per skill
commands/*.md               → Source for the Claude Code slash commands
src/bin/*.mts               → TypeScript source for the CLIs, the MCP server, the tool-call
                              logger (observe.mts), the generators and the verify lints
src/hooks/*.mts             → TypeScript source for the hook scripts
src/lib/*.mts               → TypeScript source for runtime modules and shared plugin metadata
src/test/*.mts              → TypeScript source for the test suite
bin/*.mjs                   → Committed build output of src/bin/*.mts
                              bin/observe.mjs appends one redacted row per tool call to the local log
hooks/*.mjs                 → Committed build output of src/hooks/*.mts
                              hooks/gateguard.mjs denies destructive commands and blind edits
                              hooks/session.mjs prints saved lessons at session start
lib/*.mjs                   → Committed build output of src/lib/*.mts
test/*.test.mjs             → Committed build output of src/test/*.mts
plugins/                    → Generated plugin bundle and manifests (deleted and rewritten by the build)
hooks/observe.sh,
hooks/session.sh            → Legacy bash scripts from older installs. No current install wires them:
                              the plugin's hooks.json and the npm installer call the .mjs files
```

Which hook runs on which event, with its default and its switch, is the table under "What turns on, what it costs, how to turn it off" in [docs/discipline.md](docs/discipline.md#what-turns-on-what-it-costs-how-to-turn-it-off).

The images under `assets/readme/`, which the README and the pages under `docs/` show, are drawn by `node bin/render-readme-assets.mjs --write` from real runs captured by `node bin/capture-readme-demos.mjs`, and the pillars image from the loop's own table in `src/lib/loop-stages.mts`. `node bin/check-agent-matrix.mjs --write` writes the agents map, the agent table and the loop table. A test fails when one drifts. `npm run fix:counts` runs the capture and the drawing after it has written the counts, and each writes only the files that changed.

The root `AGENTS.md` is `CLAUDE.md` with the file names swapped, and `src/test/rules-files-sync.test.mts` fails when they differ, so edit `CLAUDE.md` and regenerate `AGENTS.md` from it with three replacements in this order: `~/.claude/CLAUDE.md` becomes `~/.codex/AGENTS.md`, then every `CLAUDE.md` becomes `AGENTS.md`, then every `claude.md` becomes `agents.md`.

### Editing the CLI / MCP server / linter

**Do not edit `bin/*.mjs`, `hooks/*.mjs`, `lib/*.mjs`, `test/*.test.mjs`, or anything under `plugins/` directly.**
They are generated. `npm run verify:generated` fails when committed build
artifacts differ from what the source produces, and CI runs the same check.

Workflow:

```bash
# 1. Edit the TypeScript source
$EDITOR src/bin/install.mts

# 2. Regenerate the committed artifacts
npm run build

# 3. Confirm the source and its generated files changed together
git diff --stat     # expect src/bin/install.mts and bin/install.mjs, plus any bundle copy under plugins/
```

Reusable runtime modules live in `src/lib/*.mts` and compile to `lib/*.mjs`.
The `lib/` directory is listed in `package.json` `files`, so they ship with the npm tarball.

## Evolution — adding a new skill

A skill is one Markdown file in [`skills/`](skills/) plus one case file in [`evals/cases/`](evals/cases/). You write those two by hand. `npm run fix:counts` then writes every table row and every stated count that comes from the skill files, from the files on disk. `npm run verify:all` fails when one of those rows or counts is stale in a doc or a manifest. The repository ships 22 skills today.

A new skill also changes the README's dry-run picture, which shows a recorded run of the installer listing the skills it would write. The same command records that run again, draws the picture, and sets the skill count in the picture's caption and alt text from the recording. `npm run verify:all` checks the alt text against the recording. It does not read the picture file and does not run the installer: `npm test` does both. A count edited by hand in the caption of `assets/readme/demo-install-dry-run.svg` passes `npm run verify:all` and fails `npm test`, whose message names `node bin/render-readme-assets.mjs --write`. `npm run fix:counts` runs that command too. What stays by hand is listed under [What is not automated](#what-is-not-automated-the-honest-limits).

### Quick path: add a skill

Two files written by hand, one command, then the checks. Four steps. Each ends in something you can check.

**1. Write `skills/<your-skill>.md`.** Start with this frontmatter, then write the body as instructions to the agent.

```yaml
---
name: <your-skill>
tier: "2"
description: "<What the skill has the agent do>. Use when <the situation that should load it>. Not for <the nearby case it should stay out of>. Guidance for Law N (<law name>)."
summary: >-
  <At most 160 characters: the skill's cell in the short table of docs/skills.md>
does: >-
  <What the skill tells the agent to do: its cell in the full table of docs/skills.md and its row in skills/README.md>
backed-by: >-
  <The script, hook or MCP tool behind the skill, and whether it is off by default>
---
```

`name`, `tier`, `description`, `summary` and `does` are required. `name` is the file name without `.md`, so name the file in lowercase letters, digits and single hyphens, at most 64 characters: `hook-review.md`, not `hook_review.md`. Delete the two `backed-by` lines when no code backs the skill: the tables then print "Prose". The rules for each key are under [Frontmatter rules](#frontmatter-rules). Done when the file exists, the five required keys are filled in, and `backed-by` is either filled in or gone.

**2. Write `evals/cases/<your-skill>.json`** with at least 3 positive and 2 negative prompts. A positive prompt is something a user would type that should load your skill. A negative prompt sounds close but belongs to another bundled skill, which you name as its `owner`. Write them in a user's words before you look at the scores, and do not copy phrases from your description. [evals/README.md](evals/README.md) has the file format.

```bash
node bin/eval-routing.mjs --skill <your-skill>
npm run eval:routing
```

Both commands read `skills/*.md` and the case files directly, so neither needs a build. The first shows every prompt of your skill with its rank, its score and the top three skills. When a realistic prompt does not reach your skill, change the description, not the prompt.

One failure is not about your description. A negative prompt prints `FAIL  owner <skill> rank N`, and the line under it lists the top three. When the owner is not among those three, the owner's own description does not reach the prompt, so the prompt tests that description and not yours: your skill would have to score below a skill that barely scores. Replace the prompt with one the owner ranks in its top three, still in a user's words, and say in the commit which prompt you replaced. When the owner is in the top three and your skill is above it, the description is yours to change. [When a prompt fails](evals/README.md#when-a-prompt-fails) has both rows.

The second runs the prompts of every skill against every description, yours included. Run it too, because the first judges only your skill's prompts: your new description can take a prompt from another skill, and only the full run shows it. It can fail in two ways.

- A prompt no longer reaches its skill. The run prints `FAIL positive` or `FAIL negative` with the prompt and the top three skills, and [When a prompt fails](evals/README.md#when-a-prompt-fails) says what to change.
- Every prompt passes and the last line still says `FAIL routing: 0 failing prompt(s)` and `rank-1 rate below the floor`. A prompt passes when its skill is in the top three, and the floor counts the prompts whose skill is first. Your skill's prompts are added to the total, so the rate falls when your skill is first on few of them, or when your description comes first on a prompt that used to rank its own skill first. Under the `FAIL rank-1 rate` line the run lists every prompt whose skill is not first, with the skill that is. Look for your skill's name in that list: at the start of a line it is one of your prompts, and after `first is` it is a prompt you took. [When the rank-1 rate is below the floor](evals/README.md#when-the-rank-1-rate-is-below-the-floor) says what to change.

Settle the description in this step, because step 3 writes the tables and counts from it. Step 3 does not stop on a failing prompt: it writes the number of failing prompts into [evals/README.md](evals/README.md), and `npm run verify:all` passes with that line. Done when the first line of the first command counts every prompt as passing, as in `positive 3/3, negative 2/2`, and the second command ends with `OK routing`.

**3. Run the one command.**

```bash
npm run fix:counts
```

It builds, writes every generated table, list and count, records the README's demo runs again, draws the pictures from them, and builds again. It prints one `wrote <file>` line per file whose tables, sentences, recording or picture it changed and one `fixed <file>` line per count string it changed. For a new skill it writes:

- the skill's row in both tables of [docs/skills.md](docs/skills.md) and in its tier table in [skills/README.md](skills/README.md), from `summary`, `does`, `backed-by`, the tier, the Law tag and the "Use when" sentence
- the skill's name in the [Law Coverage Matrix](#law-coverage-matrix) below, in the row of each Law the description is tagged with
- a row for the skill in [docs/skill-use-cases.md](docs/skill-use-cases.md), in the block that closes section 3, and in the block below the spine table when the skill is tier 1
- the numbers of the routing eval in [evals/README.md](evals/README.md)
- the skill count in every doc sentence and manifest that states it, the tier breakdown and the ordinal of the next skill. [What `npm run fix:counts` rewrites](#what-npm-run-fixcounts-rewrites) lists the strings
- the README's dry-run picture, in three files: `demo/captures/demos.json`, the recorded run of the installer, which now lists one more skill; `assets/readme/demo-install-dry-run.svg`, the picture drawn from it, with the new count in its caption; and the same count in the picture's alt text in `README.md`
- through the build, the bundle copy `plugins/continuous-improvement/skills/<your-skill>/SKILL.md`, the bundled `plugins/continuous-improvement/skills/README.md`, `docs/skill-catalog.html` and the plugin manifests

You edit no table row, no count and no picture by hand, and you run no capture command. There is one exception: when your `backed-by` names a file under `scripts/`, add your skill's name by hand to the "Cited by" cell of that script's row in `scripts/README.md`. `npm run verify:all` stops in `verify:scripts-citation-drift` and names the row until you do. To change a row, change the frontmatter and run the command again. The row in docs/skill-use-cases.md is the one place where you can say more than the frontmatter does: add a hand-written row for the skill to the group that fits in that file, run `npm run fix:counts` again, and the generated row goes away.

If `name`, `summary`, `does`, `backed-by` or the "Use when" sentence is missing or breaks a rule under [Frontmatter rules](#frontmatter-rules), or a key is misspelt, the command writes no table and no count, names the file and the key, and exits 1. It does the same when the case file of step 2 is missing or breaks a rule, and names that file. The build that runs first has by then written its own files (the bundle copy, the bundled skills README and `docs/skill-catalog.html`), and no table, count, recording or picture has changed. Fix the file and run the command again.

Two rules do not stop the command: `tier` and the Law tag. With a `tier` that is missing or is not one of the five values, or a description with no Law tag, the command exits 0 and writes the tables and counts from the file as it stands. `npm run verify:all` then fails in `verify:skill-tiers` or `verify:skill-law-tag` and names the file. Correct the key and run `npm run fix:counts` again.

The command can also stop later, at its recording step, with `FAIL readme-demos: demo/captures/demos.json was not written`. The installer's dry run did not exit 0, and the line quotes what the installer printed, which names the skill or command file it could not read. The check that runs before any table or count is written already reports the two causes it knows, a wrong `name` and a command file with no `description`, so this stop means a cause that check does not read. The tables and counts are written by then, and the recording and the pictures are as they were. Correct the file the line names and run the command again.

`fix:counts` also exits 1 when it cannot tell which number in a file is the count: the phrase is missing from the file, or the file states two different old values. Its output names the file and the exact string it expects. Write that string into the file by hand and run the command again. Done when the command exits 0. A second run then prints no `wrote` line and no `fixed` line.

**4. Check, then commit.**

```bash
npm run verify:all
npm run eval:routing
npm test
git diff --stat
```

`npm run verify:all` must print `OK` on every line and end with a clean typecheck. It stops at the first lint that fails. If you skipped step 3, that lint is `verify:skill-count-prose`: it names each file that states the old skill count and the string it expects there. If you edited the skill file after step 3 and ran nothing, it is `verify:skill-mirror`: it names the skill and both of its copies, because the copy under `plugins/` is now older than your file. The last line of both names `npm run fix:counts`. Run that command again. Do not edit the copy under `plugins/` by hand. A third lint can fail for a new skill, `verify:scripts-citation-drift`, when `backed-by` names a script: step 3 says what to add.

`npm run eval:routing` must end with `OK routing`, as it did in step 2. `npm run verify:all` does not fail on a failing prompt, so this command and `npm test` are the two that do: `test/skill-routing.test.mjs` runs the same eval, and CI runs the suite on every pull request. If you change a description now, run `npm run fix:counts` again.

`npm test` must report `fail 0`. On a loaded machine a test with a time budget can fail in a full run with nothing wrong. It has happened in `test/hook.test.mjs`, `test/observe.test.mjs` and `test/mcp-server.test.mjs`. Run that file alone with `node --test test/<file>`, and it counts as passing when it passes there. CI on Linux is what a pull request is held to. Some tests assert on doc text: a failure names the file and the string it expected. One suite, `the demo capture` in `test/render-readme-assets.test.mjs`, runs the installer's dry run again and fails when it prints something the recording does not hold. After step 3 it passes, because the command recorded the run with your skill in it. It fails if you ran only `npm run build` after adding the skill, and `npm run fix:counts` is the fix. The suite had the same number of tests before and after a skill was added, so the test count the docs state stays as it is.

Then stage by explicit path and commit:

- your two files, `skills/<your-skill>.md` and `evals/cases/<your-skill>.json`
- the bundle copy, `plugins/continuous-improvement/skills/<your-skill>/SKILL.md`. It is a new file, so `git diff --stat` does not list it
- every file `git diff --stat` lists. `npm run fix:counts` wrote each of them, the recording and the picture included

```bash
git commit -m "feat(skills): add <your-skill>, guidance for Law N"
```

Done when `npm test` reports `fail 0`, `npm run verify:generated` exits 0 after the commit, and `git status --short` lists no file from this change.

### Two skill changes at once

The generated tables and counts are committed, so two pull requests that each add a skill both rewrite the same count strings. A pull request must be up to date with `main` before it merges, so the second one meets the first after it lands:

1. Merge `main` into your branch. Expect conflicts in generated text, because both changes put a row at the same place: the full table of `docs/skills.md`, the generated block of `docs/skill-use-cases.md`, the routing numbers in `evals/README.md` and the character count in `docs/claude-code.md`.
2. Inside a generated block or a count, take either side whole. Do not merge the two by hand: the next step writes the block again. Hand-written text in the same file is merged the usual way.
3. Commit the merge, then run `npm run fix:counts`. It writes every block and count again from the files now on disk. Files that did not conflict still state the old count until it runs (both sides said 22 to 23, and there are now 24 skills), and `npm run verify:all` fails in `verify:skill-count` until then.
4. Run `npm run eval:routing`. Two descriptions that each passed alone can together push another skill's prompt out of the top three. The command names the prompt. Change your own description, not the prompt, and run `npm run fix:counts` again.
5. Run the checks of step 4 again.

This was tried with two new skills merged in turn: the four conflicts above, the same tree whichever side was taken, 24 skills stated everywhere after one `npm run fix:counts`, and one routing prompt that step 4 caught. Commit the merge before `npm test`: three tests of `test/reconcile.test.mjs` read the checkout they run in and fail while a merge is in progress.

### Quick path: add a slash command

One file written by hand, then the same command. A command needs no skill of the same name, and a skill needs no command.

**1. Write `commands/<name>.md`.** After `name` and `description`, its frontmatter takes these keys:

```yaml
summary: >-
  <The command's line in docs/commands.md, in the third person, at most 62 characters>
group: <memory | git | planning | orchestration | reference>
needs: <mcp | clone>
law: "<N>"
```

`summary` and `group` are required, and so is `description`. Write the description on the key's own line, as in `description: "<what the command does>"`. The installer reads that line and refuses the whole package when one command has none, so the check fails on a command with no `description`, with an empty one, or with one written as plain text on the line after the key. It does not catch a `>-` block: the installer's reader accepts one and takes `>-` itself as the text, so keep the description on the key's line. `name` is the file name without `.md`, under the rule for a skill's `name`. `summary` follows the rules of a skill's `summary`: a `>-` block, no `|`, and "the user" where the sentence means the person at the keyboard. Its limit is 62 characters, the width of the list. `group` is the heading the line goes under, one of the five names above. `needs` is optional: `mcp` prints `[MCP]` and is for a command whose body calls a `ci_` tool of the MCP server, and `clone` prints `[clone]` and is required when the body runs `node bin/<script>.mjs` and the plugin bundle does not ship that script. Flags between `node` and the path change nothing: `node --no-warnings bin/<script>.mjs` counts too. `law` is optional: it names the Laws the command is listed under in the [Law Coverage Matrix](#law-coverage-matrix), for a command whose description carries no Law tag. Write one digit in quotes, or `"5 + 7"` for two, each Law once. A row that already lists a skill of the same name does not list the command again. Delete the `needs` and `law` lines you do not use.

**2. Run `npm run fix:counts`.** It writes the command's line into the "Slash commands" list of [docs/commands.md](docs/commands.md), writes the command into the matrix when it carries a Law, sets both `All N` counts in that section, and sets the command count in every sentence that states it. [What `npm run fix:counts` rewrites](#what-npm-run-fixcounts-rewrites) lists the strings. The build copies the file to `plugins/continuous-improvement/commands/<name>.md`. You do not edit the list by hand. When a key is missing or breaks a rule, the command writes no list and no count, names the file and the key, and exits 1.

**3. Check, then commit.** Run `npm run verify:all` and `npm test`. Stage `commands/<name>.md`, its bundle copy `plugins/continuous-improvement/commands/<name>.md` (a new file, so `git diff --stat` does not list it) and every file `git diff --stat` lists. A new command left the dry-run picture and the number of tests as they were.

One list is still yours. The docs say the npm installer writes 10 commands, which is the length of `COMMAND_FILES` in `src/bin/install.mts`. A command joins that list by hand, and so do the sentences that state the 10.

### Frontmatter rules

- **`name`**: the file name without `.md`, in lowercase letters, digits and single hyphens, at most 64 characters: `hook-review`, not `hook_review`, `HookReview` or `hook--review`. That is the strictest rule among the agents the installer copies skills for. Write the value on the key's own line. The installer refuses the whole package when one skill or command has a `name` that is not its file name or holds another character, so the check fails on both, and on a file with no `name`. A file copied from another skill that keeps that skill's `name` fails the same way. For the root `SKILL.md` the name is `continuous-improvement`.
- **`tier`**: one of `core`, `featured`, `"1"`, `"2"`, `companion`. `core` is the root `SKILL.md` and `featured` is `proceed-with-the-recommendation`; a new skill takes `"1"`, `"2"` or `companion`. The tier is a catalogue label. It decides which section of the generated `plugins/continuous-improvement/skills/README.md` and `docs/skill-catalog.html` lists the skill, and which number in the tier breakdown it adds to. It does not change what is installed or loaded: every skill ships in the plugin bundle.
- **`description`**: the only text an agent sees when it decides whether to load the skill. Lead with what the skill has the agent do, then say when to use it, then what it is not for.
- **Law tag**: the description must contain a Law tag somewhere. `verify:skill-law-tag` accepts `Law 1` to `Law 7`, `all 7 Laws` or `Law activator`, in any position and any letter case. Phrase it as what the skill is: `Guidance for Law 4 (Verify Before Reporting)`. The tables and the [Law Coverage Matrix](#law-coverage-matrix) read the tag in this order. The words `all 7 Laws` put the skill in the All 7 row and in no other. Next comes `Law activator`. Then the short form `Law N + M`, which gives exactly those two Laws and nothing else the description names. Otherwise every `Law N` the description names is a Law of the skill, so a description that names two is listed under both. One case is read differently: a description that says `Guidance for Law N` (or the older `Enforces Law N`) and does not say `Guidance for all 7 Laws` or `Enforces all 7 Laws` is tagged with its numbered Laws, and the words "all 7 Laws" elsewhere in it are not the tag. "Has the agent score a run against all 7 Laws. Use when a run is over. Guidance for Law 5 (Reflect After Every Session)." is a Law 5 skill. With "Covers Law 5" in place of the last sentence, the same description is an All 7 skill. No lint reads which of the two you meant, so read the skill's Law cell in `docs/skills.md` after `npm run fix:counts`.
- **`summary`**: the text for the skill's "What it describes" cell in the short table of [docs/skills.md](docs/skills.md). At most 160 characters.
- **`does`**: what the skill tells the agent to do. It is the text for the "What it tells the agent to do" cell in the full table of [docs/skills.md](docs/skills.md) and in the skill's row in [skills/README.md](skills/README.md). It must not name a file under `scripts/`: `verify:scripts-citation-drift` reads `skills/README.md` as a skill file, so a script named in that row would count as a citation. Name the script in `backed-by`.
- **`backed-by`**: the script, hook or MCP tool behind the skill, and whether it is off by default. It is the text for the "Backed by" cell in the short table of [docs/skills.md](docs/skills.md) and the "Code behind it" cell in the full table. Leave the key out when no code backs the skill, and both cells say "Prose". Every path under `hooks/`, `scripts/`, `bin/` or `lib/` that it names in backticks must exist. That holds for a path that is one word of a backticked command too: in `node bin/x.mjs --write` the check reads `bin/x.mjs`. Write a folder with a trailing slash (`scripts/`). A path with `*` or `?` is a glob, and it must match at least one file (`hooks/*.mjs`), or one folder when it ends in a slash. A word the check cannot read as a path in this repository is not checked: one that starts with a variable or with `~`, or holds a brace or a colon. A file under `scripts/` that it names is a citation: `verify:scripts-citation-drift` fails until the "Cited by" cell of that script's row in `scripts/README.md` lists the skill, and `npm run fix:counts` does not write that cell.
- **Rules for `summary`, `does` and `backed-by`**: write each as a `>-` block, the key and `>-` on one line and the text on the next line, indented two spaces. The text holds backticks, colons and brackets, and a block needs no quoting for them. No `|`, because it ends a table cell. No relative Markdown link, because the text is printed in files in different folders: name the path in backticks or link to an `https://` address. No "you" or "your": write "the user". The frontmatter ships inside the skill file and the agent reads that file, so "you" there speaks to the agent when the sentence means the person at the keyboard.
- **"Use when"**: the description must contain a sentence that starts with "Use when". The skill's row in [skills/README.md](skills/README.md) prints it in the "Use it when" column, without those two words. The sentence ends at its first full stop that a space follows. A full stop inside a file name (`task_plan.md`) does not end it, and one after an abbreviation does: write "for example", not "e.g.". The lint fails when it can see the cut: the sentence ends on "e.g." or "i.e.", it leaves a round bracket or a backtick open, or the text after it starts with a lower-case letter. It does not see any other early full stop, so read the row after `npm run fix:counts`.
- **Misspelt keys**: the check fails on a key that is a near miss of a key it knows. A near miss is another letter case (`Summary`), an underscore for the hyphen (`backed_by`), or one slip of the hand: a letter missing, added or changed, or two letters swapped (`sumary`, `backed-bye`, `dose`). The line names the file, the key and the key it probably meant. Nothing reads a misspelt key, so without this rule the tables would be written as if the key were absent: `backed_by` would print "Prose" for a skill that has code behind it. Any other key the check does not know is left alone, because agents' loaders read keys of their own, such as `allowed-tools` or `model`. The known keys are `SKILL_KEYS` and `COMMAND_KEYS` in `src/lib/catalog.mts`: add a key there if the check takes a real one for a slip.
- **What checks the rules above**: `node bin/check-generated-docs.mjs`, the second command of `npm run verify:skill-count-prose`, checks `name`, `summary`, `does`, `backed-by`, the "Use when" sentence and misspelt keys. It names the file and the key that broke a rule. `npm run fix:counts` runs the same check before it writes, so one of those stops it too. `tier` is checked by `verify:skill-tiers` and the Law tag by `verify:skill-law-tag`. Both run in `npm run verify:all` and neither runs in `npm run fix:counts`: with one of those two wrong the command exits 0 and writes, and `npm run verify:all` is what fails and names the file.
- **A command file** takes `description`, `summary`, `group` and the optional `needs` and `law`. Their rules are under [Quick path: add a slash command](#quick-path-add-a-slash-command), and the same check reads them. Of the description it asks only that the key's own line holds text: a command needs no "Use when" sentence and no Law tag. The rules for `name` and for misspelt keys hold there too: `Needs` or `laws` fails, with the key it probably meant.
- **Do not write "Enforces" for a prose skill.** A skill enforces nothing. Use "enforces", "blocks", "denies" or "prevents" only for something a file under `hooks/` does, and name that file in the same sentence. Some existing descriptions still open with "Enforces Law N"; do not copy them.
- **Body**: write steps the agent can check, and say what "done" looks like for each. When the body names another skill, say in a few words what to do if that skill is not installed, because a skill can be installed on its own.

### What the build does for you automatically

- **Mirrors source → bundle** (`bin/generate-plugin-manifests.mjs`): copies `skills/<name>.md` to `plugins/continuous-improvement/skills/<name>/SKILL.md`
- **Regenerates plugin manifests** from `package.json` and `src/lib/plugin-metadata.mts`
- **Re-renders** [`plugins/continuous-improvement/skills/README.md`](plugins/continuous-improvement/skills/README.md) and `docs/skill-catalog.html` from each skill's frontmatter (do not edit either by hand: `node bin/check-generated-docs.mjs` renders both again and fails with `Run: npm run build` when a file differs)

### What `npm run fix:counts` rewrites

It runs six things, in this order:

1. `npm run build`, so the bundle copies and the two catalogues are current before anything is counted.
2. `node bin/check-generated-docs.mjs --write`, which writes the generated blocks and the pinned counts in the two tables below.
3. The `--write` mode of the three count lints, `bin/check-skill-count.mjs`, `bin/check-skill-count-prose.mjs` and `bin/check-command-count.mjs`, which write the strings in the list below the tables.
4. `node bin/capture-readme-demos.mjs`, which runs the README's demos against the code step 1 built and writes `demo/captures/demos.json` when a run printed something the file does not hold. It never records an installer dry run that did not exit 0: it then writes nothing, prints what the installer printed, and the command exits 1.
5. `node bin/render-readme-assets.mjs --write`, which draws the pictures under `assets/readme/` from that file, writes the cross-agent panel of `docs/landing/index.html`, and sets the skill count in the alt text of the dry-run picture in `README.md`. It writes only the files that changed.
6. `npm run build` again, so the plugin manifests carry the new numbers.

Steps 4 and 5 are described under [The recording and the pictures](#the-recording-and-the-pictures) below. Steps 2 and 3 derive their numbers from the files on disk and rewrite only the blocks and strings below. They find a count by the words around the number, never by the number alone, and they change the digits (and the ordinal suffix) and nothing else on the line.

**The generated blocks.** Each block sits between a `<!-- generated:<id>:start ... -->` line and a `<!-- generated:<id>:end -->` line, and step 2 replaces what is between them. The start line says what the block is written from and what you edit to change it. That is the frontmatter of a skill or command file for most blocks, a description or a case file for the routing numbers, and a hand-written row or the skill file for the two blocks of `docs/skill-use-cases.md`. Text outside the markers is not touched. If a skill or command file breaks a frontmatter rule that step 2 checks (every rule but `tier` and the Law tag), a skill has no case file or its case file breaks a rule, or a doc has lost a marker pair, step 2 writes no file, names what is wrong, and the command exits 1.

| File | Marker id | What the block holds | Written from |
|------|-----------|----------------------|--------------|
| `docs/skills.md` | `skills-by-tier` | The short table | `summary`, `backed-by` and the tier of each skill file |
| `docs/skills.md` | `skills-full` | The full table | `does`, `backed-by`, the tier and the Law tag |
| `skills/README.md` | `tier-featured`, `tier-1`, `tier-2`, `tier-companion` | The four tier tables | `does`, the "Use when" sentence of the description and the Law tag |
| `docs/commands.md` | `command-list` | The fenced list in the "Slash commands" section | `summary`, `group` and `needs` of each `commands/<name>.md`: groups in a fixed order, commands by name inside a group |
| `CONTRIBUTING.md` | `law-matrix` | The table under [Law Coverage Matrix](#law-coverage-matrix) | The Law tags of the skill descriptions, and the `law` key or the Law tag of each command |
| `evals/README.md` | `routing-stats` | One line under "Current numbers" | A run of the routing eval: skills, case files, prompts, the rank-1 rate and the most similar pair of descriptions |
| `docs/skill-use-cases.md` | `spine-unplaced` | Below the spine table, a row for each core, featured or tier-1 skill that has no hand-written row | `summary`, the tier, the Law tag and the "Use when" sentence |
| `docs/skill-use-cases.md` | `use-cases-unplaced` | To close section 3, a row for each skill that has no hand-written row | The "Use when" and "Not for" sentences of the description |

In `docs/skill-use-cases.md` a skill counts as having a row when a table row between the nearest `## ` heading above the block and the block opens with its backticked name. When every skill has one, the block is one sentence.

**The pinned counts.** Step 2 also sets these strings. The letters stand for numbers: N skills, M commands, K commands with no skill of the same name, S names a skill and a command share, J names in all, F skill and command files, T skills in the spine (the core skill, the featured skill and the tier-1 skills), A agent definitions, D skills the recorded dry run of the installer lists.

| File | Pinned string |
|------|---------------|
| `README.md` | `D skills it would write`, in the alt text of the dry-run picture |
| `docs/skills.md` | `N skills and M slash commands` and `K commands without a same-name skill` |
| `docs/commands.md` | `K commands without a same-name skill` |
| `docs/skill-use-cases.md` | `T skills are the minimum set` and `T-skill spine` |
| `docs/using-this-plugin.md` | `N skills and M slash commands` |
| `docs/claude-code.md` | The `Skills / commands` row of the install table, `adds J names to the listing`, `N skills and M commands, S of which share a name`, `about X characters of names and descriptions` (to the nearest hundred) and `frontmatter of the F files` |
| `docs/landing/index.html` | `N skills, M commands, A agents` and the `J names` after "Skill and command listing:" |

D is the one number in this table that is not counted from the skill and command files. It is read from the line `would write D skills` in `demo/captures/demos.json`. After a skill is added, step 2 still reads the old recording and leaves the alt text as it is. Step 4 records the new run, and step 5 writes the new D into the picture's caption and its alt text. `npm run verify:all` then checks the alt text against the recording, and `npm test` checks the recording against a fresh run.

**The strings the three count lints write** in step 3:

- **`N bundled skills`** in `package.json`, `llms.txt`, `.cloudplugin/marketplace.json` and `src/lib/plugin-metadata.mts` (the build writes the plugin manifests from that file), and the "Bundled skills" cell in `docs/landing/index.html`.
- **`N skills`** in `README.md`, `docs/skills.md`, `docs/skill-use-cases.md` and this file.
- **`N-skill catalog`** in `docs/skills.md` and `docs/using-this-plugin.md`.
- **The tier breakdown** (`1 core + 1 featured + A tier-1 + B tier-2 + C always-bundled`) in `README.md`, `docs/skills.md` and `docs/skill-use-cases.md`.
- **The ordinal of the next skill** (as in "Adding a Nth skill") in `README.md` and `docs/skills.md`.
- **`All N commands`** and **`All N ship`** in the "Slash commands" section of `docs/commands.md`.

On a tree whose tables and counts are right the command changes no file. When the phrase is missing from a file, or the file states two different old values for it, the command exits 1 with the same line the lint prints: the file and the string it expects. Write the string in and run the command again. A count lint leaves that one file alone. `check-generated-docs` writes no file at all until the string is there, as it does for a broken frontmatter key. `N skills` and the ordinal are common words, so they are rewritten only where N is the old total that a tier breakdown or a catalog title states, and never inside an HTML tag. Where that old total is known, they are rewritten in every sentence of the file, also when one sentence already states the new total: step 2 has by then set `N skills and M slash commands` in `docs/skills.md`, and the other sentences of that file follow in step 3. A sentence about some other number of skills is left as it is. The count lints also leave the alt text of the README's dry-run picture alone, and a total stated only inside an HTML tag does not count as the file stating it: that alt text states what the recording shows, and step 5 writes it.

#### The recording and the pictures

Step 4 runs each demo the README shows in a temp folder with its own home directory, against the code in this checkout, and compares the output with `demo/captures/demos.json`. It writes the file and prints `wrote demo/captures/demos.json` only when something differs. For a new skill the difference is one line: the installer's dry run prints `would write D skills` with D one higher.

Step 4 refuses one run. When the installer's dry run does not exit 0, it prints `FAIL readme-demos: demo/captures/demos.json was not written`, with what the installer printed, leaves the file as it was, and the command exits 1 before step 5. The installer exits 1 when it cannot read a skill or command file of the bundle. Step 2 reports the known causes first, by file and key, and then writes no table and no count: a `name` that is not the file name or holds a character the installer refuses, and a command file with no `description` on the key's own line. A skill file with no description stops there too, on the "Use when" sentence. A cause step 2 does not check still reaches step 4 and stops the command there. Correct the file and run the command again.

Step 5 draws every picture from that file and writes the ones that changed, each with a `wrote` line. For a new skill those are `assets/readme/demo-install-dry-run.svg` and `README.md`. The picture's caption and its alt text state D in the words `D skills it would write`, and both take D from the recorded line, so the picture, its caption and its alt text cannot state different counts. If the recording holds no such line, step 5 stops with an error that names the capture command and draws nothing.

The two steps add about four seconds to the command. On a tree whose recording is current they write no file and print one `OK` line each.

`fix:counts` is not a lint and is not part of `verify:all`.

### What the lints check on a skill change

`npm run verify:all` (20 invariants + typecheck) is the gate for the lints. `npm run eval:routing` and `npm test` are the other two checks of step 4. The chain is the `verify:all` script in [`package.json`](package.json). These are the lints a skill change usually meets:

| Lint | Fails when |
|------|------------|
| `verify:skill-mirror` | a bundle copy `plugins/continuous-improvement/skills/<name>/SKILL.md` differs from its source `skills/<name>.md`, or its source is gone. It starts from the bundle copies, so it does not see a new skill file that has no bundle copy yet: it prints `OK` for the pairs it found. `verify:skill-count-prose` fails on that state, because the docs still state the old total |
| `verify:skill-tiers` | a skill has a missing or unrecognized `tier:` value |
| `verify:skill-law-tag` | a skill's description contains no Law tag (the core skill is exempt) |
| `verify:skill-count` | the manifests, `package.json`, `llms.txt` or the landing page state a different "N bundled skills" than the bundle holds |
| `verify:skill-count-prose` | `README.md`, `docs/skills.md`, `docs/skill-use-cases.md`, `CONTRIBUTING.md` or `docs/using-this-plugin.md` states a stale total, tier breakdown or next-skill ordinal, or states the right one only inside an HTML tag. It also runs `node bin/check-generated-docs.mjs`, which fails on five things. A row key that is missing, malformed or misspelt: the `name` of a skill or command file when it is not the file name or holds a character the installer refuses, `summary`, `does` or `backed-by` of a skill file, the "Use when" sentence of a description, `description`, `summary`, `group`, `needs` or `law` of a command file, a key that is a near miss of a known one, or a skill with no routing case file. A prompt of the routing eval that fails is not among them: the check writes and compares the number of failing prompts, and `npm run eval:routing` and `npm test` are what fail on one. A stale generated block: any block in the first table under [What `npm run fix:counts` rewrites](#what-npm-run-fixcounts-rewrites). A stale pinned count: any string in the second table there, the count in the alt text of the README's dry-run picture among them. A recording that cannot give that count: `demo/captures/demos.json` is missing, is not JSON, or holds no `would write D skills` line. A stale build output: `docs/skill-catalog.html` or the bundled `plugins/continuous-improvement/skills/README.md` differs from its render |
| `verify:docs-substrings` | a doc lost a substring that a test asserts on |
| `verify:doc-runtime-claims` | a line in `README.md`, `QUICKSTART.md` or `skills/*.md` says "PreToolUse hook", "physically block" or "runtime gate" with no `hooks/<name>.mjs` reference within five lines |
| `verify:scripts-citation-drift` | a skill cites `scripts/<file>` and the inventory in `scripts/README.md` does not list that skill, or the reverse |
| `verify:routing-targets` | `proceed-with-the-recommendation` names a routing target that is neither bundled nor declared in `optional-companions.json` |
| `verify:everything-mirror` | a non-skill file in `plugins/continuous-improvement/` differs from its root-level source |

`verify:generated` is separate from the chain: it runs the build and fails when the output differs from what is committed.

### When a new skill belongs in this plugin

A skill fits when it gives the agent guidance for at least one of the 7 Laws, or routes to skills that do. The Law-tag lint only checks that the description names a Law; whether the skill belongs is a review call. If it sits outside the laws (a domain skill such as SQL optimization), keep it as an external plugin.

### What is *not* automated (the honest limits)

- No test in CI checks that a skill changes what an agent does. The lints check that the files, counts and catalogues agree with each other. Five skills have a with/without eval, run by hand: `be-ambitious`, `ship`, `tdd-workflow`, `gateguard` and `audit`. Four grade an opening plan or a written next step and one grades a written review. Three show a difference on their primary and two show none ([the table in evals/README.md](evals/README.md#behavioural-evals)). No eval runs the work itself, and no eval runs in CI: `npm test` only checks that the published numbers are the ones in the results files.
- The routing eval (`npm run eval:routing`, and the same checks in `npm test`) ranks the prompts in `evals/cases/` against every skill's name and description by word overlap. It shows that a description shares vocabulary with the requests it should answer, and that a nearby skill's description does not outrank it. It runs no model, so it does not show that an agent would pick the skill, and it says nothing about what the skill does once loaded. The with-and-without comparisons are the five folders beside `evals/cases/`, run by hand. [evals/README.md](evals/README.md) covers both kinds.
- `summary`, `does` and `backed-by` are written by hand in each skill file, and the tables print them as they are. The lint checks their form, and that every path `backed-by` names in backticks under `hooks/`, `scripts/`, `bin/` or `lib/` exists, a glob by at least one match. No lint checks that a sentence says what the skill body and the code do.
- A command's `summary` is written by hand the same way, and no lint checks that it says what the command does. The checks on `needs` are narrow: `clone` must be there exactly when the body runs a `node bin/<script>.mjs` that the plugin bundle does not ship, and `mcp` is refused when the body names no `ci_` tool. No lint asks for `mcp` when a command calls a tool. The `clone` rule sees `node`, then any flags, then the path. It does not see a script run another way: through `npx` or a shell wrapper, or after a flag that takes a value, as in `node -r ./x.cjs bin/<script>.mjs`.
- No lint checks that a Law tag fits what the skill or command does. The rows of the [Law Coverage Matrix](#law-coverage-matrix) below follow the tags, whatever they say. The "Code that runs" column of that table is hand-written text, in `LAW_CODE` in `src/lib/catalog-render.mts`, and no lint checks it against the hooks.
- [docs/skill-use-cases.md](docs/skill-use-cases.md), the "Which skill for which job" table in [README.md](README.md) and the habit tables in [docs/using-this-plugin.md](docs/using-this-plugin.md) are editorial. A new skill gets a generated row in the use-case guide until someone writes one, and no row in the other two. No lint checks that a hand-written row still says what the skill does, and a row for a retired skill stays until someone deletes it.
- One sentence follows the Law 6 tag by hand. [docs/skill-use-cases.md](docs/skill-use-cases.md) says under "Iterate at scale (Law 6)" that no bundled skill covers the step since `ralph` was retired. A new skill tagged Law 6 makes that sentence untrue. The Law 6 row of the [Law Coverage Matrix](#law-coverage-matrix) follows the tag, and no lint reads the sentence: correct it when you tag a skill Law 6.
- The npm installer's command list is `COMMAND_FILES` in `src/bin/install.mts`, and a command joins it by hand. The sentences that state the 10 commands and 2 skills the installer writes ([docs/commands.md](docs/commands.md), [docs/claude-code.md](docs/claude-code.md) and `docs/landing/index.html`) are corrected by hand, and no lint reads them. The same goes for the size of the agent listing, which docs/claude-code.md states as "the 3 bundled agent definitions another 574" and the landing page as "Agent listing: 3 agents, 574 characters". The landing page's other agent count, the A of `N skills, M commands, A agents`, is checked.
- `verify:skill-count-prose` asks each of its five files to state the right skill total at least once, outside an HTML tag. A sentence that someone set to another total by hand passes when the same file states the right one elsewhere, and `npm run fix:counts` leaves that sentence as it is. One sentence is the exception: `N skills and M slash commands` in `docs/skills.md` is a pinned count of its own, so a wrong N there fails and the command corrects it. Adding a skill does not make a stale sentence: the command moves every `N skills` in those files together.
- The retirement history is narrative. The sentences in docs/claude-code.md and on the landing page that name each retired skill or command, and the characters its retirement removed from the listing, are added by hand.
- The ported-skills table in [skills/README.md](skills/README.md), with the upstream file and the pinned copy of each ported skill, is written by hand.
- The "Use it when" cell of a row in [skills/README.md](skills/README.md) is the description's "Use when" sentence up to its first full stop that a space follows. The lint reports a cut it can see ("e.g." or "i.e." at the end, an open round bracket or backtick, lower-case text after it). Any other full stop inside the sentence cuts the cell and nothing reports it.
- `npm run fix:counts` records the README's demos and draws the pictures, but the sentences around a picture are written by hand: the caption of each picture, in `src/bin/render-readme-assets.mts`, and its alt text in the page that shows it. One number in them is read from the recording, the skill count of the dry-run picture. Any other number, such as the score in the caption of the transcript-linter picture, is corrected by hand when the recorded output changes, and no lint reads it.
- The recording states the package version it ran on, so a release records it again. `npm run fix:counts` does that too, since it runs the capture after a build. The four release markers in `docs/landing/index.html` are still set by hand ([docs/RELEASING.md](docs/RELEASING.md), step 1).
- Moving a skill between tiers is the maintainer's call. Edit `tier:` in the skill file and run `npm run fix:counts`: the skill's rows move and the tier breakdown changes.
- Renaming or retiring a skill or a command is more than the one file. To retire a skill that no other file names, delete `skills/<name>.md`, `evals/cases/<name>.json` and the bundle copy `plugins/continuous-improvement/skills/<name>/`, then run `npm run fix:counts`: it takes the rows out and sets the counts back. A skill that other files name also touches the `owner` names in other skills' case files under `evals/cases/`, the "Cited by" cells of `scripts/README.md`, the routing tables in `skills/superpowers.md` and `skills/proceed-with-the-recommendation.md`, the step text in `src/lib/loop-stages.mts`, `HOOK_BY_SKILL` in `src/lib/skill-catalog.mts`, the curated lists in `.cloudplugin/marketplace.json`, and any hand-written row in the editorial tables above. Existing lints and tests name most of these when one goes stale. They do not name a `HOOK_BY_SKILL` entry or an editorial row left behind for a skill that is gone.

## Testing

### Prerequisites

- Node.js 18, 20, or 22
- **bash**, for the suites that run shell scripts: the legacy `hooks/observe.sh` script and the `scripts/*.sh` helpers. On Windows, install Git Bash or WSL and make sure `bash` is on `PATH`. Those suites skip with a message when bash is not available.

### Setup pre-commit hook (recommended)

Block accidental staging of paths that were already cleaned up from the repo
(see `.gitignore` for the canonical list; the hook currently blocks `.tmp-stop-e2e/` and
`nanobanana-output/`):

```bash
# From the repo root, on a Unix-like shell:
ln -sf "$(pwd)/bin/pre-commit-block-strays.sh" .git/hooks/pre-commit

# On Windows without symlink permissions, copy instead:
cp bin/pre-commit-block-strays.sh .git/hooks/pre-commit
chmod +x .git/hooks/pre-commit
```

`.gitignore` is silent if you bypass it with `git add -f`. This git hook prints the
offending path and refuses the commit. Update the
`BLOCKED_PATTERNS` list in [`bin/pre-commit-block-strays.sh`](bin/pre-commit-block-strays.sh)
when you remove a new transient/output directory.

### Commands

```bash
npm run build                       # Regenerate bin/*.mjs, hooks/*.mjs, lib/*.mjs, test/*.test.mjs, plugins/
npm test                            # Build + run all tests
node --test test/hook.test.mjs      # Run a single test file
npm run verify:generated            # Confirm source and generated artifacts are in sync
npm run verify:all                  # The single contributor gate (20 invariants + typecheck)
npm run fix:counts                  # Build, write the generated tables and counts, record the demos, draw the pictures, build
npm run eval:routing                # Rank the prompts in evals/cases/ against every skill description
```

Tests must:
- Use temp directories (never touch real `~/.claude/`)
- Clean up after themselves

## Law Coverage Matrix

`npm run fix:counts` writes this table from the skill and command files. A skill sits in the row of every Law its description is tagged with. The core skill carries no tag, because it is the spec for all seven, so no row lists it among its skills. One row points at it all the same: while no skill and no command carries a Law 6 tag, the Law 6 row prints a link to the Law 6 section of `SKILL.md` in place of an empty cell. A command is listed when it carries a Law, from the tag in its description or from the `law:` key in its frontmatter, and the row does not already list a skill of the same name. Three notes the rows do not print: `gateguard` describes the hook in the last column of its row, `proceed-with-the-recommendation` is the orchestrator that walks a list under all seven, and `model-forward` is a stance.

Guidance is text the agent reads, and nothing checks that the agent followed it. The last column is the code: what a hook does for that Law, and whether it is on by default. Where it says "None", the Law is a written rule and no code backs it. That column is written by hand, in `LAW_CODE` in `src/lib/catalog-render.mts`.

The user-facing version of this table is the loop table in the [README](README.md), rendered from `src/lib/loop-stages.mts`. If the two disagree, that file is right and this table needs the fix.

<!-- generated:law-matrix:start (written by npm run fix:counts from the Law tags of the skill and command files, with the last column from LAW_CODE in src/lib/catalog-render.mts; edit those, not this block) -->
| Law | Guidance the agent reads (skills, `/commands`) | Code that runs |
|-----|------------------------------------------------|----------------|
| **Law 1, Research Before Executing** | `gateguard`, `recall`, `ship`, `grill-me`, `grill-with-docs`, `reconcile`, `roast` | `hooks/gateguard.mjs` denies an edit of an existing file the session has not read. On by default; `CI_GATEGUARD_FILE_GATE=off` turns it off |
| **Law 2, Plan Is Sacred** | `be-ambitious`, `goal-monitor`, `intent-driven-development`, `wild-risa-balance`, `/goal-check`, `/planning-with-files` | `hooks/goal-drift-stop.mjs` scores recent calls against the `## Goal` in `task_plan.md` and writes a debug-log line. It sends a drifted wrap-up back only with `CI_GOAL_DRIFT_GATE=block`, shown to work on Claude Code only. No hook requires a plan |
| **Law 3, One Thing at a Time** | `ship`, `tdd-workflow` | None checks "one thing at a time". `hooks/gateguard.mjs` denies destructive commands on every call. `hooks/hook-pack.mjs` denies a push to a protected branch and a commit staging more than 15 files, only with `CI_HOOKPACK_GATE=block` |
| **Law 4, Verify Before Reporting** | `deploy-receipt`, `ship`, `tdd-workflow`, `verification-loop`, `audit`, `simplicity-review` | `hooks/typecheck-stop.mjs` holds a turn open on a failing typecheck, only with `CI_TYPECHECK_GATE=block` and only for TypeScript. No hook runs tests, lint or a build |
| **Law 5, Reflect After Every Session** | `handoff`, `/continuous-improvement`, `/dashboard`, `/seven-laws` | None |
| **Law 6, Iterate Means One Thing** | The Law 6 section of the core skill, [SKILL.md](SKILL.md). No other skill carries a Law 6 tag since `ralph` was retired | None |
| **Law 7, Learn From Every Session** | `grill-with-docs`, `skill-distillation`, `/continuous-improvement`, `/distill`, `/harvest` | `bin/observe.mjs` logs each tool call that runs. `hooks/session.mjs` prints up to 10 saved lessons at session start. Neither can refuse a call, and nothing saves or applies a lesson for you |
| **All 7** | `proceed-with-the-recommendation`, `model-forward` | None |
| **Activator (routes to Law-aligned skills)** | `superpowers` | `hooks/companion-preference.mjs` logs a `Skill` call that names one of four skills, two of which (`context-budget` and `ralph`) this plugin does not ship. It denies only when the settings key `continuous_improvement.companion_preference` is `strict-companions` |

These commands carry no Law and have no skill of the same name, so no row lists them: `/companion-preference`, `/discipline`, `/production-readiness-review`, `/release-train` and `/verify-install`.
<!-- generated:law-matrix:end -->

The lint `verify:skill-law-tag` (run by `verify:all`) fails any skill whose `description:` carries no Law tag, so every skill has a row. `verify:skill-count-prose` fails when the table above differs from the tags and the `law` keys. Neither checks that a tag fits what the skill does, and neither checks the last column.

## Release

Releases are **tag-triggered**. [docs/RELEASING.md](docs/RELEASING.md) is the authoritative guide — what follows is the short version. Do **not** run `npm publish`, `gh release create`, or the float-tag force-push by hand: the [`release.yml`](.github/workflows/release.yml) workflow owns all three, and a local `npm publish` cannot authenticate under OIDC trusted publishing (there is no `NPM_TOKEN`).

### Release checklist

1. On a release branch, bump the version with `npm version X.Y.Z --no-git-tag-version`, then `npm run build`. `src/lib/plugin-metadata.mts` derives `VERSION` from `package.json`, so the build propagates the bump into all 5 generated manifests — you never hand-edit a manifest version.
2. Add the new section to `CHANGELOG.md`.
3. Run `npm run verify:all` and `npm test`.
4. Stage the changed files by explicit name, commit `chore(release): cut vX.Y.Z`, open a PR, squash-merge to `main`.
5. Tag the merge commit and push: `git switch main && git pull --ff-only origin main && git tag vX.Y.Z && git push origin vX.Y.Z`.

On the tag push, `release.yml` builds, checks that the generated artifacts are committed, runs `verify:all`, requires the CI run on the tagged commit to have passed (that run holds the test suite), asserts the tag equals the `package.json` version, publishes to npm via OIDC trusted publishing (`npm publish --provenance`, no token), creates the GitHub Release with generated notes, and retargets the float tag.

### Float-tag policy (`v3`, `v4`, ...)

The `v3` lightweight tag is a floating major-version pointer for GitHub Action consumers (`naimkatiman/continuous-improvement@v3`). The release workflow retargets it to the latest `v3.x.y` automatically on every release — there is no manual force-push step. Consumers using `@v3.6.0` are unaffected; only `@v3` consumers see new code on their next `actions/checkout`. If you cut a new major version (e.g. `v4.0.0`), the float tag tracks the *current* major, never the *latest* across majors, preserving the SemVer guarantee that `@v3` stays breaking-change-safe for as long as the v3 line is supported.

## License

By contributing, you agree that your contributions will be licensed under the MIT License.
