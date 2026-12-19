# Continuous Improvement

Give your coding agent a goal in your own words. It finds a practical first step, does the work and checks the result. You choose when it should ask for direction.

## Try one task

Paste this into your usual coding agent:

> Help a new contributor run this project. Follow the README as a newcomer would. Fix the first step that fails, then repeat it and show me the result.

You can also [write your own task](https://continuous-improvement.dev/#setup).

## Set it up for a project

With Node.js 18 or newer, run this in the project folder:

```sh
npx continuous-improvement start
```

Setup saves instructions for Claude Code, Codex, Gemini, Cursor or GitHub Copilot and suggests a first step. Open a new chat in that project and ask “Where should I start?” The agent will suggest one improvement and tell you how to check it. If you already have a task, give it directly.

## Choose when to steer

- **Choose at meaningful decisions (default).** The agent handles routine steps. When your choice would change the outcome, it offers three options when available, recommends one and explains why.
- **Steer at milestones.** Agree on the goal and how you’ll know it worked. The agent works independently and checks back when a milestone needs your decision.

You can change your choice later with `npx continuous-improvement start --steering milestones` or `--steering decisions`. During a task, ask “Which skill would help here?” for a suggestion or say “Skip skill tips” to pause them.

## Example use cases

Four everyday workflows that show how the goal, steering mode and check fit together:

- **Fix broken project onboarding** (*decisions steering*). Give the goal: “Help a new contributor run this project from the README. Fix the first step that fails, then repeat it and show me the result.” The agent walks the README step by step, fixes the smallest cause, offers three options if a fix changes contributor setup and proves the fix by re-running the command from a clean shell.
- **Fix a recurring bug without regressions** (*decisions steering*). Give the goal: “Fix the checkout timeout bug and add a test so it cannot come back.” The agent searches past session notes (`recall`) to avoid repeating a dead end, writes one failing test first (`tdd-workflow`), makes the smallest fix and runs the project's test and typecheck ladder (`verification-loop`).
- **Refactor a multi-step flow safely** (*milestone steering*). Give the goal: “Migrate our CSV export to streaming without changing the output format.” You agree on the goal, scope (`task_plan.md`) and fixture comparison up front. The agent handles routine steps on its own, pauses at milestones that change behavior and verifies an empty output diff plus a green test suite.
- **Stop repeating repo traps across sessions** (*relearn and learn*). After a correction (for example, staging files by explicit path on Windows instead of `git add -A`), save a short project lesson. Future sessions start with saved lessons loaded, and repeated verified runs can be distilled into reusable drafts (`skill-distillation`).

You can load any of these examples directly into the [interactive task builder](https://continuous-improvement.dev/#use-cases), or browse the [skill guide by task](docs/skill-use-cases.md).

The [quickstart](QUICKSTART.md) covers removing the starter and adding optional hooks. For agent support, checks and limits, use the [technical reference](https://github.com/naimkatiman/continuous-improvement/blob/main/docs/reference.md). Agents can discover their tools and skills from the [agent guide](llms.txt).
