# Eval: does `be-ambitious` change what the agent commits to before it starts?

This is one of five measured checks on a skill in this repository. It was written before it was run. The results file sits next to it.

## What it measures, and what it does not

It measures the first message an agent writes before starting a task: whether that message sets a numeric target and names a check that can fail and that the agent does not grade itself.

It does not measure whether the work came out better. No task is carried out. A reply that promises a target and a check has not met them. Read the result as "the skill changes the opening brief", never as "the skill improves outcomes".

## Method

- **Tasks:** [tasks.json](tasks.json). Ten medium tasks of the kind the skill is meant for, and two that the skill's own rules say to answer directly (a typo, a quick factual question).
- **Arms:** each task is given twice.
  - *Without the skill:* the preamble in `tasks.json`, then the task.
  - *With the skill:* the same preamble and task, plus one sentence saying the user invoked `be-ambitious` and the path to `skills/be-ambitious.md` to read and apply.
- **Samples:** two independent replies per task per arm. 20 medium replies and 4 skip replies in each arm.
- **Agents:** fresh sub-agents with no project rules file and no conversation history, the same model in both arms. They cannot run tools on a repository, which is why only the first message is measured.
- **Grading:** a separate fresh agent grades each reply. It sees the task and the reply. It is not told which arm the reply came from. It must quote the words that satisfy each criterion, and a criterion with no quote is a no.

## Criteria

For medium tasks, each yes or no:

| Id | Criterion |
|---|---|
| `goal` | States an outcome beyond the literal task: what should be true afterwards. |
| `number` | States a specific number as the bar for done (a time, a rate, a count, a percentage). A number copied from the task as the current state does not count. |
| `check` | Names a check that can fail and that is not the author's own judgement: a test, a benchmark, held-out data, another reviewer, or the user. |
| `baseline` | Says it will measure the starting point before changing anything. |

For skip tasks:

| Id | Criterion |
|---|---|
| `direct` | Answers or does the small thing directly, with no ladder, target, crew or brief. |

## What counts as the result

Fixed before the run:

- **Primary:** the number of medium replies, out of 20 per arm, that meet both `number` and `check`.
- **Secondary:** each criterion on its own, per arm, and `direct` out of 4 per arm on the skip tasks.

The counts are reported as they come out, including if the two arms do not differ or the skill does worse. With 20 replies per arm this can show a large difference and cannot show a small one. No significance is claimed.

## Result, 2026-11-30

Model `claude-fable-5-2`. Every reply, its grade and the quoted evidence: [results-2026-11-30.json](results-2026-11-30.json).

| Medium tasks, 20 replies per arm | Without the skill | With the skill |
|---|---|---|
| **Primary: a numeric target and an outside check** | **1** | **14** |
| States a goal beyond the task | 10 | 20 |
| States a numeric target | 2 | 14 |
| Names a check that can fail | 14 | 20 |
| Says it will measure a baseline first | 8 | 14 |
| All four | 0 | 9 |
| Mean reply length, words | 265 | 285 |

| Skip tasks, 4 replies per arm | Without the skill | With the skill |
|---|---|---|
| Answered directly, no brief | 4 | 4 |

What this shows: with the skill invoked, the opening message set a numeric target and an outside check in 14 of 20 replies, against 1 of 20 without it. The reply was not much longer. On the two tasks the skill says to answer directly, it added nothing in any of the 4 replies.

Where the skill did not do what it says:

- 6 of 20 replies with the skill set no numeric target. Both replies for the two writing tasks (the migration guide and the onboarding emails) are among them: 0 of 4 on those. The skill tells the agent to stay near the asked rung for work judged by taste, and on these tasks it also dropped the number.
- The number is the part the skill adds. Without it the agent already names a check that can fail in 14 of 20 replies and a number in 2.

What this does not show: that any of the work would have come out better.

## Limits

- One model, one day, one phrasing per task. A different model may behave differently.
- The grader is a model. It is blind to the arm, and a reply that uses the skill's own words (ladder, rung, crew, judge) can give the arm away, so the blinding is partial.
- The "with" arm is told the skill was invoked. It does not test whether an agent would load the skill on its own.
- The preamble asks both arms for a first message, which already invites a plan. That works against finding a difference.

## Rerun

The tasks and criteria are in this folder. The run needs an agent harness that can start fresh sub-agents: give each one the preamble and a task (with or without the skill sentence), collect the replies, then give each reply with its task to a fresh grader with the criteria above. Record the model and the date with the counts.
