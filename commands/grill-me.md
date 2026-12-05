---
name: grill-me
description: "Clarify unresolved choices that affect a plan or design. Ported from mattpocock/skills under MIT."
---

# /grill-me

Use a focused interview when an open choice changes the design or the user asks for one.

## Trigger phrases

- `/grill-me`
- "grill me"
- "stress-test this plan"
- "interview me about this"
- "what am I missing?"

## What happens

1. Identify the current plan or design from the conversation — the high-level goal, the assumptions in play, the decisions already made.
2. Handle routine work independently and honor decisions the user already made or delegated. When an open choice would change the outcome, offer three concise, viable options when available. If fewer are viable, use only those. Recommend one and explain why. Pause only the work that depends on that choice. Ask directly for an essential missing fact or required permission.
3. Before asking, check whether the codebase already answers the question (`grep`, `ls`, file reads). If it does, use that and skip the question.
4. Resolve dependencies in order — do not ask about deployment before the data model is pinned.
5. Stop when the plan is shippable cold to a fresh agent. Do not interview past the point of usefulness.

## Skill file

Full behavior is defined in [`skills/grill-me.md`](../skills/grill-me.md). The upstream file it was ported from is kept unchanged at [`third-party/mattpocock-skills/skills/productivity/grill-me/SKILL.md`](../third-party/mattpocock-skills/skills/productivity/grill-me/SKILL.md): the copy at commit `9fecab9`, snapshot date 2026-05-11, with the full SHA in [`third-party/MANIFEST.md`](../third-party/MANIFEST.md). The snapshot cannot show later upstream changes, so [upstream `main`](https://github.com/mattpocock/skills/blob/main/skills/productivity/grill-me/SKILL.md) may differ from this command, including in how many questions it asks per turn.

## Attribution

Ported from [mattpocock/skills `productivity/grill-me`](https://github.com/mattpocock/skills/blob/9fecab929abb904c68ce3366a1781df31ab22832/skills/productivity/grill-me/SKILL.md) (MIT, © 2026 Matt Pocock) as it stood at commit `9fecab9`.
