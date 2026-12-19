// skill-distill.mts — Pure trajectory → draft-skill distillation.
//
// No I/O. Scans observation rows for repeated tool sequences that ended in a
// successful verification, and proposes DRAFT instincts capturing the pattern.
// The MCP tools ci_distill_candidates / ci_distill_propose / ci_distill_promote
// (src/bin/mcp-server.mts) wire the file reads and writes around these
// functions.
//
// Closed-loop "Learn From Every Session" (Law 7) on the SUCCESS side: the
// friction harvester (src/bin/harvest-friction.mts) already turns failures into
// instincts; this turns repeated wins into reusable drafts. Drafts never enter
// the suggestion pool — they require explicit promotion — so a coincidental
// tool sequence cannot cargo-cult itself into enforced behavior.

import { resolveInboundTool } from "./agent-profiles.mjs";

const MIN_TRAJECTORY_LENGTH = 4;
const GAP_MS = 10 * 60 * 1000;
const NGRAM_SIZES = [3, 4, 5];
const DEFAULT_MIN_OCCURRENCES = 3;
const DEFAULT_MIN_SESSIONS = 2;
const DRAFT_CONFIDENCE = 0.4;

const CLAUDE_SHELL_TOOLS: ReadonlySet<string> = new Set(["Bash", "PowerShell", "Monitor"]);
const VERIFY_SCRIPT = /^(?:test|verify|build|typecheck|type-check|check|lint)(?::[\w.-]+)?$/i;
const ZERO_FAILURE =
  /\b(?:fail(?:ed|ures?|ing)?|errors?)\s*[:=]?\s*0\b|\b0\s+(?:fail(?:ed|ures?|ing)?|errors?)\b/gi;
const FAILURE_MARKER =
  /\b(error|errors|fail|failed|failing|not found|denied|cannot|exception|traceback)\b|exit code [1-9]|✖|(?:^|\\n|\r?\n)\s*×\s/i;
const STRUCTURED_FAILURE = /"hiddenRunFailure"\s*:\s*"[^"]+"|"interrupted"\s*:\s*true\b/;
const SUCCESS_MARKER =
  /\b(pass|passed|passing|success|succeeded|green|0 failures|all tests)\b|\bok\b|✔|✓|ℹ\s*pass\s+[1-9]\d*/i;
const REFLECTION_MARKER = /\b(verified|phase[- ]?4|verify:all green|all tests pass)\b/i;

const NOISE_TOOL = /^(ci_|mcp__|TodoWrite$)/;

export interface DistillObservation {
  ts?: string;
  session?: string;
  session_id?: string;
  tool?: string;
  input_summary?: string;
  output_summary?: string;
  event?: string;
  exit_code?: number;
}

export type SuccessReason = "verify-exit-0" | "reflection-pass";

export interface Trajectory {
  observations: DistillObservation[];
  session: string;
  startTs: string;
  endTs: string;
  succeeded: boolean;
  successReason: SuccessReason | null;
}

export interface Candidate {
  id: string;
  ngram: string[];
  occurrences: number;
  sessions: string[];
  outcomes: string[];
}

export interface DraftInstinct {
  id: string;
  trigger: string;
  body: string;
  confidence: number;
  domain: string;
  ngram: string[];
  occurrences: number;
  sessions: number;
  outcome: string;
}

function session(obs: DistillObservation): string {
  return (obs.session || obs.session_id || "").toString();
}

function text(obs: DistillObservation): string {
  return `${obs.input_summary ?? ""}\n${obs.output_summary ?? ""}`;
}

function isShellTool(tool: string): boolean {
  return CLAUDE_SHELL_TOOLS.has(tool) || resolveInboundTool(tool)?.kind === "shell";
}

// Claude Code's PowerShell tool stores its input_summary as JSON {"command":"..."}
// (possibly truncated mid-string). Unwrap it so verification checks work on Windows.
function shellCommand(tool: string, inputSummary: string): string {
  const raw = inputSummary.trim();
  if (tool !== "PowerShell" || !raw.startsWith("{")) return raw;
  try {
    const parsed = JSON.parse(raw) as { command?: unknown };
    if (typeof parsed.command === "string") return parsed.command.trim();
  } catch {
    const match = raw.match(/"command"\s*:\s*"((?:[^"\\]|\\.)*)/);
    if (match) {
      try {
        return (JSON.parse(`"${match[1]}"`) as string).trim();
      } catch {
        return match[1]!.replace(/\\n/g, "\n").replace(/\\"/g, '"').trim();
      }
    }
  }
  return raw;
}

