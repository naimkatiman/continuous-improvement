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

const evidence = [];
for (const rows of sessions.values()) {
  const run = extractTrajectories(rows).at(-1);
  if (!run || run.observations.at(-1) !== rows.at(-1) || run.successReason !== "verify-exit-0") continue;
  const steps = [];
  for (const row of run.observations) {
    if (row.tool !== "Bash" && resolveInboundTool(row.tool)?.kind !== "shell") continue;
    if (row.event === "tool_start" || row.event === "PreToolUse") continue;
    const git = /^git\s+(status|branch|diff|fetch|worktree|stash|rev-parse|add|commit|push|ls-remote)(?:\s|$)/.exec(row.input_summary);
    if (!git) continue;
    const outcome = Number.isInteger(row.exit_code) ? (row.exit_code === 0 ? "ok" : "failed") : "unknown";
    steps.push("git " + git[1] + " (" + outcome + ")");
  }
  if (steps.length) evidence.push(steps.slice(-40));
}
console.log(JSON.stringify(evidence.slice(-30)));
