---
name: continuous-improvement
description: "Reflect on the current session, analyze observations for patterns, and show instinct status. Runs on-demand to save tokens."
summary: >-
  Reflect on the session, analyze the log, show lesson status
group: memory
law: "5 + 7"
---

# /continuous-improvement

Run this when you want to reflect and learn — not every session. Three steps in order.

## Step 1: Reflect

Write a reflection for this session from what happened. Where an observation log exists (Step 2 says where it is), read this session's rows first, so the reflection names the calls that began and ended each wrong turn.

```
## Reflection — [Date]
- What worked:
- What failed:
- What I'd do differently:
- Rule to add: When <situation>, <action>. Evidence: <what happened, with a log time or file path>.
- Saved as: <instinct id, as ci_instincts or the file shows it> | not saved: <reason> | nothing to save
- Iteration — Next best recommendations (ranked, top 3):
  1. <primary — strongest next move>
  2. <alternative — different angle>
  3. <alternative — smaller/larger scope>
```

`Rule to add` is one sentence in three parts: the situation it applies to, the one action to take or check first, and the evidence from this session. Rewrite a rule that would fit any session, such as "be more careful". If no rule would have caught the problem, write `None`, and `nothing to save` on the next line.

If there's a "Rule to add", record it as an instinct with 0.6 starting confidence, then fill in `Saved as`. A block with that line empty is not finished. One costly wrong turn is enough: the 3+ observations rule in Step 2 is for patterns mined from the log, not for a rule from a reflection.

1. **Check for a duplicate.** Call `ci_instincts`, or list the `*.yaml` files in the project's instinct directory and in `global/`. If an instinct already states the rule, keep it and use its id in `Saved as`.
2. **Save.** When the `ci_create_instinct` MCP tool is available (the plugin install starts the server in expert mode), call it with `id`, `trigger` (the situation) and `body` (the action, then the evidence): it writes the file to the project's instinct directory. Keep trigger and body under 180 characters together, because the session-start block prints one line of at most 200 characters per instinct. Otherwise write `<id>.yaml` in that directory by hand; Step 2 says how the directory is named, and the Instinct Format section of the core skill shows the file layout.
3. **Confirm.** Call `ci_instincts` and find the id, or read the file back. Only then write the id in `Saved as`. If you could neither call the tool nor write the file, write `not saved: <reason>` and put the YAML in your reply so the user can save it.

The "Iteration — Next best recommendations" field is the Law 6 handoff. List the **top 3 ranked** core-development moves — what to build, fix, refactor, or investigate next so the feature/system advances. Item #1 is the strongest; #2 and #3 are alternatives the user can pivot to. NOT git steps (commit, push, PR), NOT verification re-runs, NOT deploy actions — those belong in the end-of-run summary.

Format per item: `<verb> <object at path:line> (<why, one clause grounded in current context>)`.

Rules: always exactly 3 distinct directions, not padding. If fewer real moves exist, fill remaining slots with `None — goal met from this angle.` If the goal is fully met across all angles, write `1. None — goal met, stop.` and omit #2 and #3.

## Step 2: Analyze Observations

The current project's files are in `~/.claude/instincts/<hash>/`. `<hash>` is the first 12 hex characters of the SHA-256 of the project root (`CLAUDE_PROJECT_DIR`, the directory the session was started in; when that is not set, the output of `git rev-parse --show-toplevel`), written with forward slashes, a lower-case drive letter and no trailing slash or newline. `D:\Work\app` is hashed as `d:/Work/app`, which gives `00c6de01c97c`.

Look at `~/.claude/instincts/<hash>/observations.jsonl`. If 20+ lines exist:

1. Read the last 500 lines
2. Read existing instinct `*.yaml` files (project + global)
3. Detect patterns:
   - User corrections → "don't do X" instincts
   - Error→fix sequences → "when X fails, try Y"
   - Repeated workflows (3+ times) → "for X, do A→B→C"
   - Tool preferences → "use tool Y for task X"
4. Save an instinct only for a pattern seen 3+ times in the log, with the save and confirm steps of Step 1. This threshold is for patterns mined from the log. It does not apply to the rule from Step 1's reflection.
5. Leave existing instincts as they are. An instinct's confidence changes only when `ci_reinforce` is called: analysis does not raise or lower it.

If fewer than 20 observations, skip analysis and note the count.

### Multi-Agent Analysis (500+ observations)

When observation backlog is large, parallelize:
- **Agent 1:** User corrections + error→fix patterns
- **Agent 2:** Repeated workflows + tool preferences
- **Agent 3:** Cross-reference existing instincts for updates

Merge results and deduplicate before writing YAML files.

## Step 3: Show Status

Display all instincts for the current project + global:

```
=== continuous-improvement ===

## Level: [CAPTURE | ANALYZE | SUGGEST | AUTO-APPLY]

## Session Reflection
- What worked: [from this session]
- What failed: [from this session]
- What I'd do differently: [from this session]
- Rule to add: [the rule, or None]
- Saved as: [instinct id | not saved: reason | nothing to save]
- Iteration — Next best recommendations (ranked, top 3):
  1. [primary core-development move]
  2. [alternative angle]
  3. [alternative scope]

## Learning
  NEW  [instinct-id]        [domain]  [confidence]  (from reflection | from analysis)

## Instincts — [project-name] ([hash])
  ● [0.85] instinct-id       domain   auto-apply
  ◐ [0.60] instinct-id       domain   suggest
  ○ [0.35] instinct-id       domain   silent

## Instincts — global
  ● [0.90] instinct-id       domain   auto-apply

## Next
- Keep working. Where the hooks are installed, bin/observe.mjs logs each tool call
- The level is a label ci_status prints. An instinct's confidence changes only when ci_reinforce is called
```

If no instincts or observations exist yet, explain this is expected: the system is in CAPTURE level. Step 1 records an instinct whenever the reflection has a rule to add, and Step 2 mines observations into instincts once 20+ have accumulated.

## Subcommands

### `/continuous-improvement weekly`

Set up a weekly analysis schedule:
1. Create a cron/loop schedule that runs `/continuous-improvement` every 7 days. Step 2 of that run is the analysis
2. Confirm the schedule to the user
3. Show next scheduled run date

Nothing runs analysis at session start. Observations accumulate silently, and analysis only runs when you ask or on the weekly schedule.