// Split a shell command line into simple command segments on unquoted
// &&, ||, ;, |, and newlines so verification checks only match command
// positions (never quoted search terms in grep/echo/cat).
function splitShellSegments(command: string): string[] {
  const segments: string[] = [];
  let start = 0;
  let quote: string | null = null;
  for (let i = 0; i < command.length; i += 1) {
    const ch = command[i]!;
    if (quote) {
      if (ch === "\\" && quote === '"' && i + 1 < command.length) {
        i += 1;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      continue;
    }
    if (ch === "\n" || ch === ";" || ch === "|" || (ch === "&" && command[i + 1] === "&")) {
      const seg = command.slice(start, i).trim();
      if (seg) segments.push(seg);
      if ((ch === "|" && command[i + 1] === "|") || (ch === "&" && command[i + 1] === "&")) {
        i += 1;
      }
      start = i + 1;
    }
  }
  const tail = command.slice(start).trim();
  if (tail) segments.push(tail);
  return segments;
}

function tokenizeSegment(segment: string): string[] {
  const tokens: string[] = [];
  const re = /"([^"\\]*(?:\\.[^"\\]*)*)"|'([^']*)'|(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(segment)) !== null) {
    tokens.push((m[1] ?? m[2] ?? m[3] ?? "").trim());
  }
  return tokens;
}

function baseProgram(word: string): string {
  const base = word.slice(Math.max(word.lastIndexOf("/"), word.lastIndexOf("\\")) + 1);
  return base.toLowerCase().replace(/\.(?:exe|cmd|bat|ps1)$/, "");
}

function isVerifySegment(segment: string): boolean {
  let tokens = tokenizeSegment(segment);
  while (tokens.length > 0) {
    const first = tokens[0]!;
    if (first === "&" || first === "env" || first === "time" || first === "command" || /^[A-Za-z_][A-Za-z0-9_]*=/.test(first)) {
      tokens = tokens.slice(1);
      continue;
    }
    break;
  }
  if (tokens.length === 0) return false;
  let prog = baseProgram(tokens[0]!);
  let args = tokens.slice(1);

  if (prog === "npx" || prog === "pnpx" || prog === "bunx" || prog === "cross-env") {
    let i = 0;
    while (i < args.length && (args[i]!.startsWith("-") || /^[A-Za-z_][A-Za-z0-9_]*=/.test(args[i]!))) {
      if (args[i] === "-p" || args[i] === "--package") i += 2;
      else i += 1;
    }
    if (i >= args.length) return false;
    prog = baseProgram(args[i]!);
    args = args.slice(i + 1);
  }

  if (
    prog === "vitest" || prog === "jest" || prog === "mocha" || prog === "tsc" || prog === "vue-tsc" ||
    prog === "pytest" || prog === "py.test" || prog === "mypy" || prog === "invoke-pester"
  ) {
    return true;
  }
  if (prog === "playwright") return args[0] === "test";
  if (prog === "cargo") return /^(?:test|check|clippy|build)$/.test(args[0] ?? "");
  if (prog === "go") return /^(?:test|vet|build)$/.test(args[0] ?? "");
  if (prog === "dotnet") return /^(?:test|build)$/.test(args[0] ?? "");
  if (prog === "make") return args.some((a) => /^(?:test|check|build)$/.test(a));
  if (/^python[\d.]*$|^py$/.test(prog)) {
    const mIdx = args.indexOf("-m");
    return mIdx >= 0 && /^(?:pytest|unittest|mypy)$/.test(args[mIdx + 1] ?? "");
  }
  if (prog === "node") {
    for (let i = 0; i < args.length; i += 1) {
      const arg = args[i]!;
      if (arg === "--test") return true;
      if (arg === "-e" || arg === "--eval" || arg === "-p" || arg === "--print") return false;
      if (!arg.startsWith("-")) {
        const script = baseProgram(arg).replace(/\.[cm]?js$/, "");
        return script === "vitest" || script === "jest" || script === "tsc";
      }
    }
    return false;
  }
  if (prog === "npm" || prog === "pnpm" || prog === "yarn" || prog === "bun") {
    const withValue = new Set(["--prefix", "-C", "--dir", "--cwd", "--filter", "-F", "--workspace", "-w"]);
    let i = 0;
    while (i < args.length && args[i]!.startsWith("-")) {
      if (withValue.has(args[i]!)) i += 2;
      else i += 1;
    }
    const sub = args[i] ?? "";
    const rest = args.slice(i + 1);
    if (sub === "test" || sub === "t" || sub === "tst") return true;
    if (sub === "run" || sub === "run-script") {
      const script = rest.find((a) => !a.startsWith("-")) ?? "";
      return VERIFY_SCRIPT.test(script);
    }
    if (sub === "exec" || sub === "x" || sub === "dlx") {
      const bin = rest.find((a) => !a.startsWith("-"));
      return bin ? isVerifySegment([bin, ...rest.slice(rest.indexOf(bin) + 1)].join(" ")) : false;
    }
    if (prog === "yarn" && sub === "workspace") {
      return isVerifySegment(["yarn", ...rest.slice(1)].join(" "));
    }
    return prog !== "npm" && VERIFY_SCRIPT.test(sub);
  }
  return false;
}

