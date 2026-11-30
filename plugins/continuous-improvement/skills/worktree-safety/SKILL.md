---
name: worktree-safety
tier: "2"
description: "Has the agent check five things before it writes source or runs git in a worktree: the root resolves, .git is present, the worktree is registered, the branch is the expected one, and this session owns the worktree. Any miss means stop and report. Use when several worktrees or sessions share one clone, in an unattended loop, and after a pause. Not for a single session in a plain checkout. Guidance for Law 4 (Verify Before Reporting): a check the agent runs itself, with no hook behind it."
origin: continuous-improvement
user-invocable: false
---

# Worktree Safety Skill

A check the agent runs itself. Before any tool call that writes source files or runs git, validate that the current working directory is a registered worktree with a healthy `.git`, owned by this session, on the expected branch. No hook runs this check or refuses the call: if a line fails, the agent is the one that stops.

## When to Use

- Before every Edit / Write / Bash that touches source code in a multi-worktree session.
- Before any `git` command in an auto-loop.
- After any pause/resume — CWD may have drifted, the worktree may have been pruned, the lease may have expired.
- When the verification ladder reports a class-`worktree` failure (see `recovery-classification`).

## Why This Skill Exists

GSD-2's [CONTEXT.md](https://github.com/gsd-build/gsd-2/blob/main/CONTEXT.md) names "Worktree Safety" as one of four runtime invariant modules. Common failure modes it catches:

- **Units dispatch into ghost / invalid worktree roots** — `.git` missing, fallback path-only creation, the worktree was pruned but the loop kept its handle.
- **Health checks unit-specific instead of lifecycle-wide** — earlier units (sketch, plan) write into invalid roots before any check runs.
- **Brittle exit / merge signals** — relying on artifact presence instead of authoritative branch and commit state.
- **Parallel actors mutating the working tree of a worktree they don't own** — a hazard whenever more than one agent session, or an agent and a person, work in the same clone at the same time. Two writers in one working tree interleave edits and commits, and neither sees the other's changes until history is already mixed.

## The Five-Check Envelope

Before any source-writing call, verify all five. On any miss, stop: do not make the call.

1. **Root validity** — `git rev-parse --show-toplevel` resolves; the resolved path matches CWD after symlink-safe canonicalization. Run `bash "${CLAUDE_PLUGIN_ROOT}/scripts/git-state-snapshot.sh"` (source: `scripts/git-state-snapshot.sh`); its `root` field carries the root, and its non-zero exit on `{"error":"not-a-git-repo"}` is itself the stop signal — no second probe needed. If the script is not available, run `git rev-parse --show-toplevel` and `git symbolic-ref --short HEAD` directly.
2. **`.git` presence** — `.git` exists (file pointer for worktrees, directory for primary checkout). A missing or unreadable `.git` is an immediate stop.
3. **Worktree registration** — `git worktree list --porcelain` includes the resolved root with no `prunable` line. Prunable worktrees can be deleted by another process at any moment.
4. **Branch alignment** — current branch is the one this unit of work was started on (the branch named when the worktree was created, or the one the plan names); `HEAD` is not detached unless the unit explicitly asked for detached state. The snapshot script's `branch` field carries either the branch name or the literal `"detached"`, so detached-state is observable without a second probe.
5. **Lease ownership** — the lease is whatever record says which session owns this worktree. Git's own form is the worktree lock reason: a worktree created with `git worktree add --lock --reason "owner=<session-id>; ..."` shows a `locked owner=<session-id>; ...` line under its entry in `git worktree list --porcelain`. That line must name this session. If the project keeps its own ledger, read that instead. A lease that names another session is a stop. A missing lease is a stop when the workflow that created the worktree wrote one (as `ship` does); in a worktree nobody leased, write `no lease recorded` on the line and carry on only if the snapshot's `head` and `dirty` fields are what this session last left. The lock reason is a note that cooperating sessions read. It does not stop a process from writing.

Output a single fenced block before any source-writing dispatch:

```
worktree-safety (resolved):
  root:          /work/app-wt/fix-login  (matches CWD, canonicalized)
  .git:          file pointer → /work/app/.git/worktrees/fix-login  (present)
  registration:  listed in `git worktree list` (not prunable)
  branch:        fix/login-redirect  (matches the branch this unit started on)
  lease:         owned by session 4f2a (this session)  → CLEAR
```

The check is done when the block is printed with a value on all five lines. If any line is non-`CLEAR`, do not make the source-writing call. Hand the failing line to `recovery-classification` as class `worktree`; if that skill is not installed, stop and report the failing line to the operator. Do not repair the worktree and continue in the same step.

## Anti-Patterns

- **Per-tool checks, not lifecycle checks.** Validating only at execute-task lets sketch / plan / research units write into invalid roots first.
- **Trusting CWD.** A `process.chdir` (or operator `cd`) in another loop iteration can leave CWD pointing at a pruned worktree. Re-resolve every time; do not cache.
- **Fallback-to-primary on worktree miss.** Silently writing to the primary checkout when the worktree is broken is the worst recovery — it corrupts the wrong branch with no audit trail.
- **Skipping lease ownership.** Two sessions in the same worktree race on every commit. The lease is the only single-writer signal the sessions share; do not skip it because "it's only one session" — that assumption breaks the moment a parallel actor appears.
- **Allowing detached HEAD silently.** A detached HEAD is sometimes legitimate (bisect, snapshot read), but every check must name whether detached is expected for this unit.

## Pairs With

Each of these is optional. This skill's five checks and its stop rule work without them.

- [verification-loop](verification-loop.md) — run this check before its Phase 0; print the resolved-safety block before the resolved-ladder block.
- [state-reconciliation](state-reconciliation.md) — both run before a unit of work starts; safety runs first because reconciliation depends on a valid worktree root.
- [recovery-classification](recovery-classification.md) — any non-`CLEAR` line goes here as class `worktree`. Without it, stop and report the line.
- [gateguard](gateguard.md) — gateguard is backed by a hook (`hooks/gateguard.mjs`) that can refuse a tool call. This skill has no hook: it is the check the agent runs itself before it makes the call.
