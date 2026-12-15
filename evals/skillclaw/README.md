# Review a reconcile revision with SkillClaw

Run this optional experiment from a source checkout or the installed npm package directory. It uses SkillClaw's
evolution prompt and parser with a manual model turn. The adapter prints a
review diff. It has no publishing client, API key, daemon or skill sync.
Keep the same checkout and observation selection for both steps.

## Offline smoke test

Use Node 18+ and Python 3.10+. From the repository root in a POSIX shell,
point PYTHONPATH at a separate SkillClaw checkout. The adapter uses an internal
Python API tested at the following revision.

```sh
git clone https://github.com/AMAP-ML/SkillClaw.git ../SkillClaw
git -C ../SkillClaw checkout --detach 334ddf82856826b7a259470c6670fb0ef5ce2dc4
export PYTHONPATH="$PWD/../SkillClaw"
python3 evals/skillclaw/test_reconcile.py
```

## Run separately for each project

Use one selection and one response per project. For example, run once for
GoldTraders, once for RoboForex and once for GoldTraders World. Any repository
with continuous-improvement observations works. Mixed or missing project IDs
stop processing before the prompt is generated. A lesson intended for the
shared skill needs independent evidence across projects. Keep project-specific
instructions in the corresponding project's own guidance.

1. Locally select complete, chronological observation rows from one project's
   Claude Code or Codex reconcile sessions. Store the selection outside the
   checkout as JSONL. Include only sessions where reconcile was used. Tool
   observations alone cannot establish skill use. Reserve separate tasks for
   evaluation.
2. Run the first command below. Inspect the prompt before sharing with a model.
   It contains the current skill, the library's skill names and up to 30
   numbered sessions with allowlisted Git verbs and outcomes. A session needs
   a final trajectory of at least four rows with a Git step and passing
   verification. Two distinct qualifying sessions are required. Missing Git
   exit codes are marked unknown. Paths-only logs lack the command evidence.
3. Give the prompt to your coding agent. Ask for plain JSON with action
   `skip` or `improve_skill`, name `reconcile` and the complete Markdown body
   under `skill.content` for an edit. Save the reply outside the checkout.
   Run the second command. A skip prints nothing. A proposal preserves the
   original metadata. Inspect the full diff, including any removed safeguards.

```sh
python3 evals/skillclaw/reconcile.py ../selected.jsonl > ../prompt.json
python3 evals/skillclaw/reconcile.py ../selected.jsonl --response ../reply.json > ../candidate.diff
```

## Decide whether to adopt

Compare the original and candidate in disposable copies on identical held-out
tasks, with the same model and budget. Include an upstream that has advanced,
a dirty linked worktree, and a changed branch before staging. Check that the
agent detects drift, preserves unrelated edits and stops on unsafe operations.
Use a local test remote. Record first-pass completions, repeated owner
corrections and total cost divided by successful tasks for each version.
Reject a safety regression or zero successful tasks. Expand only if corrections
fall, first-pass success holds or improves, and cost per success holds or falls.

After owner review, send approved changes through the usual skill mirror,
reconcile parity checks and PR process. Discard the diff to reject it.