function isVerifyCommand(command: string): boolean {
  return splitShellSegments(command).some(isVerifySegment);
}

function verifyOutputPassed(output: string): boolean {
  if (STRUCTURED_FAILURE.test(output)) return false;
  const withoutZeroFailures = output.replace(ZERO_FAILURE, " ");
  return SUCCESS_MARKER.test(output) && !FAILURE_MARKER.test(withoutZeroFailures);
}

// Each distinct observed command must pass. A later attempt supersedes its
// previous result, even when the new attempt has no completion evidence.
function verification(observations: DistillObservation[]): string | null | undefined {
  const checks = new Map<string, boolean>();
  let lastCommand: string | undefined;
  for (const row of observations) {
    const tool = row.tool ?? "";
    if (!isShellTool(tool)) continue;
    const command = shellCommand(tool, String(row.input_summary ?? ""));
    if (!command || !isVerifyCommand(command)) continue;
    const complete = row.event !== "tool_start" && row.event !== "PreToolUse";
    const output = String(row.output_summary ?? "");
    const passed = row.exit_code === undefined
      ? verifyOutputPassed(output)
      : row.exit_code === 0;
    checks.set(command, complete && passed);
    lastCommand = command;
  }
  // undefined means no check was observed, null means a check is unresolved.
  return [...checks.values()].every(Boolean) ? lastCommand : null;
}

function classifyTrajectorySuccess(observations: DistillObservation[]): SuccessReason | null {
  const command = verification(observations);
  if (command !== undefined) return command ? "verify-exit-0" : null;
  for (const obs of observations) {
    if (REFLECTION_MARKER.test(text(obs))) {
      return "reflection-pass";
    }
  }
  return null;
}

/**
 * Split a chronological observation list into contiguous trajectories. A
 * boundary occurs on session change or a time gap longer than GAP_MS. Only
 * trajectories of at least MIN_TRAJECTORY_LENGTH observations are returned;
 * each is classified as succeeded or not.
 */
export function extractTrajectories(observations: DistillObservation[]): Trajectory[] {
  const out: Trajectory[] = [];
  let group: DistillObservation[] = [];

  const flush = (): void => {
    if (group.length < MIN_TRAJECTORY_LENGTH) {
      group = [];
      return;
    }
    const successReason = classifyTrajectorySuccess(group);
    out.push({
      observations: group,
      session: session(group[0]!),
      startTs: (group[0]!.ts ?? "").toString(),
      endTs: (group[group.length - 1]!.ts ?? "").toString(),
      succeeded: successReason !== null,
      successReason,
    });
    group = [];
  };

  for (const obs of observations) {
    if (group.length === 0) {
      group.push(obs);
      continue;
    }
    const prev = group[group.length - 1]!;
    const sessionChanged = session(obs) !== session(prev);
    const prevMs = Date.parse((prev.ts ?? "").toString());
    const curMs = Date.parse((obs.ts ?? "").toString());
    const prevValid = !Number.isNaN(prevMs);
    const curValid = !Number.isNaN(curMs);
    const gapTooBig =
      (prevValid && curValid && curMs - prevMs > GAP_MS) || (prevValid !== curValid);

    if (sessionChanged || gapTooBig) {
      flush();
    }
    group.push(obs);
  }
  flush();

  return out;
}

