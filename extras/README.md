# extras

Optional. Not installed by default.

This folder holds the sources of `ci-extras`, the second plugin in this repository's marketplace. A fresh install of `continuous-improvement` gets nothing from here. Whoever wants these skills asks for them:

| Where | Command | What it adds |
|---|---|---|
| Claude Code, as a plugin | `/plugin install ci-extras@continuous-improvement` | Every skill, command and script below, and the one hook. The plugin names `continuous-improvement` as a dependency, so Claude Code installs that one with it |
| Claude Code, through npm | `npx continuous-improvement install --extras` | The optional commands this installer used to write: `/proceed-with-the-recommendation` and `/superpowers`. It never wrote `/model-forward` or `/companion-preference`, it copies no skill beside the core skill and `ship`, and it does not wire the hook |
| Another agent | `npx continuous-improvement install --target <agent> --hooks --extras` | Every skill below, in the agent's own skill folder. The scripts are in the runtime copy on every `--hooks` install, with or without the flag. The hook is not wired for another agent: it acts on Claude Code's `Skill` tool |

A later install without `--extras` keeps and refreshes what an earlier one wrote. To drop a copy, delete it: an install without the flag does not bring it back.

## What is here

| File | What it is |
|---|---|
| `skills/proceed-with-the-recommendation.md` | The featured skill: walk the list of recommendations the agent gave in its previous turn, in order, routing each item to a skill or an inline fallback and verifying it before the next |
| `commands/proceed-with-the-recommendation.md` | `/proceed-with-the-recommendation`, which starts that walk |
| `skills/wild-risa-balance.md` | The shape of such a list: 2 bold options above at least 5 safe ones, or 3 to 5 plain items for a beginner. Only the model can invoke it |
| `scripts/route-recommendation.mjs`, `scripts/route-recommendation.routes.json` | The routing table of `proceed-with-the-recommendation` as data, and the script that matches an item to its row |
| `scripts/scan-past-mistakes.mjs` | What Phase 0 of `proceed-with-the-recommendation` runs: it lists recorded failures, corrections and feedback notes for the project |
| `scripts/README.md` | The inventory of those scripts, which `verify:scripts-citation-drift` reads |
| `skills/superpowers.md` | A routing table the agent reads to pick a skill for a task: rows name skills of `continuous-improvement`, of this plugin and of four optional companion plugins, with inline steps for when none is installed. It also describes the `companion_preference` setting |
| `commands/superpowers.md` | `/superpowers`, the short form of that table, with its `status`, `enable` and `workflow` subcommands |
| `commands/companion-preference.md` | `/companion-preference`, which summarizes the hook's telemetry. It runs `bin/companion-preference-status.mjs`, which no plugin bundle ships, so it needs a clone of this repository |
| The hook `hooks/companion-preference.mjs` | Not a file in this folder. The script is built from `src/hooks/companion-preference.mts` to `hooks/` at the repository root, like every hook. The build copies it into `plugins/ci-extras/hooks/` with the five `lib/` files it imports and writes a `hooks.json` that registers it on `Skill` calls. The default plugin neither ships nor registers it. It allows every call unless `companion_preference` is `strict-companions` |
| `skills/model-forward.md` | A stance for deciding how much scaffolding to keep: prefer what the host agent has built in, and propose retiring a stale guardrail instead of removing it |
| `commands/model-forward.md` | `/model-forward`, which loads that skill |

## Working on it

Edit the files here. `npm run build` writes `plugins/ci-extras/` from them, and that tree is never edited by hand. The same checks that read the repository root read this folder: tier and law tags, runtime claims, the scripts inventory, the skill mirror and the file mirror. `verify:routing-targets` reads the routing table in `skills/proceed-with-the-recommendation.md` here, and `verify:superpowers-companion-table` reads the table in `commands/superpowers.md` here.

A skill here runs a script as `${CLAUDE_PLUGIN_ROOT}/scripts/<name>`, and Claude Code points that at the plugin the skill came from. So a script one of these skills runs belongs in `scripts/` here, not in the repository's root `scripts/` folder.

A skill, command or script belongs to one plugin. The same name under `skills/`, `commands/` or `scripts/` at the repository root and under this folder stops a `--target <agent> --hooks` install, and `test/extras-bundle.test.mjs` fails.
