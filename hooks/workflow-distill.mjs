#!/usr/bin/env node
// workflow-distill.mts — Stop hook (opt-in, default off) that nudges the operator
// to persist a verified native Workflow run as a Mulahazah draft instinct via the
// ci_distill_from_workflow MCP tool. This is the one integration a per-turn
// orchestration primitive cannot do for itself: make the lesson of an expensive
// multi-agent run survive the run instead of evaporating when the turn ends — the
// fast-follow deferred in docs/plans/2026-06-08-workflow-instinct-bridge.md.
//
// Mode via CLAUDE_WORKFLOW_DISTILL_NUDGE (alias CI_WORKFLOW_DISTILL_NUDGE): "on" | "off" (default).
//   - off (default): no-op. Operators who do not use native Workflows are never
//     nagged.
//   - on: if the session's observation feed shows a verified Workflow run that
//     has not already been nudged, print ONE stderr line suggesting
//     ci_distill_from_workflow. It is an amplifier, never a gate — it cannot
//     block the Stop and writes nothing to stdout.
//
// Project-hash resolution is byte-identical to bin/observe.mts and
// hooks/goal-drift-stop.mts so this hook reads the SAME observations.jsonl the
// observer writes. The "is this run verified" decision is the pure, already-tested
// workflowRunFromObservations (src/lib/skill-distill.mts), which fails closed:
// no Workflow row, unparseable meta, or no following verify-exit-0 => null => no
// nudge. Per-run dedup state lives in
// ~/.claude/instincts/<project-hash>/workflow-distill-state.json keyed by run
// name + verify command, so a run is nudged at most once. Fail-open by
// construction: any error exits 0 and never blocks. No network. 5s hook budget.
//
// The hook is: decide (lib/skill-distill.mjs), encode for the agent
// (lib/hook-io.mjs). It reads no stdin, and its only output is the notice.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { readKnob } from "../lib/agent-env.mjs";
import { resolveInstinctsRoot, resolveProjectRoot } from "../lib/agent-paths.mjs";
import { hashProjectRoot } from "../lib/gateguard-state.mjs";
import { emit, encode, hookAgent, settleHook } from "../lib/hook-io.mjs";
import { resolveHomeDir } from "../lib/resolve-home-dir.mjs";
import { workflowRunFromObservations } from "../lib/skill-distill.mjs";
const EVENT = "Stop";
const ALLOW = { kind: "allow" };
function safeJsonParse(text) {
    try {
        return JSON.parse(text);
    }
    catch {
        return null;
    }
}
function resolveMode() {
    return (readKnob("CLAUDE_WORKFLOW_DISTILL_NUDGE") ?? "off").trim().toLowerCase() === "on" ? "on" : "off";
}
// The observer resolves its root through lib/agent-paths too. It also reads the
// payload dir, but only a dir inside a repository counts, so the two agree when
// a project env var is set, when the payload dir is outside any repository
// (both fall back to this process cwd), and when the hook runs inside the
// payload's repository. They differ only for an agent that sets no project env
// var and spawns its hooks outside the repository its payload names.
function projectHash(root) {
    return hashProjectRoot(root);
}
function readObservations(instinctsProjectDir) {
    const file = join(instinctsProjectDir, "observations.jsonl");
    try {
        if (!existsSync(file))
            return [];
        const lines = readFileSync(file, "utf8")
            .split("\n")
            .filter((line) => line.trim().length > 0);
        const out = [];
        // A workflow row plus its following verify both sit near the tail; a bounded
        // window keeps the 5s budget safe on a long-lived feed.
        for (const line of lines.slice(-5000)) {
            const row = safeJsonParse(line);
            if (!row)
                continue;
            out.push({
                ts: typeof row.ts === "string" ? row.ts : "",
                session: typeof row.session === "string" ? row.session : "",
                session_id: typeof row.session_id === "string" ? row.session_id : "",
                tool: typeof row.tool === "string" ? row.tool : "",
                input_summary: typeof row.input_summary === "string" ? row.input_summary : "",
                output_summary: typeof row.output_summary === "string" ? row.output_summary : "",
                event: typeof row.event === "string" ? row.event : "",
                ...(typeof row.exit_code === "number" ? { exit_code: row.exit_code } : {}),
            });
        }
        return out;
    }
    catch {
        return [];
    }
}
function readNudgedKeys(instinctsProjectDir) {
    const file = join(instinctsProjectDir, "workflow-distill-state.json");
    try {
        if (!existsSync(file))
            return new Set();
        const parsed = safeJsonParse(readFileSync(file, "utf8"));
        const arr = parsed && Array.isArray(parsed.nudged) ? parsed.nudged : [];
        return new Set(arr.filter((x) => typeof x === "string"));
    }
    catch {
        return new Set();
    }
}
function persistNudged(instinctsProjectDir, keys) {
    try {
        mkdirSync(instinctsProjectDir, { recursive: true });
        writeFileSync(join(instinctsProjectDir, "workflow-distill-state.json"), JSON.stringify({ ts: new Date().toISOString(), nudged: [...keys] }) + "\n", "utf8");
    }
    catch {
        // dedup persistence is best-effort; never throw
    }
}
function decideWorkflowDistill() {
    if (resolveMode() === "off")
        return ALLOW;
    const home = resolveHomeDir();
    if (!home)
        return ALLOW;
    // This hook never reads stdin, so the root comes from the env and the git
    // toplevel of the process cwd (see projectHash above).
    const projectRoot = resolveProjectRoot();
    const instinctsProjectDir = join(resolveInstinctsRoot(home), projectHash(projectRoot));
    const observations = readObservations(instinctsProjectDir);
    if (observations.length === 0)
        return ALLOW;
    const run = workflowRunFromObservations(observations);
    if (!run)
        return ALLOW; // fail closed: no verified run, nothing to nudge
    const runKey = `${run.name}::${run.verifyCommand}`;
    const nudged = readNudgedKeys(instinctsProjectDir);
    if (nudged.has(runKey))
        return ALLOW; // already nudged this run — stay quiet
    nudged.add(runKey);
    persistNudged(instinctsProjectDir, nudged);
    return {
        kind: "allow",
        notices: [
            `[continuous-improvement] workflow-distill: verified workflow run "${run.name}" detected — ` +
                "run the ci_distill_from_workflow MCP tool to persist it as a Mulahazah draft instinct.",
        ],
    };
}
function main() {
    try {
        return decideWorkflowDistill();
    }
    catch {
        // fail open — never block the session due to a hook bug
        return ALLOW;
    }
}
emit(await settleHook(() => encode(hookAgent(), EVENT, main()), hookAgent));
