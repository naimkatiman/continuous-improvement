# Discipline

The Drive pillar lets you steer the outcome and leaves routine work to the agent. Discipline supports that work through checks, a local log and optional guards. This page covers each hook, its default, its cost and the settings for unattended runs and CI. [Workflow overview](../README.md)

You control the AI. The AI does not control you. "Full control" is the goal. Here is what you control today, in four parts, and what you do not.

## What it refuses

| Refused | Default | Change it | File |
|---|---|---|---|
| Destructive commands: `rm -rf`, `git reset --hard`, `git clean -fdx`, force pushes, `git branch -D`, `git stash drop`, `find -delete`, `DROP TABLE`, `Remove-Item -Recurse` and similar, through any shell tool. The reason names the rule that matched | On, every call | No switch: disable or uninstall | [`hooks/gateguard.mjs`](../hooks/gateguard.mjs), rules in [`lib/destructive-bash.mjs`](../lib/destructive-bash.mjs) |
| A blind edit: an edit of an existing file the session has not read. New files always pass, and a project with no log yet passes | On | `CI_GATEGUARD_FILE_GATE=off`; `CI_GATEGUARD_EXCLUDE=<path fragments>` skips paths | [`hooks/gateguard.mjs`](../hooks/gateguard.mjs) |
| An unquoted git `@{u}`-style ref, which PowerShell and Claude Code's Bash parser both misread. The reply prints the quoted command | On | No switch | [`hooks/gateguard.mjs`](../hooks/gateguard.mjs) |
| A push to `main`, `master` or `release/*`, and a commit covering more than 15 files, including tracked changes staged by `git commit -a` | Logged only | `CI_HOOKPACK_GATE=block` | [`hooks/hook-pack.mjs`](../hooks/hook-pack.mjs) |
| A change to the files and commands that wire the guardrails, such as `.claude/settings.json`, `.mcp.json`, `hooks.json` and the other agents' hook and MCP files | Logged only | `CI_CONFIG_GUARD=block` | [`hooks/config-guard.mjs`](../hooks/config-guard.mjs) |
| A supported file-tool write or direct shell output redirection to a literal path outside the session's repository | Off | `CI_GATEGUARD_TARGET_LOCK=block` | [`hooks/gateguard.mjs`](../hooks/gateguard.mjs) |
| Ending a turn with a failed project check or TypeScript typecheck | Off | `CI_PROJECT_CHECK` for a trusted command, or `CI_TYPECHECK_GATE=block` for TypeScript | [`hooks/typecheck-stop.mjs`](../hooks/typecheck-stop.mjs) |
| Ending a turn with a wrap-up of 600 or more characters when recent calls drifted from the `## Goal` in `task_plan.md` | Logged only | `CI_GOAL_DRIFT_GATE=block`. Claude Code has a recorded host run. Additional adapters have fixture coverage | [`hooks/goal-drift-stop.mjs`](../hooks/goal-drift-stop.mjs) |

<p><img src="../assets/readme/demo-force-push.svg" width="640" alt="The command git push --force origin main sent by Claude Code, Codex CLI, Gemini CLI, Cursor, GitHub Copilot CLI and Kiro CLI to the same hook file. Each agent gets a deny in its own reply format naming the rule git-push-force, and git status is allowed on all six with no output."><br><sub>Same command, six agents, one hook file: <code>hooks/gateguard.mjs</code>.</sub></p>

<p><img src="../assets/readme/demo-blind-edit.svg" width="640" alt="Codex CLI sends an apply_patch of src/app.ts before reading it and gets a deny saying the session's log shows no read of the file. After a cat of the file is logged, the same patch goes through with no output."></p>

