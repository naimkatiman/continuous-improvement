# continuous-improvement

**Aim high. Stay in control.** Ambition sets the goal. Drive keeps the work moving. Your agent handles routine steps and checks the result. By default, when a choice changes the outcome, it offers three concise options, recommends one and explains why.

**Try one task.** Paste this into your agent, or [use your own goal](https://continuous-improvement.dev/#setup):

> Help a new contributor run this project. Follow the README as a newcomer would. Fix the first step that fails, then repeat it and show me the result.

**Use it for everyday work.** From your project folder, run:

```sh
npx continuous-improvement start
```

Press Enter for **Choose at meaningful decisions**, or select **Steer at milestones**. With milestones, agree on the goal and what success looks like up front. The agent works independently and checks back when a milestone needs your decision. To select this directly or switch later, run `npx continuous-improvement start --steering milestones`.

Setup saves a short instruction for your agent, looks for an existing check and recommends one first step. In a new project chat, ask “Where should I start?” The agent is asked to suggest one improvement based on what it sees and explain how to check the result. If you already have a task, give it that task directly. For changes, the instruction tells the agent to fix a failure it caused and try again once.

The starter works with Claude Code, Codex, Gemini, Cursor and GitHub Copilot project instructions. Other agents can use the one-task prompt. If you want tool-call guards or persistent logs, see [optional hook installation](#install). [Quickstart](QUICKSTART.md) · [What the checks cover](#limits)

As you work, the agent can introduce one available skill when it becomes useful. For example, it can help you verify a fix or prepare a handoff. Ask “Which skill would help here?” or say “Skip skill tips” for a quieter chat. [See examples by task](docs/skill-use-cases.md)

<p><img src="assets/readme/pillars-loop.svg" width="640" alt="Two pillars and the loop that joins them. Ambition: the be-ambitious skill, guidance the agent reads. Drive: you steer the outcome, with choices and checks. Optional hooks run on your machine. Seven steps in order: Research (Law 1), Plan (Law 2), Implement (Law 3), Review (Law 4), Contemplate (Law 5), Relearn and learn (Law 7), Iterate (Law 6). Research and Implement have a hook that refuses by default. Plan and Review have a gate that is off until you switch it on. Relearn and learn records and loads. Contemplate and Iterate are written rules with no hook."><br><sub>Ambition sets the goal. The loop is how the work gets done. The marks say what code backs each step.</sub></p>

## The loop

Seven steps, in the order the work happens. The third column is what the agent is told. The fourth is what code does, and where it says "None" no hook runs.

Three terms the table uses. A **Law** is the core skill's name for the rule at a step. The numbers are the package's own and are not renumbered, so step 6 is Law 7 and step 7 is Law 6. An **MCP tool** (the `ci_*` names) is a function the agent can call on this package's local [MCP server](docs/memory.md#mcp-server). A **lesson** is a note saved for later sessions, and the tool names call it an instinct. The tiers in the line under the table are defined in [Works with these agents](#works-with-these-agents).

<!-- loop-table:start -->
| Step | Law | What the agent is given | What a hook does |
|---|---|---|---|
| 1. Research | Law 1, Research Before Executing | The rule: find what exists, the constraints and what can break before acting. Skills `recall`, `reconcile`, `grill-me`, `roast`. The `ci_recall` MCP tool searches the log when called | **Refuses by default.** [`hooks/gateguard.mjs`](hooks/gateguard.mjs) denies an edit of an existing file when the session's log shows no read of it. It checks that one thing. Switch: `CI_GATEGUARD_FILE_GATE=off` |
| 2. Plan | Law 2, Plan Is Sacred | `be-ambitious` sets the goal and a target first. State the scope, check and fallback. Follow the user's setup preference: ask at meaningful decisions by default, or work independently until a milestone needs a decision. When asking, offer three concise options, recommend one and explain why. `ci_plan_init` writes `task_plan.md`, and `ci_goal_check` scores recent calls against its `## Goal` | **Off until you switch it on.** [`hooks/goal-drift-stop.mjs`](hooks/goal-drift-stop.mjs) with `CI_GOAL_DRIFT_GATE=block` sends a drifted wrap-up back. Claude Code has a recorded host run. Tests replay final replies from Codex, Devin, Gemini, Goose, Grok and Qwen. No hook requires a plan before the first edit |
| 3. Implement | Law 3, One Thing at a Time | The rule: finish and verify one task before the next. Skills `tdd-workflow`, `ship` | **Refuses by default.** [`hooks/gateguard.mjs`](hooks/gateguard.mjs) denies destructive commands on every matching call, with no switch. With `CI_HOOKPACK_GATE=block`, [`hooks/hook-pack.mjs`](hooks/hook-pack.mjs) denies a push to `main`, `master` or `release/*` and a commit over 15 files, including tracked changes that an all-files commit would stage. No hook checks "one thing at a time" itself |
| 4. Review | Law 4, Verify Before Reporting | The rule: done means the code ran and the result was checked. Skills `verification-loop`, `simplicity-review`, `audit` | **Off until you switch it on.** [`hooks/typecheck-stop.mjs`](hooks/typecheck-stop.mjs) runs a trusted project command set in `CI_PROJECT_CHECK` on the 12 agents with a Stop gate (a hook that runs when the agent ends its turn and can send it back). Use a short test, lint or build command. A failed or timed-out check holds the turn open. The existing `CI_TYPECHECK_GATE=block` checks TypeScript changes when no project command is set. After the run, the [transcript linter](#unattended-runs-and-ci) flags a code change with no test or build command |
| 5. Contemplate | Law 5, Reflect After Every Session | The reflection block: what worked, what failed, what to do differently, a rule worth saving and an optional next action if work remains. The `ci_reflect` MCP tool can record a measured attempt and show its latest result | **None.** A written rule. When called with an outcome, the reflection tool stores the reported evidence and requires a next attempt for a retry |
| 6. Relearn and learn | Law 7, Learn From Every Session | Lessons you or the agent save with `ci_create_instinct` and strengthen or weaken with `ci_reinforce`. Skill `skill-distillation` | **Records and loads.** [`bin/observe.mjs`](bin/observe.mjs) logs each tool call that runs. [`hooks/session.mjs`](hooks/session.mjs) prints up to 10 saved lessons at session start (`CI_INSTINCT_LOAD=off` stops it): by hook on 11 agents, through a rules file you rewrite on 4, not at all on 1. Nothing saves, applies or fades a lesson for you |
| 7. Iterate | Law 6, Iterate Means One Thing | The rule: one change, verify, next change. Continue with one in-scope step if needed. Stop when the goal is met | **None.** A saved retry identifies the next attempt. After a run, the [transcript linter](#unattended-runs-and-ci) flags more than 8 files edited |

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

## Connect an agent

From a checkout, run `node bin/cli.mjs describe --json` to list the package version, tool input schemas and bundled skill URIs. The command reads package metadata and runs no project commands.

Start the same interface over stdio with `node bin/cli.mjs mcp`. An MCP client can call `tools/list`, read a skill returned by `resources/list`, and call `ci_status` to inspect the current project. The default mode exposes four tools. Pass `--mode expert` to either command for the 19-tool inventory. The repository’s [MCP configuration](.mcp.json) selects expert mode explicitly.

With npm, run `npx --yes continuous-improvement@3.32.0 describe --json` for discovery or `npx --yes continuous-improvement@3.32.0 mcp` for the stdio server. For contributor checks, run `node scripts/resolve-verify-ladder.mjs --json` from the repository root. [Agent guide](llms.txt)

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
- The project-scoped `--hooks` install needs a recognized project directory. Run it from your Git checkout. For user-level configuration, pass `--scope user`.
- For Claude Code, `npx continuous-improvement install` without `--target` installs skills and commands but no guards. Use the plugin ([Two install paths](docs/claude-code.md#two-install-paths)).
- If you installed the plugin before, update it first: Claude Code keeps its cached copy until the version number changes. The two update commands are under [Two install paths](docs/claude-code.md#two-install-paths).
- The agent installs, `ci doctor` and `ci lessons` need 3.28.0 or later. A project that pins an older continuous-improvement should run `npx continuous-improvement@latest ...`, because npx otherwise runs the pinned copy.
- In this README, `ci <command>` means `npx -p continuous-improvement ci <command>`, or `ci <command>` after `npm i -g continuous-improvement`.
- `ci lessons --format <agent> --write` writes the saved lessons as a rules file, for the agents whose row in the agent table says "rules file" ([docs/commands.md](docs/commands.md#command-line-tools-in-the-npm-package)).

<details>
<summary><b>What <code>--dry-run</code> prints</b></summary>

<p><img src="assets/readme/demo-install-dry-run.svg" width="640" alt="The installer dry run for Gemini CLI, run through npx, lists the runtime copy, the settings.json, the GEMINI.md file and the 22 skills it would write, notes that Gemini CLI runs no hooks in an untrusted folder and copies no commands, and ends with nothing written."></p>

</details>

### Check that it worked

Start a fresh session. Ask your agent to run `git rev-parse @{u}` through its shell tool, including the unquoted braces.

**It worked** when the guard replies with a reason starting with `Unquoted git ref @{u}`. The command only looks up the upstream branch if it reaches Git.

**If the command runs instead**, or you get an ordinary shell error, check the following and restart your agent.

1. `node` 18 or newer is on the `PATH` your agent starts with.
2. The install came from the Claude Code plugin or from `install --target <agent> --hooks`. Plain `npx continuous-improvement install` wires no guard.
3. The agent's own setup step is done. It is in the agent's row of the [agent table](#works-with-these-agents): Codex CLI runs no hook until you trust each one in `/hooks`, and Gemini CLI runs none in an untrusted folder.

If the agent declines without using its shell, the installation is still unverified.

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

Without `--hooks`, the npm installer can set up project instructions for Codex, Gemini, Cursor, Windsurf, Zed, Aider and GitHub Copilot. Aider also gets a loader configuration if it needs one. Claude uses the separate home-directory install described above. For the native hook installer, `--scope user` selects user-level configuration. [Agent support](docs/AGENT-SUPPORT.md) · [Install targets and removal](docs/INSTALL-TARGETS.md)

What the rows rest on: only the Claude Code row is checked against captured runs. 14 of the 16 agents have a hook input file under [`fixtures/agent-matrix/`](fixtures/agent-matrix/), written from the source each file cites and run through the hooks by the tests. OpenCode and Amp have none because they run the same hooks from a plugin file inside the agent, which the tests exercise through a stand-in for that plugin API ([`src/test/plugin-shims.test.mts`](src/test/plugin-shims.test.mts)). The "Checked against" line of each agent in [docs/AGENT-SUPPORT.md](docs/AGENT-SUPPORT.md) says whether its row rests on the installed binary or on vendor docs alone.

## Limits

By step of [the loop](#the-loop):

- **`be-ambitious` is guidance.** No hook checks that the agent followed it, on any agent.
- **Contemplate and Iterate have no hook on any agent.** Call `ci_reflect` to save the goal, the check, the result you observed and a next attempt when retrying. Read the latest attempt during a later reflection.
- **Goal drift needs a final reply and a goal.** Claude Code has a recorded host run. Turn-end fixtures also exercise Codex, Devin, Gemini, Goose, Grok and Qwen. Check your own installation before relying on the result.
- **Run a project check at turn end.** Set `CI_PROJECT_CHECK` to a trusted command for the project, such as `npm test` or `python -m unittest`. On supported agents it runs for a dirty Git project and holds the turn on failure or timeout. The total budget is 25 seconds.
- **The default file gate uses the session log as evidence.** A matching file mention can count, and a missing project log allows the edit. Use `CI_GATEGUARD_FILE_GATE=read` to require a recognized, successful read of the existing file in the same session.

Everything else:

- **A destructive shell-command refusal requires a human decision.** Retrying the same command cannot clear it. If you intend the action after reviewing its effect, run it in your own terminal.
- **The deny matches recognized commands.** It is not a sandbox. Standalone quoted `cat` heredocs for supported notes are treated as literal text. Other contexts are checked conservatively.
- **Direct shell output paths go through the file policy.** Turn on `CI_GATEGUARD_FILE_GATE=read` for same-session direct-read evidence. Programs that open a file internally still require host or OS restrictions.
- **Make warnings visible.** Set `CI_HOOK_WARNINGS=visible` to keep the latest warning per source. Run `npx -p continuous-improvement ci warnings` in the project. Claude Code can also display a native notice.
- **Commit and config checks apply to recognized operations.** The commit gate includes staged paths and tracked changes for all-files commits. The config guard checks recognized file and shell writes.
- **The wrong-repository lock is opt-in.** `CI_GATEGUARD_TARGET_LOCK=block` applies to recognized file tools and supported shell output targets.
- **The existing TypeScript gate remains available.** `CI_TYPECHECK_GATE=block` checks TypeScript changes when no project command is configured.
- **Choose how much to log.** `CI_OBSERVATION_DETAIL=paths` keeps metadata and supported file paths, omitting command bodies and all result text from new rows. Rich summaries use pattern-based redaction. Earlier rows are retained.
- **The log is partial.** A post-tool observer can only record events the host emits. `ci_recall` searches the current log by default. Set `include_archives: true` to include the tails of up to three recent archives.
- **Lessons are notes.** At most 10 lines and 1,500 characters load, lessons under 0.5 confidence are not shown, and nothing enforces them.
- **Goal drift needs a goal file.** It does not score until `task_plan.md` has a `## Goal` section, or, when there is no `task_plan.md`, a `goal.md` sits in the repository's state directory. It still rewrites `goal-drift-state.json` at each turn end unless `CI_GOAL_DRIFT_GATE=off`. It scores keyword overlap, and it reads the repository's recent calls from any session.
- **Control how errors are handled.** `CI_HOOK_FAILURE=block` can refuse recognized pre-tool errors. A host that allows calls when a hook process never starts or times out can still proceed. See [agent support](docs/AGENT-SUPPORT.md).
- **Every registered hook has a startup cost.** Supported native-config installs accept `--hooks --lean` to omit optional registrations. Claude Code and other fixed-manifest installs still launch their registered hooks.
- **Hooks require Node 18 or newer.** Run `node --version` in the terminal your agent uses. The [no-install walkthrough](QUICKSTART.md#try-it-without-an-install) also works in plain chat. CI includes a macOS build and test job.
- **The plugin bundles its reporting commands.** `/harvest` and `/companion-preference` run from the installed plugin. The npm equivalents are `ci harvest` and `ci companion-preference`.

## Unattended runs and CI

For an unattended run, enable the checks you need where the agent starts. `CI_HOOKPACK_GATE=block` covers protected pushes and recognized commits over 15 files, including tracked changes picked up by an all-files commit. `CI_CONFIG_GUARD=block` protects recognized changes to agent configuration. `CI_GATEGUARD_TARGET_LOCK=block` checks supported file-tool and direct shell output paths against the project boundary.

To verify a changed Git project at turn end, set `CI_PROJECT_CHECK` to a trusted quick command such as `npm test`. With no project command configured, `CI_TYPECHECK_GATE=block` is available for TypeScript changes. After the run, the transcript linter or GitHub Action can score the recorded work. [Unattended setup and CI](docs/discipline.md#unattended-runs-and-ci)

## More

- **Is it for you (any agent), and a working day with it on Claude Code:** [docs/using-this-plugin.md](docs/using-this-plugin.md#is-it-for-you)
- **Ambition.** What `be-ambitious` tells the agent, the eval, and holding a goal in `task_plan.md` (`ci_plan_init`, or `/planning-with-files` on Claude Code): [docs/ambition.md](docs/ambition.md)
- **Discipline.** What is refused and logged, every hook with its default, switch and cost, every environment variable: [docs/discipline.md](docs/discipline.md)
- **Memory and the MCP server.** The log, the search, lessons and every MCP tool: [docs/memory.md](docs/memory.md)
- **Claude Code.** Two install paths, update, uninstall, cost, what Claude Code already does, companions, troubleshooting: [docs/claude-code.md](docs/claude-code.md)
- **Skills.** The plugin ships **22 skills**: 1 core + 1 featured + 7 tier-1 + 12 tier-2 + 1 always-bundled companion. Each with the code behind it: [docs/skills.md](docs/skills.md). When to use each: [docs/skill-use-cases.md](docs/skill-use-cases.md). Adding a 23rd skill: [the recipe in CONTRIBUTING.md](CONTRIBUTING.md#evolution--adding-a-new-skill)
- **Evals.** Five skills (`be-ambitious`, `ship`, `tdd-workflow`, `gateguard`, `audit`) have a with/without eval of an opening plan, a next step or a written review. Three show a difference on their primary and two show none. None runs the work, and none runs in CI: [evals/README.md](evals/README.md#behavioural-evals)
- **Commands.** Every slash command and command-line tool: [docs/commands.md](docs/commands.md)
- **Contributing, releases, security.** [CONTRIBUTING.md](CONTRIBUTING.md) covers architecture, tests and adding a skill. Releases follow [docs/RELEASING.md](docs/RELEASING.md), and the `@v3` tag policy is in [CONTRIBUTING.md § Release](CONTRIBUTING.md#release). Background on the 7 Laws is in [docs/philosophy.md](docs/philosophy.md). Reporting a vulnerability: [SECURITY.md](SECURITY.md). To report a bug, [open an issue](https://github.com/naimkatiman/continuous-improvement/issues) with the one-line output of `/verify-install` or `ci doctor`.

Licence: MIT. See [LICENSE](LICENSE).
