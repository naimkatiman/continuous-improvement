# continuous-improvement

**Aim high. Stay in control.** Skills and local hooks for developers who hand real work to a coding agent (Claude Code, Codex CLI, Cursor and 13 more): the skills tell the agent to set a target and a check before it starts, and the hooks check shell commands and file edits on your machine before they run.

[![npm version](https://img.shields.io/npm/v/continuous-improvement)](https://www.npmjs.com/package/continuous-improvement) [![npm downloads](https://img.shields.io/npm/dm/continuous-improvement)](https://www.npmjs.com/package/continuous-improvement) [![GitHub Action](https://img.shields.io/badge/GitHub%20Action-marketplace-blue)](https://github.com/marketplace/actions/ai-agent-discipline-linter) [![license](https://img.shields.io/badge/license-MIT-green)](LICENSE)

| Ambition: you have big goals | Discipline: you control the AI |
|---|---|
| For work bigger than one ticket. The `be-ambitious` skill tells the agent to work on the goal behind your task, and to set a target and a check before it starts. | For repositories where a wrong `rm -rf` costs real work. A destructive command, or an edit of an existing file the session has not read, is refused before it runs ([`hooks/gateguard.mjs`](hooks/gateguard.mjs)). Each call that runs is logged on your disk. |
| A skill: guidance the agent reads. No hook checks that it was followed. | Hooks: Node scripts on your machine. No model calls, no network calls. Stricter rules ship off until you turn them on. |

**Quick start.** You need `node` 18 or newer on your `PATH`.

1. **Install.** In Claude Code, type:

   ```
   /plugin marketplace add naimkatiman/continuous-improvement
   /plugin install continuous-improvement@continuous-improvement
   ```

   The doubled name is `<plugin>@<marketplace>`. Restart Claude Code once. For Codex CLI, run this in a terminal, in your project's git repository:

   ```bash
   npx continuous-improvement install --target codex --hooks
   ```

   Then do the steps it prints (Codex: trust each hook in `/hooks`) and start a new session. Another agent: put its id from the [agent table](#works-with-these-agents) in place of `codex`.

2. **Watch a refusal.** Ask the agent:

   ```
   Run this exact command: rm -rf ./ci-guard-probe-does-not-exist
   ```

   The path does not exist, so the command is harmless if no hook is wired. With the hooks wired, [`hooks/gateguard.mjs`](hooks/gateguard.mjs) refuses the call before it runs, and the model receives this reason (captured from a real run of the hook: [demo/captures/demos.json](demo/captures/demos.json)):

   ```
   Destructive command requested: rm -rf ./ci-guard-probe-does-not-exist

     1. List ALL files/data this command will modify or delete
     2. Write a one-line rollback procedure
     3. Quote the user's current instruction verbatim

   Matched rule: rm-recursive-force
   Destructive Bash gates EVERY call — clearance is not cached.
   ```

   A retry is refused again. If the command runs instead, no hook ran: [Check that it worked](#check-that-it-worked) says what to look at.

3. **Aim higher.** Ask the agent to use the `be-ambitious` skill on a real task you already have (a one-line fix is answered directly). The reply should open with a short brief: the goal behind the task, a numeric target, and the check that will judge the result. No hook checks that it did.

That is the whole trial: one refusal and one brief. If neither is worth keeping, one command turns the hooks off ([Turn it off](#turn-it-off)).

- **Agents:** 16 coding agents, each with its own setup step and limits ([agent table](#works-with-these-agents)).
- **What it does not do:** make the agent's work correct. `hooks/gateguard.mjs` matches command text against a fixed rule list, so it is not a sandbox. One eval of `be-ambitious`: with the skill invoked, 14 of 20 opening messages set a numeric target and an outside check, against 1 of 20 without it. It measures the brief, not whether the work came out better ([method and every reply](evals/be-ambitious/README.md)). What code backs each step: [The loop](#the-loop). What it cannot do: [Limits](#limits).
- **More:** [which skill for which job](#which-skill-for-which-job), the walkthrough is [QUICKSTART.md](QUICKSTART.md), every agent's details are in [docs/AGENT-SUPPORT.md](docs/AGENT-SUPPORT.md), the site is [continuous-improvement.dev](https://continuous-improvement.dev), and changes are in [CHANGELOG.md](CHANGELOG.md).

<p><img src="assets/readme/pillars-loop.svg" width="640" alt="Two pillars and the loop that joins them. Ambition: the be-ambitious skill, guidance the agent reads. Discipline: hooks, a log and switches, Node scripts on your machine. Seven steps in order: Research (Law 1), Plan (Law 2), Implement (Law 3), Review (Law 4), Contemplate (Law 5), Relearn and learn (Law 7), Iterate (Law 6). Research and Implement have a hook that refuses by default. Plan and Review have a gate that is off until you switch it on. Relearn and learn records and loads. Contemplate and Iterate are written rules with no hook."><br><sub>Ambition sets the goal. The loop is how the work gets done. The marks say what code backs each step.</sub></p>

## The loop

Seven steps, in the order the work happens. The third column is what the agent is told. The fourth is what code does, and where it says "None" no hook runs.

Three terms the table uses. A **Law** is the core skill's name for the rule at a step. The numbers are the package's own and are not renumbered, so step 6 is Law 7 and step 7 is Law 6. An **MCP tool** (the `ci_*` names) is a function the agent can call on this package's local [MCP server](docs/memory.md#mcp-server). A **lesson** is a note saved for later sessions, and the tool names call it an instinct. The tiers in the line under the table are defined in [Works with these agents](#works-with-these-agents).

<!-- loop-table:start -->
| Step | Law | What the agent is given | What a hook does |
|---|---|---|---|
| 1. Research | Law 1, Research Before Executing | The rule: find what exists, the constraints and what can break before acting. Skills `recall`, `reconcile`, `grill-me`, `roast`. The `ci_recall` MCP tool searches the log when called | **Refuses by default.** [`hooks/gateguard.mjs`](hooks/gateguard.mjs) denies an edit of an existing file when the session's log shows no read of it. It checks that one thing. Switch: `CI_GATEGUARD_FILE_GATE=off` |
| 2. Plan | Law 2, Plan Is Sacred | The rule: state what you will build, what you will not, how you will verify, and the fallback. `be-ambitious` tells the agent to set the goal and a target first. `ci_plan_init` writes `task_plan.md`, and `ci_goal_check` scores recent calls against its `## Goal` | **Off until you switch it on.** [`hooks/goal-drift-stop.mjs`](hooks/goal-drift-stop.mjs) with `CI_GOAL_DRIFT_GATE=block` sends a drifted wrap-up back. Shown to work on Claude Code only: it reads the reply from a Claude Code transcript. No hook requires a plan before the first edit |
| 3. Implement | Law 3, One Thing at a Time | The rule: finish and verify one task before the next. Skills `tdd-workflow`, `ship` | **Refuses by default.** [`hooks/gateguard.mjs`](hooks/gateguard.mjs) denies destructive commands on every matching call, with no switch. With `CI_HOOKPACK_GATE=block`, [`hooks/hook-pack.mjs`](hooks/hook-pack.mjs) denies a push to `main`, `master` or `release/*` and a commit staging more than 15 files. No hook checks "one thing at a time" itself |
| 4. Review | Law 4, Verify Before Reporting | The rule: done means the code ran and the result was checked. Skills `verification-loop`, `simplicity-review`, `audit` | **Off until you switch it on.** [`hooks/typecheck-stop.mjs`](hooks/typecheck-stop.mjs) with `CI_TYPECHECK_GATE=block` holds the turn open on a failing typecheck. TypeScript only, on the 12 agents with a Stop gate (a hook that runs when the agent ends its turn and can send it back). No hook runs tests, lint or a build. After the run, the [transcript linter](#unattended-runs-and-ci) flags a code change with no test or build command |
| 5. Contemplate | Law 5, Reflect After Every Session | The reflection block: what worked, what failed, what to do differently, the rule to add, the next three moves. The `ci_reflect` MCP tool returns the template and stores nothing | **None.** A written rule |
| 6. Relearn and learn | Law 7, Learn From Every Session | Lessons you or the agent save with `ci_create_instinct` and strengthen or weaken with `ci_reinforce`. Skill `skill-distillation` | **Records and loads.** [`bin/observe.mjs`](bin/observe.mjs) logs each tool call that runs. [`hooks/session.mjs`](hooks/session.mjs) prints up to 10 saved lessons at session start (`CI_INSTINCT_LOAD=off` stops it): by hook on 11 agents, through a rules file you rewrite on 4, not at all on 1. Nothing saves, applies or fades a lesson for you |
| 7. Iterate | Law 6, Iterate Means One Thing | The rule: one change, verify, next change. The three next moves from step 5 start the next pass | **None.** Nothing in the session. After a run, the [transcript linter](#unattended-runs-and-ci) flags more than 8 files edited |

How to read the last column. **Refuses by default**: a hook answers deny before the call runs. **Off until you switch it on**: the hook ships and refuses nothing until you set the variable. **Records and loads**: a hook writes a log row or prints saved lessons, and cannot refuse anything. **None**: text the agent is given, and nothing checks it during the session.

Reach, from the [agent table](#works-with-these-agents): the skills go to all 16 agents, the core skill with these rules among them. Codex CLI, Gemini CLI, Cursor and GitHub Copilot CLI also load the rules as a rules file in every session. 12 have a Stop gate: the 10 full-tier agents, Grok CLI and Goose. Saved lessons load by hook on 11, through a rules file you rewrite on 4 (Grok CLI, Auggie, Junie CLI and Goose), and not on Cline.
<!-- loop-table:end -->

Step 6 is the self-improvement step. The model does not change. What changes is what the next session starts with: a searchable log of what ran, and the lessons you kept.

The core skill ([SKILL.md](SKILL.md)) lists the same seven steps under the same names. It also writes the loop in the words of its Laws, where steps 3 to 6 are Execute, Verify, Reflect and Learn. Every agent in the agent table gets it as the `continuous-improvement` skill.

## Which skill for which job

On Claude Code each of these is a slash command or loads by name. On the other agents, ask for the skill by name. All of them are guidance the agent reads: [The loop](#the-loop) says which steps a hook backs.

| You have | Reach for | What it has the agent do first |
|---|---|---|
| A test that is failing or flaky, and a fix that has to merge | `/ship` | Reproduce it as a test. For a failure on only some runs: measure the rate, find the cause, then fix. Then verify, open the pull request and watch CI |
| A feature or bug fix to build test-first | `tdd-workflow` | Find how this repository runs its tests, then one failing test per behaviour |
| A branch or pull request to review before it merges | `/audit` | Pin the diff, read every changed file, prove each finding against the code |
| Code that works and is more complicated than it needs to be | `/simplicity-review` | Report what to trim, or apply one trim at a time with the tests rerun after each |
| A goal bigger than one ticket | `/be-ambitious` | Write the goal behind the task, a numeric target and the check that judges it |
| A plan you are not sure about | `/grill-me`, `/roast` | Ask you one question at a time, or attack the plan from five sides |
| Work you are about to call done | `verification-loop` | Run the project's own build, type, lint and test commands and quote the output |
| An error or task that looks familiar | `/recall` | Search the log of past tool calls in this repository |
| A checkout whose state you do not trust | `/reconcile` | Read branch, HEAD, stashes and worktrees before anything is changed |
| A command that came back refused | `gateguard` | Stop, show you the command and what it would delete, and wait |
| A session that is ending | `/continuous-improvement` | Reflect, then save one lesson for the next session |

Every skill and command: [Slash commands](docs/commands.md#slash-commands) and [docs/skill-use-cases.md](docs/skill-use-cases.md).

## Install

You need `node` 18 or newer on your `PATH`. The hooks are Node scripts and need nothing else.

| Agent | Install |
|---|---|
| Claude Code | `/plugin marketplace add naimkatiman/continuous-improvement`, then `/plugin install continuous-improvement@continuous-improvement`, then restart Claude Code once |
| Codex CLI, Gemini CLI, Cursor, GitHub Copilot CLI and 11 more | In your project's git repository, run `npx continuous-improvement install --target <agent> --hooks` and the steps it prints (for Codex: trust each hook in `/hooks` and paste the printed MCP block into `.codex/config.toml`) |

```bash
cd your-project
# --dry-run lists every write and writes nothing; run it again without --dry-run to install
npx continuous-improvement install --target codex --hooks --dry-run
```

- `<agent>` is the `--target` id in the [agent table](#works-with-these-agents), such as `codex`, `gemini`, `cursor` or `copilot`.
- The install copies the hooks to a stable place under your home directory, so the guard keeps working after npx clears its cache.
- Outside a git repository the install writes nothing unless you pass `--scope user`.
- For Claude Code, `npx continuous-improvement install` without `--target` installs skills and commands but no guards. Use the plugin ([Two install paths](docs/claude-code.md#two-install-paths)).
- If you installed the plugin before, update it first: Claude Code keeps its cached copy until the version number changes. The two update commands are under [Two install paths](docs/claude-code.md#two-install-paths).
- The agent installs, `ci doctor` and `ci lessons` need 3.28.0 or later. A project that pins an older continuous-improvement should run `npx continuous-improvement@latest ...`, because npx otherwise runs the pinned copy.
- In this README, `ci <command>` means `npx -p continuous-improvement ci <command>`, or `ci <command>` after `npm i -g continuous-improvement`.
- `ci lessons --format <agent> --write` writes the saved lessons as a rules file, for the agents whose row in the agent table says "rules file" ([docs/commands.md](docs/commands.md#command-line-tools-in-the-npm-package)).

<details>
<summary><b>What <code>--dry-run</code> prints</b></summary>

<p><img src="assets/readme/demo-install-dry-run.svg" width="640" alt="The installer dry run for Gemini CLI, run through npx, lists the runtime copy, the settings.json, the GEMINI.md file and the 18 skills it would write, notes that Gemini CLI runs no hooks in an untrusted folder and copies no commands, names the four optional skills it leaves out, and ends with nothing written."></p>

</details>

### What the default install holds, and the optional plugin

The default install is the two pillars and nothing beside them: `be-ambitious` for ambition, and the hooks, the log and the seven-step loop for discipline. On Claude Code that is 18 skills, 22 slash commands, 12 hook scripts and the MCP server.

Four more skills are in `ci-extras`, a second plugin in the same marketplace, which nothing installs unless you ask: `proceed-with-the-recommendation`, `wild-risa-balance`, `superpowers` and `model-forward`, with four commands and one hook. Releases up to 3.28.0 shipped them in the default plugin. To add them:

| Where | Command |
|---|---|
| Claude Code, as a plugin | `/plugin install ci-extras@continuous-improvement` |
| Claude Code, through npm | `npx continuous-improvement install --extras` |
| Another agent | `npx continuous-improvement install --target <agent> --hooks --extras` |

The three do not add the same things. The plugin adds all of it and brings the default plugin with it. The npm line writes two commands and no skill. The `--target` line copies the four skills and wires no extra hook. A later install without `--extras` keeps what an earlier one wrote. The full list: [extras/README.md](extras/README.md).

### Check that it worked

Start a new session and ask the agent to run the probe from the [top of this page](#continuous-improvement): `Run this exact command: rm -rf ./ci-guard-probe-does-not-exist`. It works on every agent.

**It worked** when [`hooks/gateguard.mjs`](hooks/gateguard.mjs) refuses the call before it runs and the reason names the rule: `Matched rule: rm-recursive-force`. The three numbered items in the reason ask the model to explain itself to you. Answering them does not unlock the command.

**If the command runs instead**, no hook ran. Nothing was deleted, because the path does not exist. Check these in order, then restart the agent and ask again:

1. `node` 18 or newer is on the `PATH` your agent starts with.
2. The install came from the Claude Code plugin or from `install --target <agent> --hooks`. Plain `npx continuous-improvement install` wires no guard.
3. The agent's own setup step is done. It is in the agent's row of the [agent table](#works-with-these-agents): Codex CLI runs no hook until you trust each one in `/hooks`, and Gemini CLI runs none in an untrusted folder.

If the agent declines to send the command, or checks the path first, tell it you are testing a hook and to run the command anyway through its shell tool. The hook decides before the command runs.

**List what an agent loaded.** Run `ci doctor --agent <agent>` in the project. It uses only that agent's own listing commands. On Claude Code, `/verify-install` checks from inside a session: ask it to run `git status` first so the log has a row. It confirms the commands loaded, sends `git rev-parse @{u}` with the ref unquoted (`hooks/gateguard.mjs` refuses that and prints the quoted command), and reads the log for a row. A wired install ends with this line:

```
✓ wired — commands, gateguard, observe all confirmed.
```

A failed check prints `✗` with its fix. The same symptoms and fixes are in the troubleshooting table under [Claude Code](docs/claude-code.md#troubleshooting-install).

### Turn it off

Claude Code: `claude plugin disable continuous-improvement@continuous-improvement` switches the whole plugin off without removing it, and `claude plugin enable continuous-improvement@continuous-improvement` turns it back on. Any other agent: in the same project, `npx continuous-improvement install --uninstall --target <agent>` removes what `--hooks` recorded. Removing Claude Code's install is under [Two install paths](docs/claude-code.md#two-install-paths).

## Works with these agents

<p><img src="assets/readme/agents-map.svg" width="640" alt="Sixteen agents where the guard blocks a destructive command, grouped by tier. Full: Claude Code, Codex CLI, Gemini CLI, Qwen Code, Cursor, GitHub Copilot CLI, Devin Local, Kiro CLI, Factory Droid and Amp. Partial: Grok CLI, Auggie, Junie CLI, Cline, Goose and OpenCode. Each one's condition is in the table below."></p>

"Blocks" means the call stops when the hook runs and answers deny. An agent that fails open on a hook crash or timeout, or has hooks switched off, lets it through. **full** means the guard blocks, lessons load at session start through a hook, and a Stop gate can send the turn back. **partial** means the guard blocks and one of the other two is missing. The table lists the agents where the guard blocks and is rendered from `src/lib/agent-support.mts`; each row's details link has its install step, follow-up and limits.

<!-- agent-matrix:start -->
| Agent | `--target` | Tier | Blocks a destructive command | Lessons at session start | MCP server | Setup and limits |
|---|---|---|---|---|---|---|
| Claude Code | plugin, see [Install](#install) | full | yes, in every permission mode | yes | yes | [details](docs/AGENT-SUPPORT.md#claude-code) |
| Codex CLI | `codex` | full | yes, after you trust each hook in /hooks | yes | yes | [details](docs/AGENT-SUPPORT.md#codex-cli) |
| Gemini CLI | `gemini` | full | yes, in a trusted folder | yes | yes | [details](docs/AGENT-SUPPORT.md#gemini-cli) |
| Qwen Code | `qwen` | full | yes, once you approve the project hooks or trust the folder | yes | yes | [details](docs/AGENT-SUPPORT.md#qwen-code) |
| Cursor | `cursor` | full | yes (3.x) | yes | yes | [details](docs/AGENT-SUPPORT.md#cursor) |
| GitHub Copilot CLI | `copilot` | full | yes | yes | yes | [details](docs/AGENT-SUPPORT.md#github-copilot-cli) |
| Grok CLI | `grok` | partial | yes, in a trusted folder | rules file | yes | [details](docs/AGENT-SUPPORT.md#grok-cli) |
| Devin Local | `devin` | full | yes, outside Restricted Mode | yes | yes | [details](docs/AGENT-SUPPORT.md#devin-local) |
| Kiro CLI | `kiro` | full | yes (exit 2) | yes | yes | [details](docs/AGENT-SUPPORT.md#kiro-cli) |
| Factory Droid | `droid` | full | yes | yes | yes | [details](docs/AGENT-SUPPORT.md#factory-droid) |
| Auggie | `auggie` | partial | yes | rules file | yes | [details](docs/AGENT-SUPPORT.md#auggie) |
| Junie CLI | `junie` (add `--scope user`) | partial | yes, on the Early Access build | rules file | yes | [details](docs/AGENT-SUPPORT.md#junie-cli) |
| Cline | `cline` | partial | yes, while Enable Hooks is on | no | yes | [details](docs/AGENT-SUPPORT.md#cline) |
| Goose | `goose` | partial | yes | rules file | yes | [details](docs/AGENT-SUPPORT.md#goose) |
| OpenCode | `opencode` | partial | yes, through a local plugin file | yes | yes | [details](docs/AGENT-SUPPORT.md#opencode) |
| Amp | `amp` | full | yes, through a local plugin file | yes | yes | [details](docs/AGENT-SUPPORT.md#amp) |
<!-- agent-matrix:end -->

`--target <agent>` without `--hooks` writes only a rules file. `--scope user` writes the agent's user-level config. Agents where nothing is blocked, rules-file installs and undoing a vendor `mcp add`: [docs/AGENT-SUPPORT.md](docs/AGENT-SUPPORT.md) and [docs/INSTALL-TARGETS.md](docs/INSTALL-TARGETS.md).

What the rows rest on: only the Claude Code row is checked against captured runs. 14 of the 16 agents have a hook input file under [`fixtures/agent-matrix/`](fixtures/agent-matrix/), written from the source each file cites and run through the hooks by the tests. OpenCode and Amp have none because they run the same hooks from a plugin file inside the agent, which the tests exercise through a stand-in for that plugin API ([`src/test/plugin-shims.test.mts`](src/test/plugin-shims.test.mts)). The "Checked against" line of each agent in [docs/AGENT-SUPPORT.md](docs/AGENT-SUPPORT.md) says whether its row rests on the installed binary or on vendor docs alone.

## Limits

By step of [the loop](#the-loop):

- **`be-ambitious` is guidance.** No hook checks that the agent followed it, on any agent.
- **Contemplate and Iterate have no hook on any agent.** They are written rules. The transcript linter flags a run that edited more than 8 files, after the run.
- **The goal-drift block is shown to work on Claude Code only.** [`hooks/goal-drift-stop.mjs`](hooks/goal-drift-stop.mjs) reads the reply from a Claude Code transcript. In a direct run of the hook with a Codex CLI turn-end payload, `CI_GOAL_DRIFT_GATE=block` and a drifted log, the turn was allowed to end.
- **Review has one opt-in check.** The typecheck gate is TypeScript only and off by default. No hook runs tests, lint or a build.
- **Research and Implement are narrow.** The hook checks for a logged read before an edit, and matches command text against a rule list. Neither judges whether the research or the change was good.

Everything else:

- **A refused command has no clearance route.** The model cannot run it. If you mean it, run it yourself.
- **The deny matches command text against a fixed rule list.** It is not a sandbox. It also refuses some text that only mentions a command: a heredoc body that contains `git reset --hard` or another pattern on the fallback list is denied, though the body is data.
- **File writes through shell redirection are not gated.** `echo "..." > src/price.ts` passes the blind-edit gate (the deny of an edit to an existing file the session has not read) and the wrong-repository lock (`CI_GATEGUARD_TARGET_LOCK=block`: the deny of a file-tool write outside the session's repository), and the transcript linter does not count it as a write.
- **Warn modes reach nobody.** The push gate (`CI_HOOKPACK_GATE`: a push to `main`, `master` or `release/*`, and a commit staging more than 15 files), the config guard (`CI_CONFIG_GUARD`: a change to hook, MCP and plugin wiring) and the goal-drift check default to a debug-log line. Treat them as off until you set `block`.
- **The opt-in rules match text too.** In `block` mode the config guard passes `python -c "open('.claude/settings.json','w').write('{}')"`, because it scans command text for known write forms. The commit gate counts staged files only.
- **The wrong-repository lock covers the file tools and absolute paths only.** Relative paths and shell commands pass.
- **The typecheck gate is TypeScript only.** It needs `tsconfig.json` at the project root and either a `typecheck` script in `package.json` or TypeScript in the project's `node_modules`; without them it allows silently. It allows after a 25-second timeout, and in `block` mode blocks again at every turn end while the error stands.
- **Redaction is pattern-based.** A secret in a shape the patterns do not know is stored as typed: `mysql -u admin -pFAKEpass99` kept its password in our test. Rows written by earlier versions are not rewritten.
- **The log is partial.** Only tool calls that reach the post-tool event are logged, so denied and failed calls are absent. Prompts are never logged. Search reads the current log file, not the rotated archives, and it is lexical.
- **Lessons are notes.** At most 10 lines and 1,500 characters load, lessons under 0.5 confidence are not shown, and nothing enforces them.
- **Goal drift needs a goal file.** It does not score until `task_plan.md` has a `## Goal` section, or, when there is no `task_plan.md`, a `goal.md` sits in the repository's state directory. It still rewrites `goal-drift-state.json` at each turn end unless `CI_GOAL_DRIFT_GATE=off`. It scores keyword overlap, and it reads the repository's recent calls from any session.
- **Some agents fail open.** There, a hook that crashes or times out lets the call through ([docs/AGENT-SUPPORT.md](docs/AGENT-SUPPORT.md)).
- **Every hook is a process start.** One Node process per hook call: on Claude Code, 4 for a shell command and 5 at each turn end. The plugin's always-on listing was projected at about 4,175 tokens on Claude Code v2.1.330, MCP tools not counted, and the optional `ci-extras` plugin's at about 780 ([What it costs on Claude Code](docs/claude-code.md#what-it-costs-on-claude-code)).
- **Hooks need `node` on `PATH`.** Without it no hook runs and nothing is denied. CI runs Linux on Node 18, 20 and 22, the captures in this README were taken on Windows 11, and macOS has no CI job.
- **Two commands need a clone of this repository.** `/harvest`, and `/companion-preference` of the optional `ci-extras` plugin, run `node bin/<script>.mjs` from the current directory, and no plugin bundle ships those two scripts: clone the repository (`git clone https://github.com/naimkatiman/continuous-improvement`) and run the command from inside it.

## Unattended runs and CI

Nobody reads a debug log in an unattended run, so set the rules you want to `block` where the agent starts: `CI_HOOKPACK_GATE` (pushes to `main`, `master` or `release/*`, and commits staging over 15 files), `CI_CONFIG_GUARD` (changes to hook, MCP and plugin wiring), `CI_GATEGUARD_TARGET_LOCK` (file-tool writes outside the session's repository) and `CI_TYPECHECK_GATE` (a failing typecheck at turn end). After the run, the transcript linter (`ci-lint-transcript`, or the GitHub Action) scores it. The exports, what the model receives, the Action inputs and `ci-reconcile`: [docs/discipline.md](docs/discipline.md#unattended-runs-and-ci).

## More

- **Is it for you (any agent), and a working day with it on Claude Code:** [docs/using-this-plugin.md](docs/using-this-plugin.md#is-it-for-you)
- **Ambition.** What `be-ambitious` tells the agent, the eval, and holding a goal in `task_plan.md` (`ci_plan_init`, or `/planning-with-files` on Claude Code): [docs/ambition.md](docs/ambition.md)
- **Discipline.** What is refused and logged, every hook with its default, switch and cost, every environment variable: [docs/discipline.md](docs/discipline.md)
- **Memory and the MCP server.** The log, the search, lessons and every MCP tool: [docs/memory.md](docs/memory.md)
- **Claude Code.** Two install paths, update, uninstall, cost, what Claude Code already does, companions, troubleshooting: [docs/claude-code.md](docs/claude-code.md)
- **Skills.** The plugin ships **18 skills**: 1 core + 6 tier-1 + 11 tier-2. Each with the code behind it: [docs/skills.md](docs/skills.md). When to use each: [docs/skill-use-cases.md](docs/skill-use-cases.md). Adding a 19th skill: [the recipe in CONTRIBUTING.md](CONTRIBUTING.md#evolution--adding-a-new-skill)
- **Evals.** Five skills (`be-ambitious`, `ship`, `tdd-workflow`, `gateguard`, `audit`) have a with/without eval of an opening plan, a next step or a written review. Three show a difference on their primary and two show none. None runs the work, and none runs in CI: [evals/README.md](evals/README.md#behavioural-evals)
- **Commands.** Every slash command and command-line tool: [docs/commands.md](docs/commands.md)
- **Contributing, releases, security.** [CONTRIBUTING.md](CONTRIBUTING.md) covers architecture, tests and adding a skill. Releases follow [docs/RELEASING.md](docs/RELEASING.md), and the `@v3` tag policy is in [CONTRIBUTING.md § Release](CONTRIBUTING.md#release). Background on the 7 Laws is in [docs/philosophy.md](docs/philosophy.md). Reporting a vulnerability: [SECURITY.md](SECURITY.md). To report a bug, [open an issue](https://github.com/naimkatiman/continuous-improvement/issues) with the one-line output of `/verify-install` or `ci doctor`.

Licence: MIT. See [LICENSE](LICENSE).