function toolSequence(trajectory: Trajectory): string[] {
  return trajectory.observations
    .map((obs) => (obs.tool ?? "").toString())
    .filter((tool) => tool.length > 0 && !NOISE_TOOL.test(tool));
}

// Tool names are external data (observations.jsonl). The candidate id is later
// joined into a draft file path, so it must be slugified to [a-z0-9-] to keep a
// hostile tool name (`../`, `/`, `\`) from escaping the drafts directory.
function slugifyNgram(ngram: string[]): string {
  const slug = ngram
    .join("-")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug.length > 0 ? slug : "sequence";
}

interface Aggregate {
  ngram: string[];
  occurrences: number;
  sessions: Set<string>;
  outcomes: Set<string>;
}

/**
 * Mine repeated tool-sequence n-grams from SUCCESSFUL trajectories. A candidate
 * must occur at least `minOccurrences` times across at least `minSessions`
 * distinct sessions — so a pattern repeated within a single session is rejected.
 * Sorted by occurrences then n-gram length, both descending.
 */
export function findCandidates(
  trajectories: Trajectory[],
  opts: { minOccurrences?: number; minSessions?: number } = {},
): Candidate[] {
  const minOccurrences = opts.minOccurrences ?? DEFAULT_MIN_OCCURRENCES;
  const minSessions = opts.minSessions ?? DEFAULT_MIN_SESSIONS;
  const aggregates = new Map<string, Aggregate>();

  for (const trajectory of trajectories) {
    if (!trajectory.succeeded) continue;
    const sequence = toolSequence(trajectory);
    const outcome = trajectory.successReason ?? "unknown";

    for (const size of NGRAM_SIZES) {
      for (let i = 0; i + size <= sequence.length; i += 1) {
        const ngram = sequence.slice(i, i + size);
        const key = ngram.join(">");
        let aggregate = aggregates.get(key);
        if (!aggregate) {
          aggregate = { ngram, occurrences: 0, sessions: new Set(), outcomes: new Set() };
          aggregates.set(key, aggregate);
        }
        aggregate.occurrences += 1;
        aggregate.sessions.add(trajectory.session);
        aggregate.outcomes.add(outcome);
      }
    }
  }

  const candidates: Candidate[] = [];
  for (const aggregate of aggregates.values()) {
    if (aggregate.occurrences < minOccurrences) continue;
    if (aggregate.sessions.size < minSessions) continue;
    candidates.push({
      id: `draft-${slugifyNgram(aggregate.ngram)}`,
      ngram: aggregate.ngram,
      occurrences: aggregate.occurrences,
      sessions: [...aggregate.sessions],
      outcomes: [...aggregate.outcomes],
    });
  }

  candidates.sort((a, b) =>
    b.occurrences !== a.occurrences ? b.occurrences - a.occurrences : b.ngram.length - a.ngram.length,
  );
  return candidates;
}

/** Turn a candidate into a DRAFT instinct with a placeholder body for the user to fill in. */
export function draftFromCandidate(candidate: Candidate): DraftInstinct {
  const arrow = candidate.ngram.join(" → ");
  const outcome = candidate.outcomes.join(", ");
  return {
    id: candidate.id,
    trigger: `Auto-detected pattern: ${candidate.ngram.join(" then ")} (seen ${candidate.occurrences}x across ${candidate.sessions.length} sessions)`,
    body: [
      "When this situation recurs, follow the proven sequence that worked before:",
      "",
      `  ${arrow}`,
      "",
      `This pattern succeeded in ${candidate.occurrences} run(s) across ${candidate.sessions.length} session(s) (outcome: ${outcome}).`,
      "Replace this placeholder with the concrete steps, preconditions, and gotchas before promoting —",
      "the tool sequence alone is evidence, not a recipe.",
    ].join("\n"),
    confidence: DRAFT_CONFIDENCE,
    domain: "workflow",
    ngram: candidate.ngram,
    occurrences: candidate.occurrences,
    sessions: candidate.sessions.length,
    outcome,
  };
}

