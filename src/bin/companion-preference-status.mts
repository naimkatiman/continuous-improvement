#!/usr/bin/env node
/**
 * /companion-preference status — read & aggregate hook telemetry.
 *
 * Reads <instincts root>/<project-hash>/companion-preference.jsonl (the root
 * and project resolve as the companion-preference hook resolves them, through
 * lib/agent-paths.mjs)
 * (or an explicit path via --path), groups events by ci_skill within the
 * configured window (default 7 days), and prints a summary report with
 * per-skill totals, action breakdown, and companion_installed%.
 *
 * Usage:
 *   node bin/companion-preference-status.mjs              # last 7 days, human
 *   node bin/companion-preference-status.mjs --days 30    # 30-day window
 *   node bin/companion-preference-status.mjs --all        # whole file, no window
 *   node bin/companion-preference-status.mjs --json       # machine-readable JSON
 *   node bin/companion-preference-status.mjs --path <p>   # override JSONL path
 *
 * Exit codes:
 *   0 — report rendered (including the "no telemetry recorded yet" case)
 *   1 — argument parse error or unexpected runtime failure
 */

import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { resolveInstinctsRoot, resolveProjectRoot } from "../lib/agent-paths.mjs";
import { hashProjectRoot } from "../lib/gateguard-state.mjs";
import { join } from "node:path";
import { argv, exit, stdout } from "node:process";

interface TelemetryLine {
  ts: string;
  hook: string;
  mode: "ci-first" | "companions-first" | "strict-companions";
  action: "observation" | "advisory" | "block" | "block-not-installed";
  ci_skill: string;
  companion: string;
  plugin: string;
  companion_installed: boolean;
}

interface SkillStats {
  total: number;
  actions: Record<string, number>;
  installed_pct: number | null;
}

interface JsonReport {
  file: string;
  window_days: number | null;
  since: string | null;
  total_events: number;
  parse_errors: number;
  by_skill: Record<string, SkillStats>;
  by_mode: Record<string, number>;
}

interface Args {
  days: number | null;
  all: boolean;
  json: boolean;
  path: string | null;
}

const ACTIONS: ReadonlyArray<TelemetryLine["action"]> = [
  "observation",
  "advisory",
  "block",
  "block-not-installed",
];

function parseArgs(args: string[]): Args {
  const out: Args = { days: 7, all: false, json: false, path: null };
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (a === "--days") {
      const v = Number(args[++i]);
      if (!Number.isFinite(v) || v <= 0) {
        process.stderr.write(`--days requires a positive integer (got ${args[i]})\n`);
        exit(1);
      }
      out.days = v;
    } else if (a === "--all") {
      out.all = true;
      out.days = null;
    } else if (a === "--json") {
      out.json = true;
    } else if (a === "--path") {
      out.path = args[++i] ?? null;
      if (!out.path) {
        process.stderr.write(`--path requires a value\n`);
        exit(1);
      }
    } else if (a === "--help" || a === "-h") {
      printHelp();
      exit(0);
    } else if (a !== undefined) {
      process.stderr.write(`unknown argument: ${a}\n`);
      exit(1);
    }
  }
  return out;
}

function printHelp(): void {
  stdout.write(
    [
      "Usage: companion-preference-status [options]",
      "",
      "Options:",
      "  --days N       Only count events from the last N days (default 7)",
      "  --all          Ignore the window; count every row in the file",
      "  --json         Emit a machine-readable JSON report",
      "  --path <file>  Override the default JSONL path (testing)",
      "  -h, --help     Print this help",
      "",
    ].join("\n"),
  );
}

// The file hooks/companion-preference.mjs writes: the same home rule, and the
// shared root and project resolver. The CLI gets no hook payload, so the
// project comes from a project env var or the git toplevel of the cwd.
function defaultJsonlPath(): string {
  const home = process.env.HOME ?? process.env.USERPROFILE ?? homedir();
  const hash = hashProjectRoot(resolveProjectRoot());
  return join(resolveInstinctsRoot(home), hash, "companion-preference.jsonl");
}

function parseJsonl(raw: string): { rows: TelemetryLine[]; parseErrors: number } {
  const rows: TelemetryLine[] = [];
  let parseErrors = 0;
  for (const line of raw.split(/\r?\n/)) {
    if (line.trim().length === 0) continue;
    try {
      rows.push(JSON.parse(line) as TelemetryLine);
    } catch {
      parseErrors += 1;
    }
  }
  return { rows, parseErrors };
}