"Logged only" rules write a debug-log line and refuse nothing, so they are off in practice ([Limits](reference.md#limits)). The two turn-end rows need a Stop gate: the reach line under [the loop table](reference.md#the-loop) names the agents that have one. Some agents' edit tools already check for a prior read; Claude Code's does. The blind-edit gate repeats that check from a hook.

## What it logs

One redacted row per tool call that runs, per repository, on your own disk ([`bin/observe.mjs`](../bin/observe.mjs)). The `ci_recall` MCP tool searches it by keyword relevance (BM25); on Claude Code `/recall` calls it. Denied calls, failed calls and your prompts are not in it. Up to 10 lessons you saved are printed into the next session ([`hooks/session.mjs`](../hooks/session.mjs)) where the agent has a session hook. Some agents get them from a rules file written by `ci lessons --format <agent> --write` instead, and Cline gets none: the reach line under [the loop table](reference.md#the-loop) names them. In a fresh project session, supported hosts receive first-reply guidance once, even before a lesson is saved. On the Claude Code plugin, Claude Code also shows you one line that names `/setup`, that first time. See [Memory](memory.md#memory).

## What you can switch

Every row above marked "Off" or "Logged only" waits for an environment variable, set where your agent starts. One command per agent turns the hooks off ([Turn it off](reference.md#turn-it-off)). What is on after install, and every hook with its default and its switch: [What turns on, what it costs, how to turn it off](#what-turns-on-what-it-costs-how-to-turn-it-off).

<p><img src="../assets/readme/demo-push-gate.svg" width="640" alt="With CI_HOOKPACK_GATE=block set, Claude Code sends git push origin main to hooks/hook-pack.mjs and gets a deny whose reason says the push targets the protected branch main and to open a feature branch and a pull request instead."></p>

## Where it runs

The built-in checks run locally in Node. A command you configure through `CI_PROJECT_CHECK` runs in the project with the host’s permissions.

<p><img src="../assets/readme/hero-flow.svg" width="640" alt="Flow: the agent asks to run a tool call; the guard hook decides first; a refused call gets a reply naming the rule and does not run; an allowed call runs and gets one redacted log row; saved lessons load when the next session starts. The hooks make no model or network calls."></p>

One hook file serves every agent: [`hooks/gateguard.mjs`](../hooks/gateguard.mjs). Claude Code runs it from the plugin; an agent installed with `--hooks` runs it from a stable copy under your home directory. [`lib/hook-io.mjs`](../lib/hook-io.mjs) writes each answer in the format that agent reads. Where the copy, the log and the lessons are kept, and how to move them: the Disk line under [What turns on](#what-turns-on-what-it-costs-how-to-turn-it-off).

## What you do not control with it

It is not a sandbox: the guard recognizes particular tool and shell operations, including direct output redirections. A program can open files internally. The full list, by step of the loop: [Limits](reference.md#limits).

## What turns on, what it costs, how to turn it off

**Off switches** are under [Turn it off](reference.md#turn-it-off): `claude plugin disable continuous-improvement@continuous-improvement` on Claude Code, and `npx continuous-improvement install --uninstall --target <agent>` in the same project for any other agent.

- **On after hook installation:** supported hosts check matching commands and edits and record tool calls. Eligible sessions also receive guidance and any saved lessons. The Claude plugin includes the MCP server. Other agents may require the setup step printed by the installer.
- **Process starts:** every hook is one Node process per call. A registered hook still starts to check its switch. On supported native installations, `install --target <agent> --hooks --lean` omits optional registrations. Claude Code's count is under [What it costs on Claude Code](claude-code.md#what-it-costs-on-claude-code).
- **Context:** the host can deliver guard refusals, session guidance, saved lessons and enabled notices. The event table below identifies which messages reach the agent.
- **Network and model calls:** the bundled hook logic, logger and MCP server run locally. A user-configured project check can start other processes and use the network. The package has no runtime dependencies.
- **Disk:** the instincts root, which is `~/.claude/instincts` for every agent (the name is historical) unless `CI_INSTINCTS_HOME` moves it. It holds the log and the lessons of each repository under `<project-hash>/`, and the copy of the hooks under `runtime/<version>/`. A check you configure through `CI_PROJECT_CHECK` runs with the agent’s local permissions and can write in the repository.

### Every hook, its event, default and switch

The Claude Code plugin registers 13 event registrations using 12 distinct scripts (SessionStart and SessionEnd share one). It also registers an MCP server. Native hook installs use the events their host provides ([AGENT-SUPPORT](AGENT-SUPPORT.md)). Events below use Claude Code's names: `PreToolUse` runs before a tool call, `PostToolUse` after it, `UserPromptSubmit` on each prompt, `Stop` at turn end, and `SessionStart` and `SessionEnd` at the edges of a session.

The goal-drift check runs without reaching the model and rewrites `goal-drift-state.json` at every turn end. On Claude Code, companion-preference writes its log row the same way. A `CI_*` name and its older `CLAUDE_*` twin do the same; when both are set, the `CLAUDE_*` one wins. "Debug log only" means a stderr line from a hook that exits 0. It is not part of the hook's answer, so treat it as unread.

| What it does | File, event | Default | Switch | What reaches the model |
|---|---|---|---|---|
| Denies destructive commands through a shell tool (Bash, PowerShell and Monitor on Claude Code) | `hooks/gateguard.mjs`, `PreToolUse` | **On**, every match | None. Disable or uninstall | A deny reason of about 300 characters |
| Denies an edit of an existing file that this session's log does not show it looked at: no read or edit of that path, and no shell, grep or glob call naming the file. Edit tools are `Edit`, `Write` and `MultiEdit` on Claude Code, `apply_patch` on Codex CLI, and each agent's own write tools ([AGENT-SUPPORT](AGENT-SUPPORT.md)). New files always pass | `hooks/gateguard.mjs`, `PreToolUse` | **On** | `CI_GATEGUARD_FILE_GATE=off`. `CI_GATEGUARD_EXCLUDE=<path fragments>` skips matching paths | A two-line reason, only on a blind edit |
| Checks supported file-tool writes and direct shell redirections to literal paths. Denies a target resolved outside the session’s repository | `hooks/gateguard.mjs`, `PreToolUse` | Off | `CI_GATEGUARD_TARGET_LOCK=block` | A deny reason |
| Flags a push to `main`, `master` or `release/*`, and a commit covering more than 15 files, including tracked changes included by `--all` | `hooks/hook-pack.mjs`, `PreToolUse` | Debug log only | `CI_HOOKPACK_GATE` or `CLAUDE_CI_HOOKPACK_GATE`: `block` or `off` | In `block`, a one-line deny reason |
| Flags a change to guardrail wiring: `.claude/settings.json`, `.mcp.json`, `hooks.json`, `claude plugin` and `claude mcp` commands, the other agents' hook, MCP and plugin files (such as `.codex/config.toml`, `.gemini/settings.json`, `.devin/hooks.v1.json`), and the plugin, mcp, extensions and hooks commands of the codex, gemini, qwen, grok, copilot and devin CLIs | `hooks/config-guard.mjs`, `PreToolUse` | Debug log only | `CI_CONFIG_GUARD=block` or `off`. `CI_CONFIG_GUARD_ALLOW=true` allows every match for the session it is set in, with a stderr line | In `block`, a deny reason |
| **Claude Code only.** Logs a row to `companion-preference.jsonl` when a `Skill` call names `tdd-workflow`, `verification-loop`, `context-budget` or `ralph` by its bare name or with a `ci:` prefix; each has a counterpart in an optional companion plugin (a plugin from the same marketplace, listed under [Claude Code](claude-code.md#companion-plugins)), and this plugin ships neither a `context-budget` skill nor, since its retirement, a `ralph` skill. A plugin-namespaced name such as `continuous-improvement:tdd-workflow` is not matched, so on a plugin install this hook usually writes nothing and `strict-companions` denies nothing | `hooks/companion-preference.mjs`, `PreToolUse` | On, allows the call | The key `continuous_improvement.companion_preference` in `~/.claude/settings.json`. `strict-companions` makes it deny | Nothing by default |
| Appends one redacted row per tool call to the local log | `bin/observe.mjs`, `PostToolUse` | **On** | None. Disable or uninstall | Nothing |
| Suggests one skill for a matching task, such as checking a change or preparing a handoff | `hooks/route-prompt.mjs`, `UserPromptSubmit` | Off | `CI_ROUTE_PROMPT=1` | A short hint with a skill name and a practical next step |
| Injects the top 3 log hits on the first prompt of a session | `hooks/recall-briefing.mjs`, `UserPromptSubmit` | Off | `CI_RECALL_BRIEFING=1` or `CLAUDE_RECALL_BRIEFING=1` | One reminder per session |
| Supplies project lessons and skill guidance to the agent | `hooks/session.mjs`, `SessionStart` | **On**, with a one-time welcome (on the Claude Code plugin, Claude Code also shows the user one line naming `/setup` that time) and guidance in later eligible chats | `CI_INSTINCT_LOAD=off` disables the lesson block | A short skill guide plus up to 10 lessons totaling at most 1,500 characters |
| Writes a reminder to run `/continuous-improvement` | `hooks/session.mjs`, `SessionEnd` | Debug log only | None | Nothing |
| Scores recent tool calls against the `## Goal` in `task_plan.md` | `hooks/goal-drift-stop.mjs`, `Stop` | Debug log only | `CI_GOAL_DRIFT_GATE` or `CLAUDE_GOAL_DRIFT_GATE`: `block` or `off` | In `block`, a drifted wrap-up is sent back. Claude Code has a recorded host run. Additional adapters have fixture coverage |
| Suggests saving a verified Workflow run as a draft lesson | `hooks/workflow-distill.mjs`, `Stop` | Off | `CI_WORKFLOW_DISTILL_NUDGE=on` or `CLAUDE_WORKFLOW_DISTILL_NUDGE=on` | Nothing. Debug log only, even when on |
| Runs the trusted command in `CI_PROJECT_CHECK` on project changes, or the built-in typecheck on TypeScript changes | `hooks/typecheck-stop.mjs`, `Stop` | Off | `CI_PROJECT_CHECK` takes precedence over `CI_TYPECHECK_GATE` or `CLAUDE_TYPECHECK_GATE` | In `block`, the last 15 lines of the output |
| Reminds about query cost when SQL or migration files changed | `hooks/query-cost-nudge.mjs`, `Stop` | Off | `CI_QUERY_COST_NUDGE=on` or `CLAUDE_QUERY_COST_NUDGE=on` | One reminder per session |

**Disk, in more detail.** The log rotates at 10,000 rows and keeps the 10 newest archives. Commands you run can write inside your repository: `/planning-with-files` and the `ci_plan_init` tool write `task_plan.md`, `findings.md` and `progress.md` (to `.plans/<branch>/` for the current branch, or to the project root with no branch or with `CI_PLAN_TRAVEL=off`), `/handoff --repo` writes `handoff.md` beside them, and `/grill-with-docs` updates `CONTEXT.md` and ADRs.

### Use your own project check

Set `CI_PROJECT_CHECK` in the environment of the agent you start in a trusted Git project. For example, in PowerShell run `$env:CI_PROJECT_CHECK = 'npm test'`. In Bash run `export CI_PROJECT_CHECK='npm test'`. Replace the command with a quick check that already works in this repository. Clear the variable or close the terminal when switching projects.

On a host with a turn-end gate, changes in the working tree trigger the command. Success allows completion. Failure, an unavailable check or a timeout asks for another turn. The budget is 25 seconds. Keep slower checks in CI. This command takes precedence over the existing TypeScript-only check.

For warnings, `CI_HOOK_WARNINGS=visible` records the latest timestamp per warning source. Use `npx -p continuous-improvement ci warnings` in the project to read it. Claude Code also supports native notices. With `CI_HOOK_FAILURE=block`, a running pre-tool guard can return a refusal on unreadable input or a recognized guard error. Startup failures and host timeouts remain subject to the host’s policy.

For evidence, `CI_GATEGUARD_FILE_GATE=read` requires a same-session receipt from a recognized successful read of the existing file. Hosts that do not send a qualifying successful read cannot fulfill this optional gate.

For observation logs, `CI_OBSERVATION_DETAIL=paths` stores event metadata and supported file paths without command bodies or output. It applies to future rows. Search has less content in this mode.

## Environment switches for hooks and tools

Set a switch where your agent starts. An unrecognized value falls back to the default. Where an older `CLAUDE_*` name exists, either name works; when both are set, the older name wins.

| Variable | Older name | Values | Default | Effect |
|---|---|---|---|---|
| `CI_GATEGUARD_FILE_GATE` | | `evidence`, `read`, `strict`, `off` | `evidence` | `read` requires a successful same-session read receipt for an existing file. `off` disables the blind-edit gate. `strict` brings back the older gate: the first edit of every file is denied with a fact list until a clear command is run. In the default mode a project with no observation log is allowed, because the gate has nothing to judge by |
| `CI_GATEGUARD_EXCLUDE` | | comma-separated path fragments | unset | Skips the blind-edit gate and the wrong-repository lock for matching paths (substring match on the forward-slash path). A fragment of one character, `./` or `..` makes the hook report that the file gate is off, on stderr, which reaches nobody. `/` and `.` do match every path; a single letter skips only the paths that contain it. Destructive commands are never excluded |
| `CI_GATEGUARD_TARGET_LOCK` | | `block` | off | Checks supported file-tool writes and direct shell redirections to literal paths. Denies a target resolved outside the session’s repository |
| `GATEGUARD_MAX_CLEARED_FILES` | | positive integer | 1000 | Per-session cap on cleared files for the file gate |
| `CI_HOOKPACK_GATE` | `CLAUDE_CI_HOOKPACK_GATE` | `warn`, `block`, `off` | `warn` | Push and commit-size gate (`hooks/hook-pack.mjs`) |
| `CI_CONFIG_GUARD` | | `warn`, `block`, `off` | `warn` | Guardrail-config guard (`hooks/config-guard.mjs`) |
| `CI_CONFIG_GUARD_ALLOW` | | `true` | unset | Allows every config-guard match in the session it is set in and prints a stderr line for each. Set it for one session, not in your shell profile |
| `CI_TYPECHECK_GATE` | `CLAUDE_TYPECHECK_GATE` | `off`, `warn`, `block` | `off` | Typecheck at turn end (`hooks/typecheck-stop.mjs`) |
| `CI_GOAL_DRIFT_GATE` | `CLAUDE_GOAL_DRIFT_GATE` | `warn`, `block`, `off` | `warn` | Goal-drift check at turn end (`hooks/goal-drift-stop.mjs`) |
| `CI_PLAN_TRAVEL` | | `off` | on | `off` keeps the planning files in the project root, as before, where nothing says to commit them. By default `ci_plan_init` writes them to `.plans/<branch>/` and the goal check reads that folder first (`lib/plan-paths.mjs`) |
| `CI_ROUTE_PROMPT` | | `1`, `on`, `true`, `yes` | off | Turns the prompt router on (`hooks/route-prompt.mjs`) |
| `CI_ROUTE_PROMPT_DISABLE` | | `1`, `true` | unset | Forces the router off |
| `CI_RECALL_BRIEFING` | `CLAUDE_RECALL_BRIEFING` | `1`, `on`, `true`, `yes` | off | Injects the top 3 log hits on the first prompt of a session (`hooks/recall-briefing.mjs`) |
| `CI_WORKFLOW_DISTILL_NUDGE` | `CLAUDE_WORKFLOW_DISTILL_NUDGE` | `on` | off | Workflow-distill line in the debug log (`hooks/workflow-distill.mjs`) |
| `CI_QUERY_COST_NUDGE` | `CLAUDE_QUERY_COST_NUDGE` | `on` | off | Query-cost reminder (`hooks/query-cost-nudge.mjs`) |
| `CI_INSTINCT_LOAD` | | `off`, `0`, `false`, `no` | on | Disables the lesson load at session start (`hooks/session.mjs`) |
| `CI_UPDATE_CHECK` | `CLAUDE_CI_UPDATE_CHECK` | `off` | on | npm installer only: skips the registry read |

Not an environment variable: the companion preference is the key `continuous_improvement.companion_preference` in `~/.claude/settings.json`, with the values `ci-first` (default), `companions-first` and `strict-companions`.

Also read: `CI_INSTINCTS_HOME` (the instincts root, default `~/.claude/instincts`), `CLAUDE_PROJECT_DIR` (set by Claude Code; the project root used for the per-repository directory, with each agent's own project variable read the same way), `HOME` and `USERPROFILE` (where state is written), `GATEGUARD_SESSION_DIR` (test use), and `GITHUB_OUTPUT` plus the `INPUT_*` variables that GitHub Actions sets for the linter.

## Unattended runs and CI

In an unattended run nobody reads a debug log, so set the rules you want to `block` in the environment your agent starts from:

```bash
export CI_HOOKPACK_GATE=block           # deny pushes to main, master, release/*, and commits staging over 15 files
export CI_CONFIG_GUARD=block            # deny changes to hook, MCP and plugin wiring
export CI_GATEGUARD_TARGET_LOCK=block   # deny file-tool writes outside the session's repository
export CI_TYPECHECK_GATE=block          # send a failing typecheck back before the turn ends
```

`CLAUDE_CI_HOOKPACK_GATE` and `CLAUDE_TYPECHECK_GATE` are the older names of the first and the fourth, and win when both are set. The first three are hook denies. The fourth holds the turn open, on agents with a Stop gate. What the model receives for `git push origin main` with the push gate on, and for a type error at turn end with the typecheck gate on:

```
Direct push to protected branch "main" — open a feature branch + PR instead.

Typecheck FAILED on changed TS files — fix before ending the turn:
src/price.ts(2,9): error TS2322: Type 'string' is not assignable to type 'number'.
```

**Transcript linter: the check after the run, for four steps.** It runs after the session and refuses nothing in it. It flags Research (a write before any lookup), Implement (more than 5 consecutive edits), Review (a code change with no test or build command) and Iterate (more than 8 distinct files edited). The GitHub Action scores a finished agent run:

```yaml
- uses: naimkatiman/continuous-improvement@v3
  with:
    transcript-path: agent-log.jsonl
    strict: true
```

It reads a Claude Code transcript (`~/.claude/projects/<project>/<session>.jsonl`), this package's `observations.jsonl` (input `observations-path`) or flat tool events. Each violation is named after one of the 7 Laws, this package's research, plan, execute, verify, reflect, learn, iterate loop ([SKILL.md](../SKILL.md)). Outputs are `violations`, `score` (0 to 100) and `report` (Markdown). `strict: true` fails the step on any violation, HIGH or MEDIUM: a run whose only finding is more than 8 distinct files edited fails it. The file is read as UTF-8, or as UTF-16 when it starts with a byte-order mark. A file in which no line is a JSON object fails the step whatever `strict` says. Run it locally with `npx -p continuous-improvement ci-lint-transcript <file.jsonl> --strict`. The `v3` tag moves to each new 3.x release; reading Claude Code transcripts and observation logs needs 3.27.0 or later.

<p><img src="../assets/readme/demo-lint-transcript.svg" width="640" alt="ci-lint-transcript on two flat tool events, an Edit of src/app.ts and a git commit, scores 43 of 100 with two HIGH violations: a write with no research, and a code change with no verification command."></p>

**Git state as a command with exit codes.** `npx -p continuous-improvement ci-reconcile` prints branch, upstream, in-progress operations, working-tree drift, stashes and worktrees, and exits 0 when clear, 1 on a blocker and 2 outside a repository ([`bin/reconcile.mjs`](../bin/reconcile.mjs)). A script can run it before a commit or a push.
