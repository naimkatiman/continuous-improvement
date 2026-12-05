---
name: verify-install
description: Check that Claude Code loaded the slash commands, that the guard responds and that this session records tool calls.
---

# /verify-install

Run each check in the project where you installed the plugin.

## Check 1 — slash commands loaded

If Claude Code invoked this command as `/verify-install`, record `commands: ✓`. Reading its Markdown establishes only that the file exists. In that case mark command registration unverified and continue with the other checks.

## Check 2 — gateguard runtime hook fires

To probe `hooks/gateguard.mjs`, run `git rev-parse @{u}` through the agent's shell tool with the ref unquoted. This is a read-only Git query.

- If the hook blocks the call and the reason starts `Unquoted git ref @{u}`, record `gateguard: ✓`.
- A Git result, a shell error or a different refusal leaves the hook unverified. Check that `node` is on the host's PATH, restart Claude Code and retry. For the manual check, see the [Quickstart](https://github.com/naimkatiman/continuous-improvement/blob/main/QUICKSTART.md#2-check-the-guard-and-try-a-first-task).

## Check 3 — observation capture recording

In this project, note the current time and run `git status --short` through the agent's shell. Inspect the end of this project's `observations.jsonl` under `CI_INSTINCTS_HOME` (default `~/.claude/instincts`). Record `observe: ✓` only if a new row matches this session, shell tool and probe time. An older row or a different session leaves recording unverified. Check the observer registration and retry if needed.

## Report

If all three checks pass, report `✓ wired — commands, gateguard, observe all confirmed.` Otherwise report one line beginning `✗ ` with each unverified check, the observed result and its next check.
