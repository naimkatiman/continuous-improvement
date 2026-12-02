# Ambition

This page is the detail behind the Ambition pillar of the [README](../README.md): what the `be-ambitious` skill tells the agent to do, what one eval measured, and how to hold a goal in `task_plan.md`.

`be-ambitious` is a bundled skill. One task goes in. The agent is told to:

1. **Climb.** Write the ladder from the task you typed to the goal behind it, then work at the highest rung its data, its access and a check can reach.
2. **Go deeper.** Use the instruments a professional in the field would use, starting from raw data.
3. **Bring other fields in.** Name the fields with something to say about the task. Give each one activity and one output. One of them attacks the result.
4. **Set the bar before the work.** A numeric target, a baseline, and a check that can fail and that the agent does not grade itself on.
5. **Report against it.** What you asked for, what was delivered, baseline to result against the target, and what broke.

The skill carries its own rules, and they are text too. What you asked for is the floor and is delivered in the form you asked for. A small task is answered directly, with none of this. Anything outward-facing or hard to reverse waits for your yes.

What is true of it:

- It is guidance the agent reads. No hook checks that the agent followed it.
- One eval measures what it changes. With the skill invoked, 14 of 20 opening messages set a numeric target and an outside check, against 1 of 20 without it. On two small tasks it added no brief in any of 4 replies. On the two writing tasks it set no number in any of 4. No task was carried out, so this says nothing about results. The tasks, the criteria (fixed before the run) and every reply are in [evals/be-ambitious](../evals/be-ambitious/README.md). Four other skills have an eval of the same kind, and two of those show no difference: [evals/README.md](../evals/README.md#behavioural-evals).
- `install --target <agent> --hooks` copies it as a skill to each of the 15 agents it installs for, and the Claude Code plugin bundles it. Ask for it by name. On Claude Code it is also the `/be-ambitious` command.
- Where an agent can run sub-agents, the fields in step 3 can run in parallel. Elsewhere they run one after another.
- The skill cannot widen what the agent may run. Where the hooks are installed, a destructive command still gets a deny from [`hooks/gateguard.mjs`](../hooks/gateguard.mjs), whatever the brief says.

**Hold the goal.** Put the goal in `task_plan.md` under `## Goal` (the `ci_plan_init` MCP tool writes the file; on Claude Code, `/planning-with-files`). The `ci_goal_check` MCP tool then scores recent tool calls against it and answers ON GOAL, DRIFT or NO DATA. It scores keyword overlap, not meaning.

<p><img src="../assets/readme/demo-goal-check.svg" width="640" alt="The ci_plan_init MCP tool writes the goal, Add retry with backoff to the payment webhook handler, into task_plan.md. The ci_goal_check MCP tool then answers DRIFT with 0 of 4 matched for four logged calls on other files, and ON GOAL with 4 of 4 matched for four logged calls on the webhook handler."></p>

The method restates Felix Rieseberg's essay [How to be more ambitious](https://felixrieseberg.com/how-to-be-more-ambitious-a-tutorial-for-humans-with-models/) (13 October 2026). The essay coaches people who prompt models. The skill has the agent apply it to its own work.
