# Using continuous-improvement well

A practical guide to the plugin on Claude Code: what to invoke at each point of a working day, and what you can check afterwards. Every name on this page is something the plugin ships, unless the row says otherwise.

## What this plugin actually is

Ambition starts with the goal behind the task. The `be-ambitious` skill helps set a target and a way to check it. Drive keeps the work moving: the agent handles routine steps and follows your project’s steering preference. By default you choose when a decision changes the outcome. Under milestone steering you agree on the goal and success check, then choose when a milestone needs your judgment. These features support the work:

- **Guard hooks.** `hooks/gateguard.mjs` denies an edit of an existing file the session has not read, and shell commands that match its destructive-command rules. Other hooks ship switched off or log-only until you set a variable: the "What it refuses" table in [discipline.md](discipline.md#what-it-refuses) lists each one with its switch.
- **A log and lessons.** `bin/observe.mjs` appends one redacted row per tool call to a local log, and `/recall` searches it. `/continuous-improvement` records a correction as a lesson when you run it, and `hooks/session.mjs` prints the lessons at 0.5 confidence and above (at most 10) into the next session's context. Nothing applies a lesson for you: it works because the model reads it.
- **Skills and commands.** 22 skills and 26 slash commands. They are text the agent reads. No hook checks that the agent followed one.

Only the first two run as code. When this page says a hook "denies", a script does it. When it says a skill "tells the agent to", the agent may or may not comply, and you check the result.

## Is it for you?

These two lists apply on every agent in the [agent table](reference.md#works-with-these-agents), not only on Claude Code.

Use it if you:

- give an agent goals bigger than one ticket and want a target and a check set before it starts
- run a coding agent unattended or with approvals off, in a repository where a wrong `git reset --hard` or `rm -rf` costs real work, through Bash or PowerShell alike
- use more than one agent and want the same refusals in each, from one hook file
- want a searchable record of which tools ran in a repository, kept on your own disk
- want CI to flag an agent run that edited without looking or finished without running a test

Skip it if you:

- want no added process starts. Every hook is a Node process; on Claude Code a shell command starts four
- already maintain your own permission deny rules or `PreToolUse` hooks. This is the same mechanism with someone else's rules
- expect a skill to be enforcement. Skills are text the agent reads, and the lessons are notes. Only hooks refuse
- need a sandbox. The deny matches command text against a fixed rule list

## How to read the tables

The last column of each table says where the thing comes from:

- **Ships**: in this plugin after the two `/plugin` commands in [Install](reference.md#install).
- **npm**: a command-line tool in the npm package. Run it as `npx -p continuous-improvement <command>`.
- **Companion**: an optional plugin from the same marketplace, a pinned snapshot of another project. Install it with the command shown. Nothing here requires it.

## The daily loop (the minimal high-value path)

Use the steps that fit the task. Each includes a way to check the result.

1. **State the goal.** Run `/planning-with-files` and put the goal in one sentence under `## Goal` in `task_plan.md`. Check: `/goal-check` names `task_plan.md` as its goal source and answers ON GOAL or DRIFT. It scores keyword overlap between the goal and recent tool calls, not meaning.
2. **Plan before code.** For a change with unclear scope, run `/intent-driven-development` to get numbered acceptance criteria. Check: each criterion names how it will be verified. No hook requires a plan before the first edit, so this step is yours to hold.
3. **Edit through the guard.** `hooks/gateguard.mjs` denies an edit of an existing file the session has not read. When the agent gets that deny, the fix is to read the file and retry. A denied destructive command has no clearance route: if you mean it, run it yourself. Check: `/verify-install` ends with a line that starts `✓ wired`.
4. **Verify before you claim done.** Ask for the `verification-loop` skill. It tells the agent to find the project's own build, typecheck, lint and test commands, run them and print a PASS/FAIL report. Check: the report shows the commands that ran and their results. On supported hosts, `hooks/typecheck-stop.mjs` can run a quick project command set in `CI_PROJECT_CHECK`. For the built-in TypeScript check, set `CI_TYPECHECK_GATE=block`.
5. **Reflect.** Run `/continuous-improvement` (alias `/seven-laws`). It writes a reflection and, when there is a rule worth keeping, saves it as a lesson at 0.6 confidence. Check: the new lesson appears in `/dashboard`.
6. **Start the next session with what you kept.** `hooks/session.mjs` loads saved lessons and `/recall <words>` searches the tool-call log. Eligible new project chats also receive guidance on using skills, even if you have never saved a lesson.

*Before step 1, if the idea itself is unproven: `/roast` has the agent attack it as five personas and return one GO / RESHAPE / KILL verdict, so you do not plan the wrong thing.*

## Plan the work

| Habit | Invoke | From |
|---|---|---|
| Pressure-test the idea before you build it | `/roast`: five personas (Contrarian, Expansionist, Logician, Researcher, Buyer), one GO / RESHAPE / KILL verdict and the cheapest 48-hour test | Ships |
| Aim at the goal behind the task | `/be-ambitious`: a numeric target and an outside judge are set before the work | Ships |
| Keep the plan in files | `/planning-with-files` writes `task_plan.md`, `findings.md` and `progress.md` to `.plans/<branch>/`, one folder per branch, to be committed with the work (to the repository root with no branch or with `CI_PLAN_TRAVEL=off`) | Ships |
| Settle scope before building | `/intent-driven-development` for acceptance criteria; `/grill-me` for an interview, one question at a time; `/grill-with-docs` for the same interview that also updates `CONTEXT.md` and ADRs | Ships |
| Write a detailed implementation plan | `superpowers:brainstorming`, `superpowers:writing-plans` | Companion: `/plugin install superpowers@continuous-improvement` |
| Look before you change anything | `/recall` for what earlier sessions ran; `/reconcile` for git state (branch, status, stashes, worktrees) | Ships |
| Skim a plan, or send it to a colleague to comment on | `ci-plan-pack <plan.md>` writes `<plan>.review.md`: a TLDR line, then each section with an `[R#]` anchor and a comment slot. `--stdout` prints it, `--gh-issue` prints a ready `gh issue create` command | npm |
| Hand a session to a fresh agent | `/handoff` writes a handoff document to a temp path, and `/handoff --repo` writes it to `.plans/<branch>/handoff.md`, where it is pushed with the branch | Ships |

## Run the agents

| Habit | Invoke | From |
|---|---|---|
| Fix one defect and open one pull request | `/ship` | Ships |
| Carry out the direction you chose, or verify each item on an approved checklist | `/proceed-with-the-recommendation` | Ships |
| Compare N candidates against one contract test | `superpowers:dispatching-parallel-agents`, with one sub-agent per candidate. The rules for the comparison are in the fan-out row of the routing table in `/proceed-with-the-recommendation`: one base ref and one shared contract test, freeze the candidate list and the contract test first, name the winner from the measured rubric, merge nothing | The rules ship. `superpowers:dispatching-parallel-agents` is a companion: `/plugin install superpowers@continuous-improvement` |
| Run independent tasks in parallel | `superpowers:dispatching-parallel-agents` | Companion: `/plugin install superpowers@continuous-improvement` |
| Loop over a PRD story by story | `/proceed-with-the-recommendation`: the story loop is written in the first row of its routing table. A dedicated loop skill is `oh-my-claudecode:ralph` | The story loop ships. `oh-my-claudecode:ralph` is a companion: `/plugin install oh-my-claudecode@continuous-improvement` |
| Ship a stack of single-concern pull requests | `/release-train`, from a written and approved plan | Ships |
| Run with fewer permission prompts | A hook deny holds in every Claude Code permission mode, bypass included, so the destructive-command deny still applies. Add `CI_GATEGUARD_TARGET_LOCK=block` to have `hooks/gateguard.mjs` deny a file-tool write outside the session's repository. It checks supported writes and literal shell redirections, resolving relative targets from the reported working directory. Programs can open files directly | Ships |
| Check that the agent is still on the goal | `/goal-check`. `hooks/goal-drift-stop.mjs` only logs until you set `CI_GOAL_DRIFT_GATE=block`, and a long off-goal final reply can be sent back on supported hosts | Ships |

## Compound the system

| Habit | Invoke | From |
|---|---|---|
| Turn a repeated tool sequence into a draft lesson | `/distill` (the `skill-distillation` skill): candidates come from the log, and a draft is not loaded into any session until you promote it | Ships |
| Classify friction in the log into typed lessons | `/harvest` in the plugin or `npx -p continuous-improvement ci harvest` in the project | Ships and npm |
| Write or edit a skill | `superpowers:writing-skills` | Companion: `/plugin install superpowers@continuous-improvement` |
| Review before merge | `/audit` for recent commits, with each finding confirmed before any fix. `/simplicity-review` for over-engineering in the diff and `/production-readiness-review` for a ranked list across five dimensions: these two report and change nothing | Ships |
| Score a finished agent run | `ci-lint-transcript <file.jsonl>`, or the GitHub Action in [discipline.md](discipline.md#unattended-runs-and-ci). It runs after the session and refuses nothing in it | npm |
| Generate a command-line wrapper for a repository | `ci generate <repository-path>`. Known issue: the wrapper it writes prints nothing on Windows ([deferred.md](deferred.md)) | npm |

## What this plugin does not ship

So you do not go looking for them here:

- **A scheduler or remote control.** Nothing in the plugin runs an agent on a timer or accepts work by email. Use your agent's own features for that.
- **Hand-off to another vendor's coding agent.** `--target <agent> --hooks` installs the guard for other agents ([AGENT-SUPPORT.md](AGENT-SUPPORT.md)), but no command delegates a task from one agent to another.
- **Media, voice or hardware.** No video generation, no voice input, no terminal or machine setup.
- **A cross-project memory store.** The log is per repository, and so are the lessons unless you mark one global. Both live under `~/.claude/instincts/`. Claude Code's own auto memory is separate, and [claude-code.md](claude-code.md#what-it-costs-on-claude-code) explains how the two overlap.
- **A check that a skill was followed.** Only the hooks refuse anything. The full list of limits is the [limits section of the reference](reference.md#limits).

## See also

- [skills.md](skills.md): the full 22-skill catalog, with the Law tag and the code behind each skill
- [skill-use-cases.md](skill-use-cases.md): when to reach for each skill, and how to tell similar-sounding skills apart
- [Workflow reference](reference.md): install, the loop and the limits
- [discipline.md](discipline.md): every hook with its default and switch
