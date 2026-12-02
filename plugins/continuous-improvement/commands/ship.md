---
name: ship
description: "Compatibility entry point for the native ship skill. Passes one ship request through unchanged: a defect to fix, or a fix already on the current branch."
argument-hint: "[one defect to fix, or the fix already on this branch]"
summary: >-
  One fix to one PR with test evidence; watches CI to a result
group: git
---

# /ship

Invoke the native `ship` skill with this complete request:

$ARGUMENTS

The request is either one defect that still needs a fix, or one fix that is already written on the current branch. The skill's first step decides which, so do not decide it here, and do not discard or rewrite code that is already in the checkout.

The native skill is the one continuous-improvement installs: `skills/ship/SKILL.md` in the plugin, or `~/.claude/skills/ship/SKILL.md` from the npm installer. If the current project defines its own `.claude/skills/ship`, that is a different workflow with its own merge and deploy rules, and a bare `ship` resolves to it. In that case stop and ask the operator which workflow they meant before doing anything.

Follow that skill exactly. Do not reconstruct or duplicate its Git, worktree, test, evidence, CI, merge, cleanup, or deploy rules here. This command is not permission to merge: the skill merges only when the user asked for a merge in the same request or the repository's rules allow it. If the native skill is unavailable, stop and tell the operator to update or reinstall `continuous-improvement`.
