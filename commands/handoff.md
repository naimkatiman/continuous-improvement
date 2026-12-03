---
name: handoff
description: "Compact the current conversation into a handoff document for another agent to pick up. Ported from mattpocock/skills under MIT."
argument-hint: "What will the next session be used for?"
---

# /handoff

Hand the current session off to a fresh agent by writing a brief markdown summary they can pick up cold: in the current branch's plan folder when the note has to travel with the branch, and at a mktemp path otherwise.

## Trigger phrases

- `/handoff`
- `/handoff <what the next session will focus on>`
- `/handoff --repo` (write the note into the repository, so it is pushed with the branch)
- "write a handoff doc"
- "compact this into a handoff"

## What happens

1. Read the current conversation (and the user's argument, if given) to identify the goal, current state, decisions made, open questions, next concrete step, and skills to load.
2. Choose the path. When `.plans/<branch>/` exists for the current branch (the folder of [`/planning-with-files`](planning-with-files.md)), or the user asked for a note that travels (`/handoff --repo`), the path is `.plans/<branch>/handoff.md`: create the folder if it is missing, and replace an older note there. Otherwise generate a unique path with `mktemp -t handoff-XXXXXX.md` and read it (it will be empty).
3. Write the handoff doc to that path. Reference PRDs, plans, ADRs, issues, commits, and diffs by path or URL — do not duplicate their content.
4. A note in the repository reaches the next engineer only once it is committed and pushed. Include it in the next commit of the work, or commit it alone when the user asked for a note that travels. Where this project's rules or the user say the agent does not commit, say where the file is and leave the commit to the user.
5. Suggest the skills the next session should load.

A note in the repository is pushed with the branch. Write no secret, token, password, key or environment value into it, no customer or personal data, and no full command output.

## What goes in the doc

A one-screen brief, in this order:

1. **Goal** — one sentence on the outcome the user is steering toward.
2. **Current state** — what is actually true on disk / in the system right now.
3. **Decisions made this session** — only what is not already captured in commits or other artifacts.
4. **Open questions** — blocking choices the next agent needs the user to answer.
5. **Next concrete step** — the single action the next agent should take first.
6. **Skills to load** — names of the skills the next session should activate.

## Skill file

Full behavior is defined in [`skills/handoff.md`](../skills/handoff.md). The verbatim upstream cold-storage copy lives at [`third-party/mattpocock-skills/skills/in-progress/handoff/SKILL.md`](../third-party/mattpocock-skills/skills/in-progress/handoff/SKILL.md); SHA pin in [`third-party/MANIFEST.md`](../third-party/MANIFEST.md).

## Attribution

Ported from [mattpocock/skills `productivity/handoff`](https://github.com/mattpocock/skills/blob/main/skills/productivity/handoff/SKILL.md) (MIT, © 2026 Matt Pocock). Upstream moved the file out of `in-progress/` after the local snapshot was taken, so the snapshot path above keeps the old directory. The path inside the repository is an addition here: upstream always writes to a temp path.
