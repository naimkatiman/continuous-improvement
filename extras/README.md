# extras

Optional. Not installed by default.

This folder holds the sources of `ci-extras`, the second plugin in this repository's marketplace. A fresh install of `continuous-improvement` gets nothing from here. Whoever wants these skills asks for them:

| Where | Command | What it adds |
|---|---|---|
| Claude Code, as a plugin | `/plugin install ci-extras@continuous-improvement` | Every skill and command below. The plugin names `continuous-improvement` as a dependency, so Claude Code installs that one with it |
| Claude Code, through npm | `npx continuous-improvement install --extras` | The optional commands this installer used to write. It never wrote `/model-forward`, so today it adds nothing |
| Another agent | `npx continuous-improvement install --target <agent> --hooks --extras` | Every skill below, in the agent's own skill folder |

A later install without `--extras` keeps and refreshes what an earlier one wrote. To drop a copy, delete it: an install without the flag does not bring it back.

## What is here

| File | What it is |
|---|---|
| `skills/model-forward.md` | A stance for deciding how much scaffolding to keep: prefer what the host agent has built in, and propose retiring a stale guardrail instead of removing it |
| `commands/model-forward.md` | `/model-forward`, which loads that skill |

## Working on it

Edit the files here. `npm run build` writes `plugins/ci-extras/` from them, and that tree is never edited by hand. The same checks that read the repository root read this folder: tier and law tags, runtime claims, the skill mirror and the file mirror.

A skill or command belongs to one plugin. The same name under `skills/` or `commands/` at the repository root and under this folder stops a `--target <agent> --hooks` install, and `test/extras-bundle.test.mjs` fails.
