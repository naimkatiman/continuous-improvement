---
name: companion-preference
description: Inspect companion-preference hook telemetry — counts by CI skill, action breakdown, and companion-installed%.
---

# /companion-preference

Read and aggregate the JSONL telemetry written by `hooks/companion-preference.mjs`, the hook this plugin (`ci-extras`) registers on `Skill` calls. Reports per-skill totals, action breakdown (`observation`, `advisory`, `block`, `block-not-installed`), and the share of events where the companion plugin was installed at the time.

The rows show which routing rows the `companion_preference` setting would touch, how often, and whether the companion was installed at the time. That is the evidence for choosing between `ci-first`, `companions-first` and `strict-companions`.

## Trigger phrases

- `/companion-preference`
- `/companion-preference status`
- "show companion preference stats"
- "what does the companion-preference hook see"

## What happens

1. Run `node bin/companion-preference-status.mjs` from the root of a clone of this repository, with the operator's chosen window. Neither plugin bundle ships this script. Default `--days 7`. Pass `--all` for the entire file or `--days N` for a different window.
2. Render the table the CLI emits to the user verbatim. Do not paraphrase the numbers — the JSONL is authoritative.
3. If the CLI prints "no telemetry recorded yet," check two things in order: (a) a `Skill` call has named one of the four mapped skills (`tdd-workflow`, `verification-loop`, `context-budget`, `ralph`) by its bare name or with a `ci:` prefix since the hook was installed. Neither `continuous-improvement` nor this plugin ships `context-budget` or `ralph`, so a row for one of those two came from a skill of that name from somewhere else. The hook writes a row under every setting, `ci-first` included, but a plugin-namespaced name such as `continuous-improvement:tdd-workflow` does not match, so a plugin install often records nothing; (b) the `ci-extras` plugin is installed and the hook's PreToolUse registration is intact in its `hooks/hooks.json` (`plugins/ci-extras/hooks/hooks.json` in the repository). The `continuous-improvement` plugin alone does not register this hook, and neither npm installer wires it.
4. Offer one decision-ready next step based on the totals — e.g., "ratio of `observation` rows with `companion_installed=true` suggests `companions-first` is safe to flip for X but not Y."

## Subcommands

### `/companion-preference status` (default)

Same as `/companion-preference`.

### `/companion-preference status --json`

Emit the machine-readable JSON report. Useful when you want to pipe the output into another tool or write your own aggregator.

```bash
node bin/companion-preference-status.mjs --json --all
```

## CLI flags

| Flag | Effect |
|---|---|
| `--days N` | Only count events from the last N days (default 7). |
| `--all` | Ignore the window; count every row in the file. |
| `--json` | Emit a machine-readable JSON report. |
| `--path <file>` | Override the default JSONL path. Used by the test suite; rarely needed in practice. |
| `-h`, `--help` | Print CLI help and exit. |

## Path resolution

By default the CLI reads `~/.claude/instincts/<project-hash>/companion-preference.jsonl`, where the hash is the same `sha256(projectRoot).slice(0, 12)` that the hook itself uses. The project root resolves via `CLAUDE_PROJECT_DIR` env var if set, else `git rev-parse --show-toplevel`, else the literal `"global"`. Hash and path scheme are reused verbatim from `hooks/companion-preference.mjs` to keep the read side aligned with the write side.

## Companion skills

- `hooks/companion-preference.mjs` — the writer that produces the JSONL this command reads.
- The `superpowers` skill of this plugin (`extras/skills/superpowers.md` in the repository) § "Companion-Preference Override" — the broader contract for the setting this command's dataset measures.
- `/dashboard` of `continuous-improvement` — the broader continuous-improvement status surface; this command is the dispatcher-bias-specific narrower view.
