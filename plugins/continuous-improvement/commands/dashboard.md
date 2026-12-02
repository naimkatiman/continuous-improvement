---
name: dashboard
description: Visual dashboard showing instinct health, observation stats, and learning progress
summary: >-
  Lesson and log counts as a text dashboard
group: memory
law: "5"
---

# Instinct Dashboard

Generate a visual dashboard for this project's continuous-improvement status.

## Instructions

1. **Find project hash:** the first 12 hex characters of the SHA-256 of the project root (`CLAUDE_PROJECT_DIR`, the directory the session was started in; when that is not set, the output of `git rev-parse --show-toplevel`), written with forward slashes, a lower-case drive letter and no trailing slash or newline. `D:\Work\app` is hashed as `d:/Work/app`, which gives `00c6de01c97c`.
2. **Read observations:** Count lines in `~/.claude/instincts/<hash>/observations.jsonl`
3. **Read instincts:** Load all `*.yaml` files from project dir + `global/`
4. **Read instinct packs:** Check if any packs from `instinct-packs/` have been loaded

## Display Format

```
╔══════════════════════════════════════════════════════════════╗
║              continuous-improvement Dashboard                ║
╠══════════════════════════════════════════════════════════════╣
║                                                              ║
║  Project: <name>              Level: <CAPTURE|ANALYZE|...>   ║
║  Sessions: ~<obs/10>          Mode: <beginner|expert>        ║
║                                                              ║
║  ┌─ Observations ────────────────────────────────────────┐   ║
║  │  Total: <n>    Unprocessed: <n>    Last: <date>       │   ║
║  └───────────────────────────────────────────────────────┘   ║
║                                                              ║
║  ┌─ Instincts ───────────────────────────────────────────┐   ║
║  │  Total: <n>                                           │   ║
║  │  ████████░░ Auto-apply (0.7+): <n>                    │   ║
║  │  █████░░░░░ Suggest (0.5-0.69): <n>                   │   ║
║  │  ██░░░░░░░░ Silent (< 0.5): <n>                       │   ║
║  │  Global: <n>    Project: <n>                          │   ║
║  └───────────────────────────────────────────────────────┘   ║
║                                                              ║
║  ┌─ Top Instincts ───────────────────────────────────────┐   ║
║  │  <list top 5 instincts by confidence with bars>       │   ║
║  └───────────────────────────────────────────────────────┘   ║
║                                                              ║
║  ┌─ Health ──────────────────────────────────────────────┐   ║
║  │  Stale (last_seen 30+ days ago): <n>                  │   ║
║  │  Recently reinforced: <n>                             │   ║
║  └───────────────────────────────────────────────────────┘   ║
║                                                              ║
╚══════════════════════════════════════════════════════════════╝
```

## After Display

- If stale instincts > 0: suggest reviewing them. No code decays an instinct, so a stale one keeps its confidence until someone edits the file or calls `ci_reinforce`
- If unprocessed observations > 20: suggest running analysis
- If no instincts exist: say that is expected. An instinct appears only when one is saved, for example by `/continuous-improvement` after a reflection with a rule to add. The level is a label `ci_status` prints, not something that advances by itself
- Show available instinct packs that haven't been loaded yet