/**
 * Serialize a draft to the instinct YAML format (key: value lines, `---`, body)
 * so it round-trips through the same parser that reads live instincts. Stored
 * under drafts/ so it is not picked up as a live instinct until promoted.
 */
export function serializeDraft(draft: DraftInstinct): string {
  return [
    `id: ${draft.id}`,
    `trigger: "${draft.trigger}"`,
    `confidence: ${draft.confidence}`,
    `domain: ${draft.domain}`,
    "source: distilled",
    "status: draft",
    `evidence_ngram: "${draft.ngram.join(">")}"`,
    `evidence_occurrences: ${draft.occurrences}`,
    `evidence_sessions: ${draft.sessions}`,
    `evidence_outcome: "${draft.outcome}"`,
    "---",
    draft.body,
    "",
  ].join("\n");
}

/** Render candidates as a markdown block for the MCP tool output. */
export function formatCandidates(candidates: Candidate[], limit = 10): string {
  if (candidates.length === 0) {
    return "No distillation candidates found. A candidate needs a tool sequence that recurred across multiple successful sessions. Keep working — patterns accrue as the observation log grows.";
  }

  const shown = candidates.slice(0, limit);
  const lines: string[] = [
    `## Distillation Candidates (${candidates.length})`,
    "",
    "Repeated tool sequences from successful sessions. Propose a draft with `ci_distill_propose id=<id>`, edit its body, then `ci_distill_promote id=<id>`.",
    "",
  ];
  for (const candidate of shown) {
    lines.push(
      `- **${candidate.id}**`,
      `  Sequence: ${candidate.ngram.join(" → ")}`,
      `  Seen ${candidate.occurrences}x across ${candidate.sessions.length} session(s) — outcome: ${candidate.outcomes.join(", ")}`,
    );
  }
  if (candidates.length > limit) {
    lines.push("", `_…and ${candidates.length - limit} more._`);
  }
  return lines.join("\n");
}

// ── Workflow-run → instinct bridge ───────────────────────────────────────────
// A native Workflow run (Opus 4.8 orchestration / ultracode) is recorded in the
// observation feed as a `tool: "Workflow"` row whose input_summary holds
// {"script":"..."} — truncated (~500 chars), but meta.name/description/phases sit
// at the head of the script and survive. The output_summary holds
// {"status","runId",...} with status "async_launched": the feed captures the
// LAUNCH, not the result. So a workflow's success is never read from the Workflow
// row itself — it is inferred from a following verify-exit-0 in the same feed.
//
// Unlike findCandidates (which needs a pattern recurring across >=2 sessions to
// reject coincidence), a Workflow script is an AUTHORED recipe: one verified run
// warrants a draft, so the session/occurrence thresholds do not apply here.

const WORKFLOW_TOOL = "Workflow";

export interface WorkflowRun {
  name: string;
  description: string;
  phases: string[];
  verifyCommand: string;
}

// Pull meta.name / meta.description / meta.phases[].title out of a (possibly
// truncated) workflow script embedded as JSON in the observation input_summary.
// Fail-closed: returns null unless a name is recoverable — a recipe with no
// identity is never fabricated.
function parseWorkflowScript(inputSummary: string): { name: string; description: string; phases: string[] } | null {
  if (!inputSummary) return null;
  let script = "";
  try {
    const parsed = JSON.parse(inputSummary) as { script?: unknown };
    if (typeof parsed.script === "string") script = parsed.script;
  } catch {
    // input_summary may itself be truncated mid-JSON; recover the script field loosely.
    const m = inputSummary.match(/"script"\s*:\s*"((?:[^"\\]|\\.)*)/);
    if (m) {
      try {
        script = JSON.parse(`"${m[1]}"`) as string;
      } catch {
        script = m[1]!.replace(/\\n/g, "\n").replace(/\\"/g, '"').replace(/\\'/g, "'");
      }
    }
  }
  if (!script) return null;
  // Scope name/description to the meta head (text before `phases:`) so a phase
  // object's own description: is never mistaken for meta.description; scope phase
  // titles to the phases array literal so inline agent/step title: fields are not
  // captured. The capture classes exclude quotes and newlines, so a hostile
  // name/description cannot inject lines into the draft YAML — serializeDraft emits
  // trigger as a quoted scalar.
  const phasesAt = script.search(/\bphases\s*:/);
  const metaHead = phasesAt >= 0 ? script.slice(0, phasesAt) : script;
  const name = (metaHead.match(/\bname\s*:\s*['"]([^'"\r\n]+)['"]/) ?? [])[1] ?? "";
  if (!name) return null; // fail closed: no recipe identity
  const description = (metaHead.match(/\bdescription\s*:\s*['"]([^'"\r\n]+)['"]/) ?? [])[1] ?? "";
  const phasesBlock = (script.match(/\bphases\s*:\s*\[([^\]]*)\]/) ?? [])[1] ?? "";
  const phases: string[] = [];
  const phaseRe = /\btitle\s*:\s*['"]([^'"\r\n]+)['"]/g;
  let pm: RegExpExecArray | null;
  while ((pm = phaseRe.exec(phasesBlock)) !== null) phases.push(pm[1]!);
  return { name, description, phases };
}

