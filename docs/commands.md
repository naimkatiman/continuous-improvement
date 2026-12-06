# Commands

This page lists every Claude Code slash command and every command-line tool in the npm package; the [skill guide](skill-use-cases.md) shows which skill fits each job.

## Slash commands

### All 27 commands, and what each one needs

They are Claude Code commands: they ship in the plugin, and the npm installer writes 10 of them for Claude Code. Other agents get the skills, not these commands. The agents with no command files (Codex, GitHub Copilot CLI, Devin, Kiro, Goose and Amp) get 11 of the 12 commands without a same-name skill as skills. The twelfth, `/setup`, is for Claude Code only. Each command's full name is `/continuous-improvement:<name>`. Type it when another plugin has a command with the same short name. "The 7 Laws" is the plugin's name for its research, plan, execute, verify, reflect, learn, iterate loop, written out in [SKILL.md](../SKILL.md).

```
Memory and lessons
/continuous-improvement           Reflect on the session, analyze the log, show lesson status
/seven-laws                       Alias for the reflect command above
/recall                           BM25 search over the tool-call log                              [MCP]
/dashboard                        Lesson and log counts as a text dashboard
/distill                          Turn repeated successful tool sequences into draft lessons      [MCP]
/harvest                          Classify friction in the log into typed lessons

Git, review and shipping
/reconcile                        Git ground truth before a mutation; verify a push landed
/audit                            Review a branch or PR before merge, or audit landed commits
/ship                             One fix to one PR with test evidence; watches CI to a result
/production-readiness-review      Parallel reviewers across five dimensions, one ranked list
/simplicity-review                Find over-built code: review mode reports, apply mode trims
/release-train                    Plan and run stacked single-concern PRs

Planning and alignment
/be-ambitious                     Work the goal behind a task: target and outside judge first
/planning-with-files              Create and maintain task_plan.md, findings.md, progress.md
/goal-check                       Score recent activity against the task_plan.md goal             [MCP]
/intent-driven-development        Turn an ambiguous change into acceptance criteria
/grill-me                         Interview you about a plan, one question at a time
/grill-with-docs                  The same interview, updating CONTEXT.md and ADRs
/roast                            Five-persona adversarial council: GO / RESHAPE / KILL
/proceed-with-the-recommendation  Walk a prior recommendation list in order, verifying each item
/handoff                          Compact the conversation into a handoff document

Orchestration
/superpowers                      Routing table: which skill fits a task, here or in a companion

Reference and setup
/setup                            Set the plugin up for this project with one question          [MCP]
/verify-install                   Three-check post-install probe: commands, guard hook, log
/discipline                       Reference card of the 7 Laws
/model-forward                    Restate the model-forward stance
/companion-preference             Summarize companion-preference hook telemetry
```

All 27 ship in the plugin bundle. `[MCP]` means the command calls an MCP tool; the plugin install registers the server, so it works after the two-command install. The plugin includes the runners for `/harvest` and `/companion-preference`. In a terminal use `npx -p continuous-improvement ci harvest` or `npx -p continuous-improvement ci companion-preference` in the project you want to inspect.

The npm installer writes 10 of them: continuous-improvement, dashboard, discipline, harvest, planning-with-files, proceed-with-the-recommendation, release-train, seven-laws, superpowers and verify-install. Earlier versions also wrote `workspace-surface-audit.md`, `ralph.md`, `swarm.md` and `learn-eval.md`. The first two commands were retired with their skills, and `/swarm` and `/learn-eval` had no skill of the same name and were retired as commands. Both `install` and `install --uninstall` now delete the four files from `~/.claude/commands/` when they find them. A file with one of these 14 names is replaced or deleted only when its contents match a version this package shipped. Any other file with that name is the user's: the installer keeps it and prints `Kept your own <path>`.

## Command-line tools in the npm package

Run them after `npm i -g continuous-improvement`, or as `npx -p continuous-improvement <command>`.

To see nonblocking guard warnings, set `CI_HOOK_WARNINGS=visible` in the environment that launches the agent. Claude Code displays the warning. From the same project, `npx -p continuous-improvement ci warnings` lists the last recorded time for each check. The summary contains no command text or file paths and retains at most four timestamps per project.

For a native hook installation, `--hooks --lean` leaves out optional prompt and turn-end checks. The guard, observer, supported session hooks and goal-drift check keep their usual registrations. Install again without `--lean` before enabling the omitted checks. The Claude Code marketplace plugin, Amp and OpenCode use fixed registrations.

Set `CI_HOOK_FAILURE=block` to make the guard deny unreadable tool requests and send a deny decision for caught pre-tool hook failures. A hook that never starts or exceeds its host timeout cannot send a decision. The installer's `--fail-closed` option enables the host's own error handling on agents that support it.

| Command | What it does |
|---|---|
| `npx continuous-improvement install` | The npm installer. Flags: `--mode expert`, `--pack <name>`, `--target <agents>`, `--hooks`, `--scope user`, `--dry-run`, `--uninstall` |
| `ci-reconcile` | Git ground truth with exit codes. Flags: `--json`, `--snapshot`, `--verify-push <branch>`, `--explain`, `--cwd <dir>` |
| `ci-lint-transcript` | The transcript linter. Flags: `--stdin`, `--json`, `--strict` |
| `ci-plan-pack <plan.md>` | Writes `<plan>.review.md`, a review packet |
| `ci-audit-actions` | Static scan of `.github/workflows` for permission, pinning, timeout, concurrency and injection findings |
| `ci-portfolio-health` | Scores the repositories in a `portfolio/repos.json` registry from local signals |
| `ci` | `ci doctor --agent <agent>` shows what an installed agent loaded. `ci lessons --format <agent> --write` writes the lessons as a rules file. `ci generate <repository-path>` analyzes a repository and writes a command-line wrapper for it, using the bundled CLI-Anything library ([`lib/cli-anything.mjs`](../lib/cli-anything.mjs)). Known issue: the wrapper that `ci generate` writes prints nothing on Windows (its entry-point check never matches a Windows path). It is open and logged in [docs/deferred.md](deferred.md) |
