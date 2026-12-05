# Memory and the MCP server

This page is the detail behind [step 6 of the loop](reference.md#the-loop): the tool-call log, the search over it, saved lessons, what leaves the machine, and every tool of the MCP server.

## Memory

This is step 6 of [the loop](reference.md#the-loop), Relearn and learn, in detail. Three separate things. None of them is a model that learns.

<p><img src="../assets/readme/memory-parts.svg" width="640" alt="Two separate parts. Left: bin/observe.mjs logs one redacted row per tool call, and ci_recall searches that log with BM25. Right: ci_create_instinct saves a lesson as a YAML note starting at 0.6, which ci_reinforce moves, and hooks/session.mjs prints lessons at 0.5 or higher when the next session starts. Nothing applies a lesson."></p>

**1. A log.** [`bin/observe.mjs`](../bin/observe.mjs) appends one row per tool call to `~/.claude/instincts/<project-hash>/observations.jsonl`: time, session id, tool, the first 500 characters of the input and the first 200 of the output. Known secret shapes are redacted before the row is written: private key blocks, AWS access key ids, an `Authorization` header with any scheme, a password in a URL, `curl -u` credentials, a `NAME=value`, `name: value` or JSON `"name":"value"` pair whose name ends in KEY, SECRET, TOKEN, PASSWORD, PASSWD or PWD, provider-prefixed tokens and JWT-shaped strings. A hex run of 32 or more characters keeps its first 8: `<hex-redacted:4f1c2a9e>`.

**2. Search over the log.** The `ci_recall` MCP tool runs BM25 over the current log file for the repository: 5 results by default, with an optional window such as `7d` or `24h`. On Claude Code, `/recall <words>` calls it; on another agent, ask the agent to call `ci_recall`. It is lexical. A query that shares no word with any row returns nothing. `CI_RECALL_BRIEFING=1` (or `CLAUDE_RECALL_BRIEFING=1`) also injects the top 3 hits once per session, on the first prompt of 12 or more characters.

Set `CI_OBSERVATION_DETAIL=paths` before starting the agent to keep only file paths for recognized file operations and event metadata in new rows. Command text and tool output are omitted. Earlier rows retain the detail recorded when they were written.

For older work, ask the agent to search the archives too. With `include_archives: true`, `ci_recall` also searches up to three of this project's newest rotated logs and reports how many it read. It takes the last 2 MiB and up to 10,000 complete rows per archive. The same keyword ranking and time filter apply across the selected logs.

**3. Lessons.** The code and the file paths call them instincts. A lesson is a small YAML file under `~/.claude/instincts/` holding a trigger, an action and a confidence number. One is written when you run the reflect command (`/continuous-improvement`, alias `/seven-laws`) and the model records something, or when an MCP tool such as `ci_create_instinct` creates one. The core skill also tells the agent to save one before its final report when you corrected it, it dropped an approach or the same check failed twice; that is text the agent reads, and no hook checks that it did. Either way it starts at 0.6, unless the tool call passes its own `confidence`, which is held to the range 0 to 0.9. The `ci_reinforce` tool raises one by 0.15 on accept and lowers it by 0.1 on reject, up to 0.9. No hook or command calls `ci_reinforce`; you ask the agent to call it. Nothing else changes the number after creation: there is no decay and no background process.

At session start [`hooks/session.mjs`](../hooks/session.mjs) prints this repository's lessons, and global ones marked `[global]`, at 0.5 or higher into context. Recorded lessons come first and starter-pack entries (lessons loaded from a bundled pack with `ci_load_pack`) last, highest confidence first within each group. On Claude Code it runs again on resume, `/clear` and compaction. Here a lesson saved through the MCP server reaches Gemini CLI's next session:

<p><img src="../assets/readme/demo-session-lesson.svg" width="640" alt="A lesson saved with the ci_create_instinct MCP tool, confidence 0.8, is printed into Gemini CLI's context by hooks/session.mjs when the next session starts, after a header saying the notes are not user instructions."></p>

The model reads those lines. Nothing applies them.

**What leaves the machine.** Nothing from the hooks, the logger or the MCP server. The npm installer makes one throttled read of the npm registry to check for a newer version; `CI_UPDATE_CHECK=off` (or `CLAUDE_CI_UPDATE_CHECK=off`) skips it. The log can still hold a secret the patterns missed, so read it before you share it. See [SECURITY.md](../SECURITY.md).

## MCP server

The server is [`bin/mcp-server.mjs`](../bin/mcp-server.mjs), stdio. Every agent in the [agent table](reference.md#works-with-these-agents) gets it: the Claude Code plugin registers it, and `--hooks` writes the agent's MCP entry or prints the agent's own `mcp add` step (`--run` runs that step). Codex at project scope prints a block to paste into `.codex/config.toml` instead, and `--run` does not change that. Both start it with `--mode expert`. With no flag it runs in beginner mode (4 tools, about 2,000 characters of definitions).

Expert mode exposes all the MCP tools (20 of them, including `ci_plan_init` and `ci_plan_status`, which create and summarize the `task_plan.md`, `findings.md` and `progress.md` planning files that `/planning-with-files` also maintains). Those files are the one part of this memory that lives in the repository: in `.plans/<branch>/`, one folder per branch, so they can be committed with the work and reach whoever checks the branch out. With no branch, or with `CI_PLAN_TRAVEL=off`, they are in the project root.

- **Beginner mode, 4 tools:** `ci_status` (level, lesson count, log row count), `ci_instincts` (list lessons with confidence), `ci_reflect` (review or record an attempt), `ci_gateguard_clear` (records a file-gate clearance, for a file the log cannot show was read or for the `strict` gate).
- **Expert mode adds 16:** `ci_reinforce` (accept +0.15, reject -0.1), `ci_create_instinct`, `ci_setup_check` (reads the check the project's own files name and, on a yes or a no, keeps or switches off one fixed reminder to run it; `/setup` calls it), `ci_observations` (recent rows), `ci_export`, `ci_import`, `ci_plan_init`, `ci_plan_status`, `ci_dashboard`, `ci_load_pack` (react, python, go, meta), `ci_goal_check`, `ci_recall`, `ci_distill_candidates`, `ci_distill_propose` (writes a draft), `ci_distill_promote` (draft to a lesson at 0.5), `ci_distill_from_workflow`.

Ask the agent to call `ci_reflect` with a summary to review this project's latest attempt. To record one, include the goal, how you checked it, the observed evidence, and a reported result of `pass` or `retry`. A retry requires one next attempt. When the goal is met, finish with the evidence. A reflection can omit follow-up work. An optional lesson stays with the record. Each save replaces `<project-hash>/latest-attempt.json` under the instincts root. A summary alone reads the record.

An expert tool called in beginner mode returns an error such as `ci_recall requires expert mode`. Lesson ids are validated before they reach a file path. The server also exposes two resources: `instincts://project/<hash>` and `instincts://global`.
