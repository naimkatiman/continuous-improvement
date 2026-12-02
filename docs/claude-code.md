# Claude Code

This page is for Claude Code users of the plugin the [README](../README.md) describes: the two install paths, update and uninstall, what it costs, what Claude Code already does, the companion plugins and install troubleshooting.

Claude Code installs this as a plugin. A hook deny holds in every permission mode, bypass included, so the refusals in [discipline.md](discipline.md#what-it-refuses) apply in auto and bypass mode too.

## Two install paths

On Claude Code, the plugin and `npx continuous-improvement install` without `--target` install different things, with little overlap. Do not run both against the same `~/.claude/`. If you used the npm installer before, uninstall it first. The installer prints a warning when it finds a plugin install. If you don't know which to pick, use the plugin.

| | Plugin (two `/plugin` commands) | npx install (no `--target`) |
|---|---|---|
| Guards: destructive deny, blind-edit gate, push gate, config guard, wrong-repository lock | Yes | No |
| Turn-end hooks and prompt hooks | Yes | No |
| Skills / commands | 18 / 22 | 2 / 8 |
| Tool-call log | 1 row per successful call | 2 rows per call (start and complete) |
| Lesson hook at session start and end | Registered | `--mode expert` only |
| MCP server | Registered, 19 tools | `--mode expert` writes an `mcpServers` entry to `~/.claude/settings.json`. Not verified: that current Claude Code loads a server from that file (its docs name `~/.claude.json`) |
| Starter lesson packs | Bundled. Load react, python, go or meta with the `ci_load_pack` tool | `--pack react`, `python`, `go` (8 lessons each) or `meta` (2) |
| Rules files for other agents | No | `--target <agent>` (see [docs/INSTALL-TARGETS.md](INSTALL-TARGETS.md)) |
| Where it lives | Claude Code's plugin cache | `~/.claude/skills`, `~/.claude/commands`, `~/.claude/instincts`, `~/.claude/settings.json`, and `~/.claude/claude_desktop_config.json` if that file already exists (`--mode expert`) |

The doubled name in `/plugin install continuous-improvement@continuous-improvement` is `<plugin>@<marketplace>`.

**The optional plugin.** The default plugin holds the two pillars and nothing beside them: `be-ambitious` for ambition, and the hooks, the log, the MCP server and the seven-step loop for discipline. Four more skills (`proceed-with-the-recommendation`, `wild-risa-balance`, `superpowers` and `model-forward`), four commands and one hook are in `ci-extras`, which nothing installs unless you ask.

- `/plugin install ci-extras@continuous-improvement` adds all of it. The plugin names this one as a dependency, so Claude Code installs both.
- `npx continuous-improvement install --extras`, the npm path, writes two commands, `/proceed-with-the-recommendation` and `/superpowers`. It copies no skill and wires no hook.
- A later npm install without `--extras` keeps and refreshes what an earlier one wrote. No flag removes the optional copies alone: delete the file, and an install without `--extras` does not bring it back.

What each install adds, file by file: [extras/README.md](../extras/README.md).

**Update.** Plugin: `claude plugin marketplace update continuous-improvement`, then `claude plugin update continuous-improvement@continuous-improvement`. The new version loads in your next session, or after `/reload-plugins`. Claude Code keeps a cached plugin until its version number changes, so changes merged after the latest release reach an installed plugin with the first release that raises the version. [CHANGELOG.md](../CHANGELOG.md) lists each release. Releases up to 3.28.0 shipped the four optional skills in this plugin. A release after it does not hold them, so after the update they are gone until you install `ci-extras`, and nothing prints a notice. A live update across that change was not tested here. npm: run the same `npx` command again. With `--mode expert`, run `npx continuous-improvement install --uninstall` first, because a re-run keeps the existing MCP server entry and its old path.

**Uninstall the plugin.**

```bash
claude plugin uninstall continuous-improvement@continuous-improvement
claude plugin marketplace remove continuous-improvement
```

Then delete `~/.claude/instincts/` and `~/.claude/hook-telemetry/` by hand. The hooks write there, not into the plugin's own data directory. `~/.claude/instincts/` holds the log and the lessons for every repository. Delete `task_plan.md`, `findings.md` and `progress.md` from a project if you asked for them.

**Uninstall the npm install.** Run `npx continuous-improvement install --uninstall`. This removes both skills, the 8 commands, `proceed-with-the-recommendation` and `superpowers` when an `--extras` install or an earlier version wrote them, the retired `workspace-surface-audit`, `ralph`, `swarm` and `learn-eval` commands when an earlier version left them, the logger, the session hook, their rows in `~/.claude/settings.json` and the `mcpServers.continuous-improvement` entry. It keeps `~/.claude/instincts/` and says so. It also leaves `~/.claude/.continuous-improvement-staging/`, empty `commands` and `skills` directories, empty hook arrays in `settings.json`, and any rules file that `--target` wrote into a project. Delete those by hand.

**The MCP server in `/mcp`.** It appears as `plugin:continuous-improvement:continuous-improvement`, and its tools are named `mcp__plugin_continuous-improvement_continuous-improvement__<tool>`. If `/mcp` also lists a second `continuous-improvement` server that you added at user scope from an npm copy, Claude Code runs both because their commands differ; remove that one with `claude mcp remove continuous-improvement`.

## What it costs on Claude Code

**Process starts.** Each registration is one Node process: 13 registrations across the 12 scripts. That is 1 start for a Read, Grep, Glob, Skill or MCP tool call (the logger), 3 for an Edit or Write, 4 for a Bash, PowerShell or Monitor command, 2 for each prompt, 5 for each turn end, and 1 each for session start and end. The optional `ci-extras` plugin registers one more script, `hooks/companion-preference.mjs`, which makes it 2 starts for a Skill call where that plugin is installed.

**Context.** The plugin adds 28 names to the listing Claude Code carries on every turn: 18 skills and 22 commands, 12 of which share a name. Together they carry about 15,100 characters of names and descriptions (each `name` and `description` value in the frontmatter of the 40 files, counted for this version), the 3 bundled agent definitions another 574, and the MCP server adds 19 tool definitions (8,279 characters as the server serializes them, about 2,070 tokens at 4 characters per token). `claude plugin details continuous-improvement@continuous-improvement` projected the always-on listing at about 4,175 tokens on Claude Code v2.1.330, MCP tools not counted, for these 40 files, and the same command projected about 780 for `ci-extras`. Both were read from a local install of the built plugins into an empty config directory. An earlier projection, about 4,500 tokens on Claude Code v2.1.325, was taken at a set of 41 names. Since then `be-ambitious` added 762 characters (about 190 tokens), descriptions rewritten after it added about 5,600, the retirement of `token-budget-advisor` removed 563, the retirement of `strategic-compact` removed 536 while the `handoff` description that took over its one rule grew by 19, the retirement of `state-reconciliation` removed 534, the retirement of `recovery-classification` removed 518, the retirement of `worktree-safety` removed 506, the retirement of `workspace-surface-audit` removed 618 (494 for the skill and 124 for its command), the retirement of `ralph` removed 679 (587 for the skill and 92 for its command), and the retirement of the `/swarm` and `/learn-eval` commands removed 370 (221 and 149). The move of `model-forward` and its command to the optional `ci-extras` plugin removed 705 (543 and 162), the move of `proceed-with-the-recommendation`, its command and `wild-risa-balance` removed 1,311 (1,082 for the two skills and 229 for the command), and the move of `superpowers`, its command and `/companion-preference` removed 964 (549 for the skill, 286 and 129 for the two commands). Installing that plugin adds them back: its 4 skills and 4 commands carry about 3,000 characters. It counts `agents/README.md` as a fourth agent. Claude Code can load MCP tools on demand, so that part of the cost can be lower. Run the same command to see the projection for your client.

**Beside Claude Code's own memory.** Auto memory is on by default, loads `MEMORY.md` into every conversation and already saves your corrections. The lesson store overlaps it. What auto memory does not keep is a record of tool calls with ranked search, which is items 1 and 2 under [Memory](memory.md#memory). If you want one place for notes, set `CI_INSTINCT_LOAD=off` and keep using auto memory. The log and the search work without lessons.

## What Claude Code already does

Use the native feature first. The third column is what each one leaves open. The plugin fills some of these gaps and not others, as noted.

| Claude Code feature | What it covers | What it leaves open |
|---|---|---|
| [Plan mode](https://code.claude.com/docs/en/permission-modes) | Blocks edits until you approve the plan | A plan file in the repository |
| [Permission modes and the auto-mode classifier](https://code.claude.com/docs/en/permission-modes) | By default blocks force pushes, `git reset --hard`, `git clean -fd`, `git stash drop`, deploys and migrations | Branch policy. The classifier allows "pushing to any branch of the repository you're working in, including the default branch" |
| [Permission deny rules](https://code.claude.com/docs/en/permission-modes) | "Deny rules block in every mode, including `bypassPermissions`" | The rules. You write them |
| [`permissions.blockWritesOutsideWorkingDirectories`](https://code.claude.com/docs/en/permission-modes) | `Write`, `Edit` and `NotebookEdit` refuse paths outside the working directories (v2.1.314 and later) | Shell commands. The plugin's opt-in wrong-repository lock (a hook that denies a file-tool write outside the session's repository) does not cover them either |
| [Hooks](https://code.claude.com/docs/en/hooks) | The enforcement mechanism. A hook deny holds in every permission mode | Policy content. Everything this plugin enforces is a hook you could write yourself |
| [Auto memory and `CLAUDE.md`](https://code.claude.com/docs/en/memory) | On by default in local sessions. Loads the first 200 lines or 25KB of `MEMORY.md` into every conversation and saves your corrections | A record of tool calls and ranked search over it. Memory is "context, not enforced configuration" |
| [Checkpoints and `/rewind`](https://code.claude.com/docs/en/how-claude-code-works) | Per-edit file undo, within and across resumed sessions | Remote side effects. It is not a backup. The plugin does not fill this |
| [Worktrees](https://code.claude.com/docs/en/worktrees), [subagents](https://code.claude.com/docs/en/sub-agents), [workflows](https://code.claude.com/docs/en/workflows) | Isolation, per-agent tool scoping, fan-out, verify-and-vote | Ownership between sessions you launched separately in one checkout. The plugin does not fill this; `ci-reconcile` only reports git state |
| [`/goal`](https://code.claude.com/docs/en/goal) | A fresh-model completion check after every turn | It judges the transcript and runs no command |
| [`/code-review` and `/security-review`](https://code.claude.com/docs/en/ultrareview) | Bug-focused local review and multi-agent cloud review | Blocking a merge on the findings. The plugin does not fill this |
| [`/verify` and `/run`](https://code.claude.com/docs/en/skills) | Observing the running app | Running the typecheck, test and lint ladder as PASS or FAIL |
| Read-before-edit in the [Edit tool](https://code.claude.com/docs/en/tools-reference) | A harness check that the file was read first, under model and prompt conditions | Whether the read was enough. The plugin's blind-edit gate repeats the check from a hook, which is an overlap |

The plugin overlaps Claude Code in five places. The destructive-command deny overlaps the auto-mode classifier, which already blocks several of the same git commands; the hook also holds in the other permission modes, bypass included, and names the rule it matched. The blind-edit gate overlaps the Edit tool's read check, the wrong-repository lock overlaps `blockWritesOutsideWorkingDirectories`, and the lesson store overlaps auto memory. A share of the prose skills overlaps too: an [audit of all 28 skills](audits/2026-11-20-frontier-model-audit.md) against current Claude Code ended with none kept as is, 14 to slim, 4 to merge and 10 to retire. Since the audit, six have been rewritten (the core skill, `gateguard`, `ship`, `tdd-workflow`, `audit` and `simplicity-review`, the last three of which it marked to retire or merge), seven have been retired (`token-budget-advisor`, `strategic-compact`, `state-reconciliation`, `recovery-classification`, `worktree-safety`, `workspace-surface-audit` and `ralph`, all of which it marked to retire), two commands were retired with their skills (`/workspace-surface-audit`, which the audit did not rate separately, and `/ralph`, which it also marked to retire), two commands with no skill of the same name were retired (`/swarm` and `/learn-eval`, both of which it marked to retire, so three of the four commands it marked to retire are gone), none has been merged, and the rest of its retirements, merges and slim rewrites are still listed as open in [docs/deferred.md](deferred.md). Of the other 21, 17 still ship in the plugin and four (`model-forward`, `proceed-with-the-recommendation`, `superpowers` and `wild-risa-balance`) moved to the optional `ci-extras` plugin. With `be-ambitious` added since, the plugin's 18 count toward the listing cost above. The loop is the method. The hooks, the log, the MCP server and the command-line tools are the part that executes. Judge every refusal claim on the hooks, and judge `be-ambitious` on the result against the target it set.

The audit behind the Claude Code comparison, with a verdict per skill, is [docs/audits/2026-11-20-frontier-model-audit.md](audits/2026-11-20-frontier-model-audit.md).

## Companion plugins

The marketplace lists six plugins: this one, its optional `ci-extras` plugin, and `superpowers`, `agent-skills`, `ruflo-swarm` and `oh-my-claudecode`. `ci-extras` holds skills and commands that are not installed by default (`proceed-with-the-recommendation`, `wild-risa-balance`, `superpowers` and `model-forward`) and registers one hook on Skill calls; `/plugin install ci-extras@continuous-improvement` adds it, and brings this plugin with it as a dependency. The `companion_preference` setting does nothing without it: only the hook that `ci-extras` registers reads the setting, so `strict-companions` denies nothing until `ci-extras` is installed as a Claude Code plugin. Neither npm installer wires that hook. The four companions are pinned snapshots of other projects, recorded in [third-party/MANIFEST.md](../third-party/MANIFEST.md). None is required. The `superpowers` skill, which is in `ci-extras`, is a routing table that names their skills, and the agent uses one when its plugin is installed, for example after `/plugin install superpowers@continuous-improvement`. PM skills install from their own marketplace: [docs/THIRD_PARTY.md](THIRD_PARTY.md).

## Troubleshooting install

| Symptom | Cause | Fix |
|---|---|---|
| A slash command is not recognized right after install | Commands load at session start | Restart Claude Code |
| A slash command is still not found, or another plugin's command runs | Plugin commands are namespaced | Type the full name, such as `/continuous-improvement:recall` |
| `/verify-install` prints `✗` with `hooks/gateguard.mjs not wired` | No hook ran: `node` is not on the `PATH` Claude Code starts with, or this is the npm install, which has no guards | Put Node 18 or newer on `PATH` and restart Claude Code. On npm, use the plugin |
| Nothing is denied and the log stays empty | `node` is not on `PATH`, so no hook runs | Install Node 18 or newer, then restart |
