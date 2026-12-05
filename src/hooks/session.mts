#!/usr/bin/env node
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { isAbsolute, join, relative, sep } from "node:path";
import { eventWorkingDirectory, resolveInstinctsRoot, resolveProjectRoot } from "../lib/agent-paths.mjs";
import { DECISION_GUIDANCE, FIRST_REPLY_GUIDANCE, ONGOING_SKILL_GUIDANCE, SETUP_NOTICE } from "../lib/first-recommendation.mjs";
import { hashProjectRoot } from "../lib/gateguard-state.mjs";
import { claudeEventName, emit, encode, hookAgent, parsePayload, readStdin, settleHook, supportsSessionContext, type Decision } from "../lib/hook-io.mjs";
import { readLessonSources, renderLessonBlock } from "../lib/lesson-render.mjs";
import { resolveHomeDir } from "../lib/resolve-home-dir.mjs";
// The hook is: read stdin, decide (the lesson block and status line below),
// encode for the agent (lib/hook-io.mjs). The claude encoder prints a
// SessionStart context as plain stdout and every notice on stderr.
type SessionEvent = "SessionStart" | "SessionEnd" | "unknown";
// Claude Code adds a SessionStart hook's plain-text stdout to the model's
// context and never shows the model the stderr of a hook that exits 0
// (https://code.claude.com/docs/en/hooks). The status line below goes to
// stderr, so the lesson block on stdout (lib/lesson-render.mjs) is the only
// path by which a recorded instinct reaches a later session.
const LOAD_OFF = new Set(["off", "0", "false", "no"]);
function read(path: string): string {
  try { return readFileSync(path, "utf8"); } catch { return ""; }
}
const COPILOT_START_SOURCES: ReadonlySet<string> = new Set(["startup", "resume", "new"]);
// The payload comes back too: its working directory picks the project root
// when no agent sets a project-dir env var.
function readPayload(): { event: SessionEvent; payload: Record<string, unknown> } | null {
  const parsed = parsePayload(readStdin());
  if (!parsed.ok) return null;
  const payload = parsed.value as Record<string, unknown> | null;
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
  // Cursor and Copilot say sessionStart, Kiro agentSpawn, Cline (hookName) TaskStart.
  const name = payload.hook_event_name ?? payload.hook_type ?? payload.event_type ?? payload.hookName;
  // Copilot's camelCase sessionStart stdin names no event: it is sessionId,
  // timestamp, cwd, optional initialPrompt and a source of startup, resume or new.
  const event = name === undefined && !("hookEventName" in payload) && !("event" in payload) && COPILOT_START_SOURCES.has(String(payload.source))
    ? "SessionStart"
    : claudeEventName(name);
  return { event: event === "SessionStart" || event === "SessionEnd" ? event : "unknown", payload };
}
const ALLOW: Decision = { kind: "allow" };
interface Guidance { text: string; userNotice?: string }
const NO_GUIDANCE: Guidance = { text: "" };
function sessionGuidance(root: string, instinctsRoot: string, payload: Record<string, unknown>): Guidance {
  if (payload.source !== undefined && payload.source !== "startup" && payload.source !== "new") return NO_GUIDANCE;
  if (payload.is_background_agent === true) return NO_GUIDANCE;
  const agent = hookAgent();
  if (!supportsSessionContext(agent)) return NO_GUIDANCE;
  // The two plugin bridges speak Claude's wire format but are separate installations.
  const args = process.argv.slice(2);
  const host = agent === "claude" && args.includes("--recommend-first=opencode") ? "opencode"
    : agent === "claude" && args.includes("--recommend-first=amp") ? "amp"
    : args.includes("--recommend-first") ? agent : undefined;
  if (!host) return NO_GUIDANCE;
  // A user-scope install can open a folder with no Git metadata. Scope its
  // introduction to that folder, never to "global" or to the hook runner's repository.
  const cwd = eventWorkingDirectory(payload);
  if (!cwd) return NO_GUIDANCE;
  const inside = isAbsolute(root) ? relative(root, cwd) : undefined;
  const workspace = inside !== undefined && !isAbsolute(inside) && inside !== ".." && !inside.startsWith(".." + sep) ? root : cwd;
  try {
    if (!statSync(workspace).isDirectory()) return NO_GUIDANCE;
  } catch { return NO_GUIDANCE; }
  const standing = DECISION_GUIDANCE + "\n\n" + ONGOING_SKILL_GUIDANCE;
  try {
    const projectDir = join(instinctsRoot, hashProjectRoot(workspace));
    mkdirSync(projectDir, { recursive: true });
    // Exclusive creation lets exactly one concurrent session claim the introduction.
    writeFileSync(join(projectDir, `first-reply-${host}.seen`), "", { flag: "wx", mode: 0o600 });
    // The Claude Code plugin registers --offer-setup. There the session that
    // gets the welcome also shows the user one line naming the /setup command.
    // Claude Code prints the line itself, so it does not depend on the model
    // and is not part of a reply. It rides on the welcome's marker: once per
    // project, and never for a project that already had its welcome.
    const userNotice = host === "claude" && args.includes("--offer-setup") ? SETUP_NOTICE : undefined;
    return { text: FIRST_REPLY_GUIDANCE + "\n\n" + standing, userNotice };
  } catch {
    // An existing welcome marker or a read-only store never suppresses the standing guidance.
    return { text: standing };
  }
}

