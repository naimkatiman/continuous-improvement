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

The [quickstart](QUICKSTART.md) covers removing the starter and adding optional hooks. For agent support, checks and limits, use the [technical reference](https://github.com/naimkatiman/continuous-improvement/blob/main/docs/reference.md). Agents can discover their tools and skills from the [agent guide](llms.txt).
