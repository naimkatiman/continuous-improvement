// Input is a local, project-specific selection of reconcile sessions.
// Emit only fixed labels. Never forward identifiers, paths, arguments or output.
import { readFileSync } from "node:fs";
import { resolveInboundTool } from "../../lib/agent-profiles.mjs";
import { extractTrajectories } from "../../lib/skill-distill.mjs";

const sessions = new Map();
let project;
for (const line of readFileSync(0, "utf8").split("\n")) {
  if (!line.trim()) continue;
  let row;
  try {
    row = JSON.parse(line);
  } catch {
    throw new Error("Invalid observation JSONL");
  }
  if (typeof row?.project_id !== "string" || !row.project_id.trim()) {
    throw new Error("Missing project_id. Select observations from one project.");
  }
  project ??= row.project_id;
  if (project !== row.project_id) throw new Error("Mixed projects. Run separately for each project.");
  const id = row.session || row.session_id;
  if (typeof id !== "string" || !id) throw new Error("Missing session identifier");
  const key = JSON.stringify([row.agent || "claude", id]);
  if (!sessions.has(key)) sessions.set(key, []);
  sessions.get(key).push(row);
}

const CLAUDE_SHELL_TOOLS = new Set(["Bash", "PowerShell", "Monitor"]);
const GIT_SUBCOMMANDS = new Set([
  "status", "branch", "diff", "fetch", "worktree", "stash", "rev-parse", "add", "commit", "push", "ls-remote",
]);
const GIT_VALUE_FLAGS = new Set(["-C", "-c", "--git-dir", "--work-tree", "--namespace", "--config-env"]);

function shellCommand(tool, inputSummary) {
  const raw = String(inputSummary ?? "").trim();
  if (tool !== "PowerShell" || !raw.startsWith("{")) return raw;
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed?.command === "string") return parsed.command.trim();
  } catch {
    const match = raw.match(/"command"\s*:\s*"((?:[^"\\]|\\.)*)/);
    if (match) {
      try {
        return JSON.parse(`"${match[1]}"`).trim();
      } catch {
        return match[1].replace(/\\n/g, "\n").replace(/\\"/g, '"').trim();
      }
    }
  }
  return raw;
}

function splitSegments(command) {
  const segments = [];
  let start = 0;
  let quote = null;
  for (let i = 0; i < command.length; i += 1) {
    const ch = command[i];
    if (quote) {
      if (ch === "\\" && quote === '"' && i + 1 < command.length) i += 1;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      continue;
    }
    if (ch === "\n" || ch === ";" || ch === "|" || (ch === "&" && command[i + 1] === "&")) {
      const seg = command.slice(start, i).trim();
      if (seg) segments.push(seg);
      if ((ch === "|" && command[i + 1] === "|") || (ch === "&" && command[i + 1] === "&")) i += 1;
      start = i + 1;
    }
  }
  const tail = command.slice(start).trim();
  if (tail) segments.push(tail);
  return segments;
}

function gitSubcommands(command) {
  const found = [];
  for (const seg of splitSegments(command)) {
    const tokens = [];
    const re = /"([^"\\]*(?:\\.[^"\\]*)*)"|'([^']*)'|(\S+)/g;
    let m;
    while ((m = re.exec(seg)) !== null) tokens.push(m[1] ?? m[2] ?? m[3] ?? "");
    let i = 0;
    while (i < tokens.length && (tokens[i] === "&" || /^[A-Za-z_][A-Za-z0-9_]*=/.test(tokens[i]))) i += 1;
    const prog = (tokens[i] ?? "").split(/[\\/]/).pop().toLowerCase().replace(/\.exe$/, "");
    if (prog !== "git") continue;
    i += 1;
    while (i < tokens.length && tokens[i].startsWith("-")) {
      i += GIT_VALUE_FLAGS.has(tokens[i]) ? 2 : 1;
    }
    const sub = tokens[i];
    if (sub && GIT_SUBCOMMANDS.has(sub)) found.push(sub);
  }
  return found;
}

const evidence = [];
for (const rows of sessions.values()) {
  const run = extractTrajectories(rows).at(-1);
  if (!run || run.observations.at(-1) !== rows.at(-1) || run.successReason !== "verify-exit-0") continue;
  const steps = [];
  for (const row of run.observations) {
    if (!CLAUDE_SHELL_TOOLS.has(row.tool) && resolveInboundTool(row.tool)?.kind !== "shell") continue;
    if (row.event === "tool_start" || row.event === "PreToolUse") continue;
    const cmd = shellCommand(row.tool, row.input_summary);
    const outcome = Number.isInteger(row.exit_code) ? (row.exit_code === 0 ? "ok" : "failed") : "unknown";
    for (const sub of gitSubcommands(cmd)) {
      steps.push("git " + sub + " (" + outcome + ")");
    }
  }
  if (steps.length) evidence.push(steps.slice(-40));
}
console.log(JSON.stringify(evidence.slice(-30)));