/**
 * Detect the most recent completed-and-verified Workflow run in an observation
 * list. Returns null (fail closed) unless: a `tool: "Workflow"` row carries a
 * parseable script with a name, AND a verify-exit-0 row follows it in the feed.
 * The trailing verify is the only success signal — the Workflow row records the
 * launch, never the result.
 */
export function workflowRunFromObservations(observations: DistillObservation[]): WorkflowRun | null {
  let wfIndex = -1;
  let meta: { name: string; description: string; phases: string[] } | null = null;
  for (let i = observations.length - 1; i >= 0; i -= 1) {
    if ((observations[i]!.tool ?? "") !== WORKFLOW_TOOL) continue;
    const parsed = parseWorkflowScript((observations[i]!.input_summary ?? "").toString());
    if (parsed) {
      wfIndex = i;
      meta = parsed;
      break;
    }
  }
  if (wfIndex === -1 || !meta) return null;
  const wfSession = session(observations[wfIndex]!);

  // The verify that proves the run must follow the Workflow row in the SAME session.
  // A verify from an unrelated later task (different session) does not count — the
  // run is asynchronous, so an interleaved verify could otherwise falsely prove it.
  const verifyCommand = verification(observations.slice(wfIndex + 1).filter(row => session(row) === wfSession));
  if (!verifyCommand) return null; // fail closed: no evidence the run's output landed

  return { name: meta.name, description: meta.description, phases: meta.phases, verifyCommand };
}

/**
 * Turn a verified Workflow run into a DRAFT instinct. The script's phase outline is
 * a real skeleton (not a placeholder n-gram), but the human still edits the body
 * before promoting. Reuses serializeDraft and the drafts/ ladder; the
 * `draft-workflow-` id prefix marks the source and stays filesystem-safe.
 */
export function draftFromWorkflowRun(run: WorkflowRun): DraftInstinct {
  // Cap the slug so a hostile/huge meta.name cannot produce a path that trips
  // ENAMETOOLONG on write; strip a trailing hyphen left by the cut.
  const slug = slugifyNgram([run.name]).slice(0, 120).replace(/-+$/, "") || "workflow";
  const phaseLine = run.phases.length > 0 ? run.phases.join(" → ") : "(phases not captured)";
  const lines = [
    `When this situation recurs, the workflow "${run.name}" handled it end to end and its output passed verification.`,
    "",
  ];
  if (run.description) lines.push(`Intent: ${run.description}`);
  lines.push(`Phases: ${phaseLine}`);
  lines.push(`Verified by: ${run.verifyCommand}`);
  lines.push(
    "",
    "Replace this with the concrete steps, preconditions, and gotchas before promoting —",
    "the phase outline is the skeleton, not the full recipe.",
  );
  return {
    id: `draft-workflow-${slug}`,
    trigger: `Auto-detected from a verified workflow run: ${run.name}${run.description ? ` — ${run.description}` : ""}`,
    body: lines.join("\n"),
    confidence: DRAFT_CONFIDENCE,
    domain: "workflow",
    ngram: run.phases.length > 0 ? run.phases : [run.name],
    occurrences: 1,
    sessions: 1,
    outcome: "workflow-verified",
  };
}
