---
name: planning-with-files
description: Create and maintain task_plan.md, findings.md, and progress.md for persistent file-based planning
---

# /planning-with-files

Use this workflow only when the user explicitly wants persistent, file-based planning. It is opt-in.

## Where the files live

1. Run `git rev-parse --show-toplevel 2>/dev/null`. If that fails, use the current working directory. That is the project root.
2. Run `git symbolic-ref --quiet --short HEAD` in that root. If it prints a branch name, the planning files of this task live in `.plans/<branch>/` under the project root, where `<branch>` is the branch name with every character outside `A-Z a-z 0-9 . _ -` replaced by `-` (`feat/new-store` gives `.plans/feat-new-store/`). Each branch has its own folder, so the files can be committed with the work and reach whoever checks the branch out.
3. The files live in the project root itself, as before, when there is no repository, on a detached HEAD, or when `CI_PLAN_TRAVEL=off` is set.
4. A plan that already sits in the project root keeps working: read it when the branch's folder holds no planning file. Never read the folder of another branch.

The planning files are:
- `task_plan.md`
- `findings.md`
- `progress.md`
- `handoff.md`, when `/handoff` wrote one for this branch

The `ci_plan_init`, `ci_plan_status` and `ci_goal_check` tools and the goal-drift hook resolve the same folder.

## What is never written to these files

No secret, token, password, key or environment value, no customer or personal data, and no full command output. `progress.md` records the command and one line of outcome. A file in the branch's folder is pushed with the branch, and everyone who can read the repository can read it.

## `init`

If the files do not exist, create them in the folder from [Where the files live](#where-the-files-live).

`task_plan.md` must include:
- `## Goal`
- `## Status`
- `## Phases`
- `## Key Questions`
- `## Decisions Made`
- `## Errors Encountered`

Default phases:
- `Research`
- `Plan`
- `Execute`
- `Verify`
- `Reflect`

Never overwrite existing planning files unless the user explicitly asks you to reset or replace them.

## `status`

Read all three files and summarize:
- Current status from `task_plan.md`
- Checked vs unchecked phases
- Whether `findings.md` has real notes yet
- Whether `progress.md` has real session or verification entries yet

If the files do not exist, say so and offer to initialize them.

When the current branch has a folder and the branch is about to merge, say that the folder is removed in the branch's last commit before it merges. Name every other folder under `.plans/` as left over: it belongs to another branch or came in with a merge, and nothing reads it.

## `checkpoint`

After a meaningful work chunk:
- Update `progress.md` with what happened, commands run, and verification notes
- Add new discoveries or sources to `findings.md`
- Update `task_plan.md` progress, decisions, and errors

Do not hide failures. Log them in `## Errors Encountered`.

When the files are in the branch's folder, commit them in the same commit as the work they describe, so the branch always carries its own state. If this project's rules say the agent does not commit, write the files, say where they are, and leave the commit to the user. With `CI_PLAN_TRAVEL=off` the files stay in the root and nothing here asks for a commit.

## `recover`

When resuming after context loss, in a new session, or on a branch picked up from someone else:
- Re-read `task_plan.md`, `findings.md`, and `progress.md` before making major decisions, and then `handoff.md` if the branch's folder holds one
- Restate the current goal, phase, open questions, and latest verification state
- Continue from the recorded plan instead of rebuilding context from memory

## Before the merge

The files are for the life of the branch. Remove `.plans/<branch>/` in the branch's last commit before it merges, and put the final state in the pull request's description. The `ship` skill says the same before its merge. Nothing enforces it: a folder that reaches the default branch is clutter, and it is not read.