function decideSession(): { event: SessionEvent; decision: Decision } {
  const input = readPayload();
  if (input === null) return { event: "unknown", decision: ALLOW };
  const { event, payload } = input;
  if (event === "SessionEnd") {
    return {
      event,
      decision: {
        kind: "allow",
        notices: ["[continuous-improvement] Session ending. Run /continuous-improvement to reflect and capture learnings."],
      },
    };
  }
  const home = resolveHomeDir();
  if (!home) return { event, decision: ALLOW };
  const instinctsRoot = resolveInstinctsRoot(home);
  const root = resolveProjectRoot(payload);
  const projectDir = join(instinctsRoot, hashProjectRoot(root));
  const { files, contents, projectCount } = readLessonSources(instinctsRoot, root);
  const observations = read(join(projectDir, "observations.jsonl")).split(/\r?\n/).filter(Boolean).length;
  let level = observations >= 20 || files.length > 0 ? "ANALYZE" : "CAPTURE";

  for (const content of contents) {
    const value = Number(content.match(/^confidence:\s*([0-9]*\.?[0-9]+)/m)?.[1]);
    if (Number.isFinite(value) && value >= 0.7) {
      level = "AUTO-APPLY";
      break;
    }
    if (Number.isFinite(value) && value >= 0.5) level = "SUGGEST";
  }
  const notices = [`[continuous-improvement] Level: ${level} | Observations: ${observations} | Instincts: ${files.length}`];
  if (event !== "SessionStart") return { event, decision: { kind: "allow", notices } };
  const guidance = sessionGuidance(root, instinctsRoot, payload);
  const lessons = LOAD_OFF.has((process.env.CI_INSTINCT_LOAD ?? "").trim().toLowerCase()) ? "" : renderLessonBlock(contents, projectCount);
  const block = [guidance.text, lessons].filter(Boolean).join("\n\n");
  return { event, decision: block ? { kind: "context", text: block, userNotice: guidance.userNotice, notices } : { kind: "allow", notices } };
}
function main(): { event: SessionEvent; decision: Decision } {
  try {
    return decideSession();
  } catch {
    return { event: "unknown", decision: ALLOW };
  }
}
// A closed stdout must not crash the hook after the decision is made.
process.stdout.on("error", () => { });
emit(await settleHook(() => {
  const { event, decision } = main();
  return encode(hookAgent(), event, decision);
}, hookAgent));
