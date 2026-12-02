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
- **`description`**: the build rewrites the two catalogues made from it, `plugins/continuous-improvement/skills/README.md` and `docs/skill-catalog.html`. Its "Use when" sentence is a cell of the skill's row in `skills/README.md`, and its Law tag decides the skill's row in the [Law Coverage Matrix](#law-coverage-matrix). Two more files can change. `docs/claude-code.md` states the character total of every name and description to the nearest hundred, so a longer or shorter description can carry it to the next hundred. The line under "Current numbers" in `evals/README.md` is written from a run of the routing eval against the descriptions.
- **A skill with no hand-written row in `docs/skill-use-cases.md`** has generated rows there, written from `summary` and the description.

After a description edit, run `npm run eval:routing` too: the prompts in `evals/cases/` are ranked against the description, and a reworded description can stop one of them reaching its skill. [evals/README.md](evals/README.md) says what a failure means.

You correct no number by hand. If you ran only `npm run build` after a frontmatter edit, `npm run verify:all` fails, names the stale table or count, and names `npm run fix:counts` as the fix. Some tests assert on skill text: if you removed or reworded a sentence, run `npm test` as well, and a failure names the file and the string it expected. Adding a skill is the longer path: [Quick path: add a skill](#quick-path-add-a-skill).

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

The images under `assets/readme/`, which the README and the pages under `docs/` show, are drawn by `node bin/render-readme-assets.mjs --write` from real runs captured by `node bin/capture-readme-demos.mjs`, and the pillars image from the loop's own table in `src/lib/loop-stages.mts`. `node bin/check-agent-matrix.mjs --write` writes the agents map, the agent table and the loop table. A test fails when one drifts, and the release steps recapture them.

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

A skill is one Markdown file in [`skills/`](skills/). The build copies it into the plugin bundle, `npm run fix:counts` writes the skill tables in [docs/skills.md](docs/skills.md) and [skills/README.md](skills/README.md) and rewrites the skill counts the repository states, and the lints check that the tables, counts and catalogues agree.

### Quick path: add a skill

Seven steps. Each ends in something you can check.

**1. Write `skills/<your-skill>.md`.** Start with this frontmatter, then write the body as instructions to the agent.

```yaml
---
name: <your-skill>
tier: "2"
description: "<What the skill has the agent do>. Use when <the situation that should load it>. Not for <the nearby case it should stay out of>. Guidance for Law N (<law name>)."
summary: >-
  <What the skill describes, in at most 160 characters>
does: >-
  <What the skill tells the agent to do>
backed-by: >-
  <The script, hook or MCP tool behind the skill>
---
```

`name`, `tier`, `description`, `summary` and `does` are required. Delete the two `backed-by` lines when no code backs the skill. Done when the file exists, the five required keys are filled in, and `backed-by` is either filled in or gone. The rules for each key are under [Frontmatter rules](#frontmatter-rules). If `summary` or `does` is missing, `npm run fix:counts` in step 4 exits 1 and names the file and the key.

**2. Add routing cases.** Write `evals/cases/<your-skill>.json` with at least 3 positive and 2 negative prompts. Until the file exists, `npm run fix:counts` in step 4 writes no table and no count, and `npm test` fails. A positive prompt is something a user would type that should load your skill. A negative prompt sounds close but belongs to another bundled skill, which you name as its `owner`. Write them in a user's words before you look at the scores, and do not copy phrases from your description. [evals/README.md](evals/README.md) has the file format.

```bash
npm run eval:routing
node bin/eval-routing.mjs --skill <your-skill>
```

Both commands read `skills/*.md` directly, so they need no build. The second shows every prompt with its rank, its score and the top three skills. When a realistic prompt does not reach your skill, change the description, not the prompt. A new description can also take a prompt from another skill: the first command names that prompt, and [evals/README.md](evals/README.md#when-a-prompt-fails) says what to change. Settle the description in this step, because step 4 writes the tables and counts from it. Done when `npm run eval:routing` ends with `OK routing`.

**3. Build.**

```bash
npm run build
```

Done when `plugins/continuous-improvement/skills/<your-skill>/SKILL.md` exists and matches your source file.

**4. Write the tables and fix the counts, then run the lints.**

```bash
npm run fix:counts
npm run verify:all
```

`npm run fix:counts` builds, then writes your skill's row into the two tables of [docs/skills.md](docs/skills.md) and the tier table of [skills/README.md](skills/README.md) from the frontmatter you wrote in step 1, and prints one `wrote <file>` line per doc it changed. You do not edit a table row by hand: change the frontmatter and run the command again. If a skill file breaks a rule under [Frontmatter rules](#frontmatter-rules), it writes no table, names the file and the key, and exits 1. It does the same when the case file of step 2 is missing or breaks a rule, and names that file.

The repository also states its skill count in several files. The same command rewrites each of those numbers to the count on disk, prints one `fixed <file>` line per change, and runs the build again so the generated manifests carry the new number. You do not edit a count by hand. [What `npm run fix:counts` rewrites](#what-npm-run-fixcounts-rewrites) lists the strings.

`fix:counts` exits 1 when it cannot tell which number in a file is the count: the phrase is missing from the file, or the file states two different old values. Its output names the file and the exact string it expects. Write that string into the file by hand and run the command again. Done when `npm run verify:all` prints `OK` on every line and ends with a clean typecheck.

**5. Read what the command wrote.** `npm run fix:counts` in step 4 also wrote your skill into the [Law Coverage Matrix](#law-coverage-matrix) below, in the row of each Law your description is tagged with, set the skill count in every sentence that states it, and wrote the numbers of the routing eval into [evals/README.md](evals/README.md). You correct no count by hand. [docs/skill-use-cases.md](docs/skill-use-cases.md) now has a row for your skill, written from its frontmatter, in the block that closes section 3, and in the block below the spine table when the skill is tier 1. When you can say more than the frontmatter does, add a hand-written row to the group that fits in that file and run `npm run fix:counts` again: the generated row goes away. Done when a search for your skill name finds it in the matrix, in both tables of docs/skills.md, in skills/README.md and in docs/skill-use-cases.md.

**6. Run the tests.**

```bash
npm test
```

Some tests assert on doc text. A failure names the file and the string it expected. Done when the summary reports `fail 0`.

**7. Commit one concern.** Stage by explicit path: your `skills/<your-skill>.md`, your `evals/cases/<your-skill>.json`, the files the build wrote (the new directory under `plugins/continuous-improvement/skills/`, the bundled `plugins/continuous-improvement/skills/README.md`, the manifests under `.claude-plugin/` and `plugins/`, both copies of `lib/plugin-metadata.mjs`, `docs/skill-catalog.html`), the files `fix:counts` named in step 4 and the files you edited in step 5. `git diff --stat` lists the changed files. Then commit:

```bash
git commit -m "feat(skills): add <your-skill>, guidance for Law N"
```

Done when `npm run verify:generated` exits 0 and `git status --short` lists no file from this change.

A slash command is optional. If you also add `commands/<your-skill>.md`, give its frontmatter these keys after `name` and `description`, then run `npm run fix:counts`:

```yaml
summary: >-
  <The command's line in docs/commands.md, at most 62 characters>
group: <memory | git | planning | orchestration | reference>
needs: <mcp | clone>
law: "<N>"
```

`summary` and `group` are required. `summary` follows the rules of a skill's `summary`: a `>-` block, no `|`, and "the user" where the sentence means the person at the keyboard. `group` is the heading the line goes under. `needs` is optional: `mcp` prints `[MCP]` and is for a command whose body calls a `ci_` tool of the MCP server, and `clone` prints `[clone]` and is required when the body runs `node bin/<script>.mjs` and the plugin bundle does not ship that script. `law` is optional: it names the Laws the command is listed under in the [Law Coverage Matrix](#law-coverage-matrix), for a command whose description carries no Law tag. Write one digit in quotes, or `"5 + 7"` for two. A row that already lists a skill of the same name does not list the command again.

`npm run fix:counts` writes the command's line into the "Slash commands" list of [docs/commands.md](docs/commands.md), writes the command into the matrix, and sets both `All N` counts in that section. You do not edit the list by hand. `node bin/check-generated-docs.mjs`, the second command of `npm run verify:skill-count-prose`, names the file and the key when a key is missing or breaks a rule, and fails when the list or the matrix differs from the command files. The same command sets the command count in every sentence that states it. [What `npm run fix:counts` rewrites](#what-npm-run-fixcounts-rewrites) lists the strings. One number is still yours: the docs say the npm installer writes 10 commands, which is the length of `COMMAND_FILES` in `src/bin/install.mts`. A command joins that list by hand, and so do the sentences that state the 10.

### Frontmatter rules

- **`name`**: the file name without `.md`.
- **`tier`**: one of `core`, `featured`, `"1"`, `"2"`, `companion`. `core` is the root `SKILL.md` and `featured` is `proceed-with-the-recommendation`; a new skill takes `"1"`, `"2"` or `companion`. The tier is a catalogue label. It decides which section of the generated `plugins/continuous-improvement/skills/README.md` and `docs/skill-catalog.html` lists the skill, and which number in the tier breakdown it adds to. It does not change what is installed or loaded: every skill ships in the plugin bundle.
- **`description`**: the only text an agent sees when it decides whether to load the skill. Lead with what the skill has the agent do, then say when to use it, then what it is not for.
- **Law tag**: the description must contain a Law tag somewhere. `verify:skill-law-tag` accepts `Law 1` to `Law 7`, `all 7 Laws` or `Law activator`, in any position and any letter case. Phrase it as what the skill is: `Guidance for Law 4 (Verify Before Reporting)`.
- **`summary`**: the text for the skill's "What it describes" cell in the short table of [docs/skills.md](docs/skills.md). At most 160 characters.
- **`does`**: what the skill tells the agent to do. It is the text for the "What it tells the agent to do" cell in the full table of [docs/skills.md](docs/skills.md) and in the skill's row in [skills/README.md](skills/README.md). It must not name a file under `scripts/`: `verify:scripts-citation-drift` reads `skills/README.md` as a skill file, so a script named in that row would count as a citation. Name the script in `backed-by`.
- **`backed-by`**: the script, hook or MCP tool behind the skill, and whether it is off by default. It is the text for the "Backed by" cell in the short table of [docs/skills.md](docs/skills.md) and the "Code behind it" cell in the full table. Leave the key out when no code backs the skill, and both cells say "Prose". A plain path under `hooks/`, `scripts/`, `bin/` or `lib/` that it names in backticks must exist. Write a folder with a trailing slash (`scripts/`). A backticked text that holds a space or a `*` is not checked.
- **Rules for `summary`, `does` and `backed-by`**: write each as a `>-` block, the key and `>-` on one line and the text on the next line, indented two spaces. The text holds backticks, colons and brackets, and a block needs no quoting for them. No `|`, because it ends a table cell. No relative Markdown link, because the text is printed in files in different folders: name the path in backticks or link to an `https://` address. No "you" or "your": write "the user". The frontmatter ships inside the skill file and the agent reads that file, so "you" there speaks to the agent when the sentence means the person at the keyboard.
- **"Use when"**: the description must contain a sentence that starts with "Use when". The skill's row in [skills/README.md](skills/README.md) prints it in the "Use it when" column, without those two words. The sentence ends at its first full stop that a space follows. A full stop inside a file name (`task_plan.md`) does not end it, and one after an abbreviation does: write "for example", not "e.g.". The lint fails when it can see the cut: the sentence ends on "e.g." or "i.e.", it leaves a round bracket or a backtick open, or the text after it starts with a lower-case letter. It does not see any other early full stop, so read the row after `npm run fix:counts`.
- **What checks the five rules above**: `node bin/check-generated-docs.mjs`, the second command of `npm run verify:skill-count-prose`. It names the file and the key that broke a rule.
- **Do not write "Enforces" for a prose skill.** A skill enforces nothing. Use "enforces", "blocks", "denies" or "prevents" only for something a file under `hooks/` does, and name that file in the same sentence. Some existing descriptions still open with "Enforces Law N"; do not copy them.
- **Body**: write steps the agent can check, and say what "done" looks like for each. When the body names another skill, say in a few words what to do if that skill is not installed, because a skill can be installed on its own.

### What the build does for you automatically

- **Mirrors source → bundle** (`bin/generate-plugin-manifests.mjs`): copies `skills/<name>.md` to `plugins/continuous-improvement/skills/<name>/SKILL.md`
- **Regenerates plugin manifests** from `package.json` and `src/lib/plugin-metadata.mts`
- **Re-renders** [`plugins/continuous-improvement/skills/README.md`](plugins/continuous-improvement/skills/README.md) and `docs/skill-catalog.html` from each skill's frontmatter (do not edit either by hand: `node bin/check-generated-docs.mjs` renders both again and fails with `Run: npm run build` when a file differs)

### What `npm run fix:counts` rewrites

It runs the build, then `node bin/check-generated-docs.mjs --write`, then the `--write` mode of the three lints that pin a count, then the build again. Each of the four derives its numbers from the files on disk and rewrites only the blocks and strings below. It finds a string by the words around the number, never by the number alone, and it changes the digits (and the ordinal suffix) and nothing else on the line.

- **The skill tables**: the short table and the full table in `docs/skills.md`, and the four tier tables in `skills/README.md`. Each sits between a `<!-- generated:<id>:start ... -->` line and a `<!-- generated:<id>:end -->` line, and the command replaces what is between them with the rows the skill files give: `summary`, `does`, `backed-by`, the tier, the Law tag and the "Use when" sentence. Text outside the markers is not touched. If a skill file breaks a frontmatter rule, or a doc has lost a marker pair, the command writes no table and exits 1.
- **The command list and the Law Coverage Matrix**: the fenced list in the "Slash commands" section of `docs/commands.md` and the table under [Law Coverage Matrix](#law-coverage-matrix) in this file, each between the same kind of marker pair. The list is written from the `summary`, `group` and `needs` keys of each `commands/<name>.md`: groups in a fixed order, commands by name inside a group. The matrix is written from the Law tags of the skill descriptions, and from the `law` key or the Law tag of each command. A command file that breaks a rule stops the write the same way a skill file does.
- **The routing numbers**: one line under "Current numbers" in `evals/README.md`, between a marker pair, written from a run of the routing eval: skills, case files, prompts, the rank-1 rate and the most similar pair of descriptions. A skill with no `evals/cases/<name>.json`, or a case file that breaks a rule, stops the write and is named.
- **The rows for a skill that has no hand-written row** in `docs/skill-use-cases.md`: one block below the spine table and one that closes section 3. A skill counts as having a row when a table row between the nearest `## ` heading above the block and the block opens with its backticked name. When every skill has one, the block is one sentence.
- **`N skills and M slash commands`** in `docs/using-this-plugin.md`, and **`M slash commands`** in `docs/skills.md`.
- **`K commands without a same-name skill`** in `docs/skills.md` and `docs/commands.md`.
- **In `docs/claude-code.md`**: the `Skills / commands` row of the install table, `adds J names to the listing`, `N skills and M commands, S of which share a name`, `about X characters of names and descriptions` (to the nearest hundred) and `frontmatter of the F files`.
- **In `docs/landing/index.html`**: `N skills, M commands, A agents` and the `J names` after "Skill and command listing:".
- **`T skills are the minimum set`** and **`T-skill spine`** in `docs/skill-use-cases.md`, where T is the core skill, the featured skill and the tier-1 skills.
- **`N bundled skills`** in `package.json`, `llms.txt`, `.cloudplugin/marketplace.json` and `src/lib/plugin-metadata.mts` (the build writes the plugin manifests from that file), and the "Bundled skills" cell in `docs/landing/index.html`.
- **`N skills`** in `README.md`, `docs/skills.md`, `docs/skill-use-cases.md` and this file.
- **`N-skill catalog`** in `docs/skills.md` and `docs/using-this-plugin.md`.
- **The tier breakdown** (`1 core + 1 featured + A tier-1 + B tier-2 + C always-bundled`) in `README.md`, `docs/skills.md` and `docs/skill-use-cases.md`.
- **The ordinal of the next skill** (as in "Adding a Nth skill") in `README.md` and `docs/skills.md`.
- **`All N commands`** and **`All N ship`** in the "Slash commands" section of `docs/commands.md`.

On a tree whose tables and counts are right it changes no file. When the phrase is missing from a file, or the file states two different old values for it, the command exits 1 with the same line the lint prints: the file and the string it expects. Write the string in and run the command again. A count lint leaves that one file alone. `check-generated-docs` writes no file at all until the string is there, as it does for a broken frontmatter key. `N skills` and the ordinal are common words, so they are rewritten only where N is the old total that a tier breakdown or a catalog title states, and never inside an HTML tag. A sentence about some other number of skills is left as it is, and so is the alt text of the README's dry-run picture, which describes a capture.

`fix:counts` is not a lint and is not part of `verify:all`.

### What the lints check on a skill change

`npm run verify:all` (20 invariants + typecheck) is the single gate. The chain is the `verify:all` script in [`package.json`](package.json). These are the lints a skill change usually meets:

| Lint | Fails when |
|------|------------|
| `verify:skill-mirror` | `skills/<name>.md` and `plugins/continuous-improvement/skills/<name>/SKILL.md` differ, or one is missing |
| `verify:skill-tiers` | a skill has a missing or unrecognized `tier:` value |
| `verify:skill-law-tag` | a skill's description contains no Law tag (the core skill is exempt) |
| `verify:skill-count` | the manifests, `package.json`, `llms.txt` or the landing page state a different "N bundled skills" than the bundle holds |
| `verify:skill-count-prose` | `README.md`, `docs/skills.md`, `docs/skill-use-cases.md`, `CONTRIBUTING.md` or `docs/using-this-plugin.md` states a stale total, tier breakdown or next-skill ordinal. Its second command, `node bin/check-generated-docs.mjs`, fails when a skill file has no `summary` or no `does`, when `summary`, `does` or `backed-by` breaks a rule under [Frontmatter rules](#frontmatter-rules), when a description has no "Use when" sentence or one the lint can see is cut short, or when a skill table in `docs/skills.md` or `skills/README.md` differs from the rows the skill files give. It checks the command files the same way: it fails when one has no `summary` or no `group`, when `summary`, `group`, `needs` or `law` breaks a rule, or when the command list in `docs/commands.md` or the Law Coverage Matrix in this file differs from what the skill and command files give. It also fails when a skill has no routing case file, when the routing numbers in `evals/README.md` or a block of `docs/skill-use-cases.md` is stale, when a sentence in `docs/skills.md`, `docs/commands.md`, `docs/using-this-plugin.md`, `docs/claude-code.md`, `docs/skill-use-cases.md` or `docs/landing/index.html` states a skill, command, name or file count the files do not give, and when `docs/skill-catalog.html` or the bundled `skills/README.md` differs from its render |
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
- The rows of the [Law Coverage Matrix](#law-coverage-matrix) below are written from the Law tags, and `verify:skill-count-prose` fails when a row differs. No lint checks that a tag fits what the skill or command does. The "Code that runs" column is written by hand in `src/lib/catalog-render.mts` and no lint checks it against the hooks.
- The skill tables in [docs/skills.md](docs/skills.md) and [skills/README.md](skills/README.md) are written from the skill files, one row per skill, and `verify:skill-count-prose` fails when a row differs. The text of a row is still written by hand, in the skill's frontmatter. No lint checks that `summary`, `does` and `backed-by` say what the skill body and the code do; the one check on their content is that a plain path `backed-by` names under `hooks/`, `scripts/`, `bin/` or `lib/` exists. The count beside the tables (docs/skills.md says "22 skills") is checked by the same lint and rewritten by `npm run fix:counts`.
- A command's line in the "Slash commands" list of [docs/commands.md](docs/commands.md) is written from the `summary`, `group` and `needs` keys of the command file. The text of `summary` is still written by hand, and no lint checks that it says what the command does. The checks on `needs` are narrow: `clone` must be there exactly when the body runs a `node bin/<script>.mjs` that the plugin bundle does not ship, and `mcp` is refused when the body names no `ci_` tool. No lint asks for `mcp` when a command calls a tool.
- Some numbers are still stated by hand, and no lint reads them: the 10 commands and 2 skills the npm installer writes ([docs/commands.md](docs/commands.md), [docs/claude-code.md](docs/claude-code.md) and `docs/landing/index.html`), which follow `COMMAND_FILES` in `src/bin/install.mts`; the size of the agent listing, which docs/claude-code.md states as "the 3 bundled agent definitions another 574" and the landing page as "Agent listing: 3 agents, 574 characters" (the landing page's other agent count, the A of `N skills, M commands, A agents`, is checked); and the history of character counts per retired skill in docs/claude-code.md.
- The hand-written rows of [docs/skill-use-cases.md](docs/skill-use-cases.md) are editorial. The lint only adds a generated row for a skill that has none. No lint checks that a hand-written row still says what the skill does, and a row for a retired skill stays until someone deletes it.
- The "Use it when" cell of a row in [skills/README.md](skills/README.md) is the description's "Use when" sentence up to its first full stop that a space follows. The lint reports a cut it can see ("e.g." or "i.e." at the end, an open round bracket or backtick, lower-case text after it). Any other full stop inside the sentence cuts the cell and nothing reports it.
- The README's dry-run picture and its alt text state the skill count as it was when the picture was captured. The release steps recapture it.
- Moving a skill between tiers is a manual edit to the frontmatter `tier:` field, and the maintainer makes that call. Run `npm run build` and `npm run fix:counts` afterwards: the tier breakdown changes.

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
npm run fix:counts                  # Build, write the generated tables and lists, rewrite the counts the lints pin, build
npm run eval:routing                # Rank the prompts in evals/cases/ against every skill description
```

Tests must:
- Use temp directories (never touch real `~/.claude/`)
- Clean up after themselves

## Law Coverage Matrix

`npm run fix:counts` writes this table from the skill and command files. A skill sits in the row of every Law its description is tagged with. The core skill carries no tag: it is the spec for all seven and no row lists it. A command is listed when it carries a Law, from the tag in its description or from the `law:` key in its frontmatter, and the row does not already list a skill of the same name. Three notes the rows do not print: `gateguard` describes the hook in the last column of its row, `proceed-with-the-recommendation` is the orchestrator that walks a list under all seven, and `model-forward` is a stance.

Guidance is text the agent reads, and nothing checks that the agent followed it. The last column is the code: what a hook does for that Law, and whether it is on by default. Where it says "None", the Law is a written rule and no code backs it. That column is written by hand, in `LAW_CODE` in `src/lib/catalog-render.mts`.

The user-facing version of this table is the loop table in the [README](README.md), rendered from `src/lib/loop-stages.mts`. If the two disagree, that file is right and this table needs the fix.

<!-- generated:law-matrix:start (written by npm run fix:counts from the skill and command files; edit the frontmatter, not this block) -->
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

The lint `verify:skill-law-tag` (run by `verify:all`) fails any skill whose `description:` carries no Law tag, so every skill can be placed in a row. It does not check that the row is right, and it does not check the last column.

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
