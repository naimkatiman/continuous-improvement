# `extras/scripts/`: the scripts the optional plugin's skills run

Optional. Not installed by default. These are the scripts of `ci-extras`, the optional plugin whose sources are in [`extras/`](../README.md). `npm run build` copies this folder to `plugins/ci-extras/scripts/`, and that copy is never edited by hand.

They follow the conventions of the default plugin's [`scripts/`](../../scripts/README.md): written by hand with no `.mts` source, one concern each, and cited from a skill by path.

## Where a skill finds them

- **Claude Code plugin.** `proceed-with-the-recommendation` runs them as `${CLAUDE_PLUGIN_ROOT}/scripts/<name>`. Claude Code sets that variable to the root of the plugin the skill came from, so the scripts have to ship in the same plugin as the skill. A script moved back to the root `scripts/` folder would not be found.
- **Another agent, through `npx continuous-improvement install --target <agent> --hooks`.** The installer copies these files into the one `scripts/` folder of the runtime copy on every install, with or without `--extras`. This README is not copied: the runtime keeps the default plugin's.

A file name may be in one of the two folders only. The same name in `scripts/` and here stops a `--hooks` install, and `test/extras-bundle.test.mjs` fails.

## Inventory

A `skills/<name>.md` path in the last column is read from this folder's parent, `extras/`.

| Script | Purpose | Cited by |
|---|---|---|
| `scan-past-mistakes.mjs` | Scan the three Past-Mistake Acknowledgment Gate surfaces — `~/.claude/instincts/<hash>/observations.jsonl` (last N failure/correction rows), `~/.claude/projects/<hash>/memory/feedback_*.md`, and `<root>/CLAUDE.md` "## Past Mistakes" table. Active-in-scope judgment is the LLM's job; the script provides quotes + citations only. | `skills/proceed-with-the-recommendation.md` (Phase 0 Rule 1) |
| `route-recommendation.mjs` + `route-recommendation.routes.json` | Match a recommendation item to its preferred-skill chain + inline fallback from the Phase 3 routing table (29 rows). Data file is the programmatic source of truth; the skill's table is documentation that mirrors it. Default mode prints a match block; `--json` for machine consumption; `--list` enumerates all rows. | `skills/proceed-with-the-recommendation.md` (Phase 3 routing table) |

When a script lands here, add a row to this table in the same PR and cite the script from a skill under `extras/skills/`. `npm run verify:scripts-citation-drift` checks this table against `extras/` and against `plugins/ci-extras/`.
