#!/usr/bin/env node
// goal-drift-stop.mts — Stop hook that scores the turn's activity against the
// stated goal (task_plan.md ## Goal: the plan in the current branch's folder,
// else the one in the project root, lib/plan-paths.mjs) and, when the session has DRIFTed on a
// substantive wrap-up, warns or (opt-in) blocks the close. This is the runtime
// arm of goal-monitor: it auto-fires the drift check at the Stop phase boundary
// instead of waiting for someone to run /goal-check.
//
// Mode via CLAUDE_GOAL_DRIFT_GATE (alias CI_GOAL_DRIFT_GATE): "warn" (default) | "block" | "off".
//   - warn  : print a one-line drift notice to stderr; never blocks.
//   - block : emit {"decision":"block","reason":...} to re-prompt.
//   - off   : no-op.
// The drift status is persisted to
// ~/.claude/instincts/<project-hash>/goal-drift-state.json every turn.
//
// Project-hash resolution is byte-identical to bin/observe.mts so this hook
// reads the SAME observations.jsonl the observer writes. Fail-open by
// construction: any error / missing goal / unreadable observations exits 0 and
// never blocks. No network. 5s hook budget.
//
// The hook is: read stdin, decide (lib/goal-drift-gate.mjs), encode for the
// agent (lib/hook-io.mjs).
import { closeSync, existsSync, fstatSync, mkdirSync, openSync, readFileSync, readSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { readKnob } from "../lib/agent-env.mjs";
import { resolveInstinctsRoot, resolveProjectRoot } from "../lib/agent-paths.mjs";
import { evaluateGoalDrift } from "../lib/goal-drift-gate.mjs";
import { hashProjectRoot } from "../lib/gateguard-state.mjs";
import { emit, encode, hookAgent, normalizeEvent, readStdin, settleHook, skipsStopGate } from "../lib/hook-io.mjs";
import { goalFileCandidates } from "../lib/plan-paths.mjs";
import { resolveHomeDir } from "../lib/resolve-home-dir.mjs";
const EVENT = "Stop";
const ALLOW = { kind: "allow" };
const TAIL_CHUNK_BYTES = 256 * 1024;
const MAX_LINE_BYTES = 16 * 1024 * 1024;
const LINE_FEED = 0x0a;
function safeJsonParse(text) {
    try {
        return JSON.parse(text);
    }
    catch {
        return null;
    }
}
function resolveMode() {
    const raw = (readKnob("CLAUDE_GOAL_DRIFT_GATE") ?? "warn").trim().toLowerCase();
    return raw === "block" || raw === "off" ? raw : "warn";
}
// The observer resolves the same root (lib/agent-paths), so the hash here
// names the observations.jsonl it writes.
function projectHash(root) {
    return hashProjectRoot(root);
}
function readGoalMarkdown(projectRoot, instinctsProjectDir) {
    const candidates = [...goalFileCandidates(projectRoot), join(instinctsProjectDir, "goal.md")];
    for (const file of candidates) {
        try {
            if (existsSync(file))
                return readFileSync(file, "utf8");
        }
        catch {
            // try the next candidate
        }
    }
    return "";
}
// Walks non-empty lines from EOF backwards in fixed-size chunks, stopping as
// soon as `visit` returns false. Keeps partial line fragments as raw Buffers so
// multi-byte UTF-8 sequences split across chunk boundaries never corrupt, and
// avoids loading multi-hundred-MB Claude transcripts into a single V8 string.
function forEachLineReverse(filePath, visit) {
    const fd = openSync(filePath, "r");
    try {
        let pos = fstatSync(fd).size;
        if (pos === 0)
            return;
        let trailing = Buffer.alloc(0);
        let oversizedLine = false;
        while (pos > 0) {
            const readStart = Math.max(0, pos - TAIL_CHUNK_BYTES);
            const readLen = pos - readStart;
            const chunk = Buffer.allocUnsafe(readLen);
            let offset = 0;
            while (offset < readLen) {
                const bytesRead = readSync(fd, chunk, offset, readLen - offset, readStart + offset);
                if (bytesRead <= 0)
                    break;
                offset += bytesRead;
            }
            const slice = offset === readLen ? chunk : chunk.subarray(0, offset);
            let end = slice.length;
            while (end > 0) {
                const nl = slice.lastIndexOf(LINE_FEED, end - 1);
                if (nl === -1)
                    break;
                const segment = slice.subarray(nl + 1, end);
                const total = segment.length + trailing.length;
                if (!oversizedLine && total > 0 && total <= MAX_LINE_BYTES) {
                    const lineBuf = trailing.length === 0 ? segment : Buffer.concat([segment, trailing]);
                    const line = lineBuf.toString("utf8").trim();
                    if (line.length > 0 && !visit(line))
                        return;
                }
                trailing = Buffer.alloc(0);
                oversizedLine = false;
                end = nl;
            }
            if (end > 0) {
                const head = slice.subarray(0, end);
                if (oversizedLine || head.length + trailing.length > MAX_LINE_BYTES) {
                    trailing = Buffer.alloc(0);
                    oversizedLine = true;
                }
                else {
                    trailing = trailing.length === 0 ? Buffer.from(head) : Buffer.concat([head, trailing]);
                }
            }
            pos = readStart;
        }
        if (!oversizedLine && trailing.length > 0) {
            const line = trailing.toString("utf8").trim();
            if (line.length > 0)
                visit(line);
        }
    }
    finally {
        closeSync(fd);
    }
}
function readObservations(instinctsProjectDir) {
    const file = join(instinctsProjectDir, "observations.jsonl");
    try {
        if (!existsSync(file))
            return [];
        const tailLines = [];
        forEachLineReverse(file, (line) => {
            tailLines.push(line);
            return tailLines.length < 100;
        });
        tailLines.reverse();
        const out = [];
        for (const line of tailLines) {
            const row = safeJsonParse(line);
            if (!row)
                continue;
            out.push({
                ts: typeof row.ts === "string" ? row.ts : "",
                tool: typeof row.tool === "string" ? row.tool : "",
                input_summary: typeof row.input_summary === "string" ? row.input_summary : "",
                output_summary: typeof row.output_summary === "string" ? row.output_summary : "",
            });
        }
        return out;
    }
    catch {
        return [];
    }
}
function lastAssistantTextLength(transcriptPath) {
    let found = 0;
    try {
        forEachLineReverse(transcriptPath, (line) => {
            const obj = safeJsonParse(line);
            if (!obj || obj.type !== "assistant")
                return true;
            const blocks = obj.message?.content;
            if (!Array.isArray(blocks))
                return true;
            const text = blocks
                .filter((b) => b &&
                typeof b === "object" &&
                b.type === "text" &&
                typeof b.text === "string")
                .map((b) => b.text)
                .join("\n");
            if (text.length === 0)
                return true;
            found = text.length;
            return false;
        });
    }
    catch {
        // fall through to 0
    }
    return found;
}
function finalTextLength(agent, payload) {
    // These Stop/AfterAgent fields are pinned by fixtures/agent-matrix. Read
    // only the assistant's reply, never the prompt or a generic message field.
    if (agent === "gemini" && typeof payload.prompt_response === "string")
        return payload.prompt_response.length;
    if (agent === "grok" && typeof payload.lastAssistantMessage === "string")
        return payload.lastAssistantMessage.length;
    if (["codex", "devin", "goose", "grok", "qwen"].includes(agent) && typeof payload.last_assistant_message === "string") {
        return payload.last_assistant_message.length;
    }
    return typeof payload.transcript_path === "string" && existsSync(payload.transcript_path)
        ? lastAssistantTextLength(payload.transcript_path) : 0;
}
function persistState(instinctsProjectDir, state) {
    try {
        mkdirSync(instinctsProjectDir, { recursive: true });
        writeFileSync(join(instinctsProjectDir, "goal-drift-state.json"), JSON.stringify({ ts: new Date().toISOString(), ...state }) + "\n", "utf8");
    }
    catch {
        // state persistence is best-effort; never throw
    }
}
function decideGoalDrift() {
    const mode = resolveMode();
    if (mode === "off")
        return ALLOW;
    const stdin = readStdin();
    if (!stdin)
        return ALLOW;
    const payload = safeJsonParse(stdin);
    if (!payload)
        return ALLOW;
    // Another agent's repeat Stop fire, or Grok's session-end fire: no new turn end to score.
    if (skipsStopGate(normalizeEvent(hookAgent(), EVENT, payload)))
        return ALLOW;
    const home = resolveHomeDir();
    if (!home)
        return ALLOW;
    const projectRoot = resolveProjectRoot(payload);
    const instinctsProjectDir = join(resolveInstinctsRoot(home), projectHash(projectRoot));
    const goalMarkdown = readGoalMarkdown(projectRoot, instinctsProjectDir);
    const hasGoal = goalMarkdown.trim().length > 0;
    const observations = hasGoal ? readObservations(instinctsProjectDir) : [];
    const textLength = hasGoal ? finalTextLength(hookAgent(), payload) : 0;
    const decision = evaluateGoalDrift({ goalMarkdown, observations, textLength, mode });
    persistState(instinctsProjectDir, {
        status: decision.status,
        score: decision.score,
        action: decision.action,
    });
    if (decision.action === "block")
        return { kind: "continue", reason: decision.reason };
    if (decision.action === "warn") {
        return { kind: "allow", notices: [`[continuous-improvement] goal-drift: ${decision.reason}`] };
    }
    return ALLOW;
}
function main() {
    try {
        return decideGoalDrift();
    }
    catch {
        // fail open — never block the session due to a hook bug
        return ALLOW;
    }
}
emit(await settleHook(() => {
    const decision = main();
    return encode(hookAgent(), EVENT, decision);
}, hookAgent));
