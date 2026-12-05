---
name: proceed-with-the-recommendation
description: "Execute only the selected recommendation, or walk the approved steps of an additive plan in order and verify the result."
---

# /proceed-with-the-recommendation

A selection by number or label authorizes one alternative. “The recommended one” selects the uniquely marked option. Clarify a bare “yes” if its referent is unclear. For an explicitly approved checklist of compatible actions, retain the approved order and exclusions. Routine work inside the approved scope continues.

## Trigger phrases

- `/proceed-with-the-recommendation`
- "proceed with your recommendation"
- "do all of it"
- "go ahead with the plan"
- "execute the recommendations"
- "yes do it" / "all of them"

## Fast-path: `--once` mode

For a single-item, `safe`-tagged confirmation, append `--once` to skip P-MAG, Plan, Reflect, and the longer completion report. Runs the approved item and its check. If the change caused a failure, repair it within scope and retry once. On success the reply can be one line: `Done: <item>. Verified: <check + output>.`

Trigger phrases:

- `/proceed-with-the-recommendation --once`
- `/proceed --once` (a phrase the skill reads in a message; the plugin ships no `/proceed` command)
- "proceed once with that" / "just do that one"
- Any standard trigger phrase plus the literal `--once` suffix

Hard preconditions (the skill refuses `--once` and falls back to the full flow if any fail):

- The user approved exactly one item, including a single selection from alternatives
- Item is tagged `safe` (not `caution`, not `needs-approval`)
- Item touches ≤3 files, ≤150 LOC, and none of `.github/`, `bin/`, `lib/`, `src/`, `third-party/`
- Item is not destructive (no deploy, force-push, DB drop, secret rotation)

Full behavior is defined in [`skills/proceed-with-the-recommendation.md`](../skills/proceed-with-the-recommendation.md) under § "Fast-Path: `--once` Mode".

## What happens

1. **Pre-flight (Law 1)** — identify the selected direction or approved checklist, then tag each authorized item `safe` / `caution` / `needs-approval`
2. **Plan (Law 2)** — inline restatement if ≤3 items, call `superpowers:writing-plans` if larger
3. **Execute (Law 3)** — route each item to the preferred skill; apply inline fallback if the skill is not installed
4. **Verify (Law 4)** — smallest check per item, non-transitive (no later item retroactively verifies an earlier one)
5. **Iterate (Law 6)** — one change → verify → next; never carry a failure forward
6. **Reflect (Laws 5 + 7)** — record a useful lesson when the work calls for it
7. **Close** — give the verified outcome. Follow the user's steering preference. If they need to decide at this point, offer three concise alternatives when available. Use fewer if only those are viable. Recommend one with a reason. Finish once the goal is met.

## Scope and permissions

Hold only the affected item when an action needs authorization or a required dependency is blocked. Continue independent approved work. Leave changes unrelated to the selected outcome outside the plan, and respect any explicit file or scope limits. When verification fails, try a safe in-scope repair and rerun the check once. Report any remaining failure.

## Pairs best with

| Preferred skill | Used for |
|---|---|
| `superpowers:writing-plans` | Plan breakdown when the list >3 items or >150 LOC |
| `superpowers:*` | Per-item specialist routing (TDD, debugging, review, verification, parallel) |
| `oh-my-claudecode:ralph` | Long-running PRD-style autonomous execution. Without it, the story loop written in the first row of the skill's routing table |
| `simplify`, `security-review`, `documentation-lookup`, `schedule`, `loop`, `update-config`, `commit-commands:*` | Host built-ins and other plugins, used when present. None of them ships in this plugin |

If none of those are installed, the skill still works — every routing row has an inline fallback and every item still gets a verification step.

## Skill file

Full behavior is defined in [`skills/proceed-with-the-recommendation.md`](../skills/proceed-with-the-recommendation.md).

## Install standalone

```bash
mkdir -p ~/.claude/skills/proceed-with-the-recommendation
curl -L https://raw.githubusercontent.com/naimkatiman/continuous-improvement/main/skills/proceed-with-the-recommendation.md \
  -o ~/.claude/skills/proceed-with-the-recommendation/SKILL.md
```

Restart the Claude Code session so the registry picks it up.