function aggregate(
  rows: TelemetryLine[],
): { bySkill: Record<string, SkillStats>; byMode: Record<string, number> } {
  const bySkill: Record<string, SkillStats> = {};
  const byMode: Record<string, number> = {};
  const installedYes: Record<string, number> = {};
  for (const row of rows) {
    const stats = (bySkill[row.ci_skill] ??= {
      total: 0,
      actions: {},
      installed_pct: null,
    });
    stats.total += 1;
    stats.actions[row.action] = (stats.actions[row.action] ?? 0) + 1;
    if (row.companion_installed) {
      installedYes[row.ci_skill] = (installedYes[row.ci_skill] ?? 0) + 1;
    }
    byMode[row.mode] = (byMode[row.mode] ?? 0) + 1;
  }
  for (const [skill, stats] of Object.entries(bySkill)) {
    stats.installed_pct =
      stats.total > 0
        ? Math.round(((installedYes[skill] ?? 0) * 100) / stats.total)
        : null;
  }
  return { bySkill, byMode };
}

function pad(s: string, width: number): string {
  return s.length >= width ? s : s + " ".repeat(width - s.length);
}

function rpad(n: number | string, width: number): string {
  const s = String(n);
  return s.length >= width ? s : " ".repeat(width - s.length) + s;
}

function formatHuman(report: JsonReport): string {
  const lines: string[] = [];
  const windowLabel = report.window_days === null ? "all-time" : `last ${report.window_days} days`;
  lines.push(`Companion-preference telemetry — ${windowLabel}`);
  lines.push(`File:   ${report.file}`);
  if (report.since) lines.push(`Window: ${report.since} to ${new Date().toISOString()}`);
  lines.push("");
  if (report.total_events === 0) {
    lines.push("No events in window.");
  } else {
    const skillWidth = Math.max(
      8,
      ...Object.keys(report.by_skill).map((k) => k.length),
    );
    const header =
      pad("ci_skill", skillWidth) +
      "  " +
      ["total", "observation", "advisory", "block", "block-not-installed", "installed%"]
        .map((h) => rpad(h, h.length))
        .join("  ");
    lines.push(header);
    for (const [skill, stats] of Object.entries(report.by_skill).sort(
      (a, b) => b[1].total - a[1].total,
    )) {
      const cells = [
        rpad(stats.total, "total".length),
        rpad(stats.actions.observation ?? 0, "observation".length),
        rpad(stats.actions.advisory ?? 0, "advisory".length),
        rpad(stats.actions.block ?? 0, "block".length),
        rpad(stats.actions["block-not-installed"] ?? 0, "block-not-installed".length),
        rpad(
          stats.installed_pct === null ? "—" : `${stats.installed_pct}`,
          "installed%".length,
        ),
      ].join("  ");
      lines.push(pad(skill, skillWidth) + "  " + cells);
    }
  }
  lines.push("");
  const modeEntries = Object.entries(report.by_mode);
  if (modeEntries.length > 0) {
    lines.push(`Mode totals: ${modeEntries.map(([k, v]) => `${k} ${v}`).join(", ")}`);
  }
  lines.push(`Total events: ${report.total_events}`);
  if (report.parse_errors > 0) lines.push(`Parse errors (skipped): ${report.parse_errors}`);
  return lines.join("\n") + "\n";
}

export function runCompanionPreference(argv: string[]): void {
  const args = parseArgs(argv);
  const filePath = args.path ?? defaultJsonlPath();
  if (!existsSync(filePath)) {
    stdout.write(
      `Companion-preference telemetry: no telemetry recorded yet at ${filePath}\n`,
    );
    return;
  }
  const raw = readFileSync(filePath, "utf8");
  const { rows, parseErrors } = parseJsonl(raw);
  const cutoff =
    args.all || args.days === null
      ? null
      : new Date(Date.now() - args.days * 24 * 3600 * 1000).toISOString();
  const filtered = cutoff === null ? rows : rows.filter((r) => r.ts >= cutoff);
  const { bySkill, byMode } = aggregate(filtered);
  const report: JsonReport = {
    file: filePath,
    window_days: args.all ? null : args.days,
    since: cutoff,
    total_events: filtered.length,
    parse_errors: parseErrors,
    by_skill: bySkill,
    by_mode: byMode,
  };
  if (args.json) {
    stdout.write(JSON.stringify(report, null, 2) + "\n");
  } else {
    stdout.write(formatHuman(report));
  }
}

const invokedDirectly = argv[1]?.endsWith("companion-preference-status.mjs");
if (invokedDirectly) {
  runCompanionPreference(argv.slice(2));
}

export {
  ACTIONS,
  aggregate,
  parseArgs,
  parseJsonl,
  type Args,
  type JsonReport,
  type SkillStats,
  type TelemetryLine,
};
