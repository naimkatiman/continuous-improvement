import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir, platform, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, before, beforeEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
// __dirname resolves to <repo>/test/ at runtime (compiled .mjs lives under
// test/ per tsconfig outDir). Hook lives under <repo>/hooks/.
const HOOK_PATH = join(__dirname, "..", "hooks", "three-section-close.mjs");

const REQUIRED_HEADINGS = [
  "What has been done",
  "What is next",
  "Recommendation",
];

interface TelemetryEntry {
  ts: string;
  hook: string;
  action: "pass" | "block" | "skip-short";
  textLength: number;
  missing: string[];
  durationMs: number;
}

function projectHashFor(transcriptPath: string): string {
  const dir = dirname(transcriptPath);
  let normalized = dir.split("\\").join("/");
  if (platform() === "win32") normalized = normalized.toLowerCase();
  return createHash("sha256").update(normalized).digest("hex").slice(0, 12);
}

function writeAssistantTranscript(path: string, text: string): void {
  const line = JSON.stringify({
    type: "assistant",
    message: { content: [{ type: "text", text }] },
  });
  writeFileSync(path, `${line}\n`);
}

function buildIsolatedEnv(home: string): NodeJS.ProcessEnv {
  // Strip the real HOME/USERPROFILE so the hook only sees our temp dir.
  // Process.env spread loses the inheritance, so we re-add PATH explicitly.
  const env: NodeJS.ProcessEnv = { ...process.env };
  delete env.HOME;
  delete env.USERPROFILE;
  env.HOME = home;
  // Windows resolves homedir from USERPROFILE; set it too so platform code
  // paths agree regardless of which is consulted first.
  env.USERPROFILE = home;
  // The hook is opt-in: enable it so these cases exercise the rule. Strip the
  // operator opt-out flag so enforcement tests aren't silently disabled when
  // the developer happens to have CLAUDE_THREE_SECTION_CLOSE_DISABLED=1 in
  // their shell. Tests that exercise either switch override it after calling
  // this helper.
  env.CLAUDE_THREE_SECTION_CLOSE = "1";
  delete env.CLAUDE_THREE_SECTION_CLOSE_DISABLED;
  return env;
}

const LONG_BODY_WITHOUT_SECTIONS =
  "Long technical narrative without the required close. ".repeat(20);

function runHook(
  payload: string,
  env: NodeJS.ProcessEnv,
): { status: number | null; stdout: string; stderr: string } {
  const result = spawnSync(process.execPath, [HOOK_PATH], {
    input: payload,
    env,
    encoding: "utf8",
    timeout: 5000,
  });
  if (result.error) throw result.error;
  return {
    status: result.status,
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? "",
  };
}

function readTelemetryLines(home: string, transcriptPath: string): TelemetryEntry[] {
  const file = join(
    home,
    ".claude",
    "hook-telemetry",
    `${projectHashFor(transcriptPath)}.jsonl`,
  );
  if (!existsSync(file)) return [];
  const raw = readFileSync(file, "utf8");
  return raw
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
    .map((line) => JSON.parse(line) as TelemetryEntry);
}

// Snapshot the real ~/.claude/hook-telemetry/ directory so tests can prove
// they did not leak telemetry into the developer's actual home dir while
// HOME/USERPROFILE were manipulated. Returns a Set of file basenames; an
// empty Set is returned if the directory does not exist.
function snapshotRealTelemetryDir(): Set<string> {
  const dir = join(homedir(), ".claude", "hook-telemetry");
  if (!existsSync(dir)) return new Set();
  return new Set(readdirSync(dir));
}

function assertNoRealTelemetryLeak(before: Set<string>, label: string): void {
  const after = snapshotRealTelemetryDir();
  const newFiles: string[] = [];
  for (const f of after) {
    if (!before.has(f)) newFiles.push(f);
  }
  assert.deepEqual(
    newFiles,
    [],
    `${label}: hook leaked telemetry into real ~/.claude/hook-telemetry/: ${newFiles.join(", ")}`,
  );
}

describe("three-section-close.mjs telemetry", () => {
  let rootTemp = "";

  before(() => {
    rootTemp = mkdtempSync(join(tmpdir(), "three-sec-root-"));
  });

  after(() => {
    rmSync(rootTemp, { recursive: true, force: true });
  });

  // Each test gets its own HOME so telemetry writes can't leak between cases.
  let home = "";
  let transcriptDir = "";

  beforeEach(() => {
    home = mkdtempSync(join(rootTemp, "home-"));
    transcriptDir = mkdtempSync(join(rootTemp, "transcripts-"));
  });

  it("records a pass entry for a compliant long reply", () => {
    const transcript = join(transcriptDir, "pass.jsonl");
    const body = [
      "Lots of substantive work prose. ".repeat(20),
      "## What has been done",
      "- changed things",
      "## What is next",
      "1. a\n2. b\n3. c\n4. d\n5. e",
      "## Recommendation",
      "1. ship it",
    ].join("\n\n");
    writeAssistantTranscript(transcript, body);

    const env = buildIsolatedEnv(home);
    const result = runHook(JSON.stringify({ transcript_path: transcript }), env);

    assert.equal(result.status, 0, "hook should exit 0");
    assert.equal(result.stdout, "", "no stdout on pass path");

    const entries = readTelemetryLines(home, transcript);
    assert.equal(entries.length, 1, "exactly one telemetry line written");
    const [entry] = entries;
    assert.equal(entry.hook, "three-section-close");
    assert.equal(entry.action, "pass");
    assert.deepEqual(entry.missing, [], "missing array empty on pass");
    assert.ok(entry.textLength >= 600, "textLength gates above threshold");
    assert.equal(typeof entry.durationMs, "number");
    assert.ok(!Number.isNaN(Date.parse(entry.ts)), "ts is ISO timestamp");
  });

  it("records a block entry naming the absent heading(s)", () => {
    const transcript = join(transcriptDir, "block.jsonl");
    // ≥ 600 chars but missing all three sections.
    const body = "Long technical narrative without the required close. ".repeat(20);
    writeAssistantTranscript(transcript, body);

    const env = buildIsolatedEnv(home);
    const result = runHook(JSON.stringify({ transcript_path: transcript }), env);

    assert.equal(result.status, 0, "hook still exits 0; block goes via stdout");
    const parsed = JSON.parse(result.stdout) as { decision?: string; reason?: string };
    assert.equal(parsed.decision, "block");
    for (const heading of REQUIRED_HEADINGS) {
      assert.match(parsed.reason ?? "", new RegExp(heading));
    }

    const entries = readTelemetryLines(home, transcript);
    assert.equal(entries.length, 1, "exactly one telemetry line written");
    const [entry] = entries;
    assert.equal(entry.action, "block");
    assert.deepEqual(entry.missing, REQUIRED_HEADINGS, "missing lists every absent heading");
    assert.ok(entry.textLength >= 600);
  });

  it("does nothing by default when CLAUDE_THREE_SECTION_CLOSE is unset (no block, no telemetry)", () => {
    const transcript = join(transcriptDir, "default-off.jsonl");
    writeAssistantTranscript(transcript, LONG_BODY_WITHOUT_SECTIONS);

    const env = buildIsolatedEnv(home);
    delete env.CLAUDE_THREE_SECTION_CLOSE;

    const result = runHook(JSON.stringify({ transcript_path: transcript }), env);

    assert.equal(result.status, 0);
    assert.equal(result.stdout, "", "a long reply with no headings passes by default");
    assert.equal(result.stderr, "");
    assert.equal(readTelemetryLines(home, transcript).length, 0, "no telemetry when off");
  });

  for (const value of ["0", "off", "false", "no", "enabled", ""]) {
    it(`stays off when CLAUDE_THREE_SECTION_CLOSE=${JSON.stringify(value)}`, () => {
      const transcript = join(transcriptDir, "not-enabled.jsonl");
      writeAssistantTranscript(transcript, LONG_BODY_WITHOUT_SECTIONS);

      const env = buildIsolatedEnv(home);
      env.CLAUDE_THREE_SECTION_CLOSE = value;

      const result = runHook(JSON.stringify({ transcript_path: transcript }), env);

      assert.equal(result.status, 0);
      assert.equal(result.stdout, "", `value ${JSON.stringify(value)} must not enable the hook`);
      assert.equal(readTelemetryLines(home, transcript).length, 0);
    });
  }

  for (const value of ["1", "on", "ON", "true", "True", "yes", " Yes "]) {
    it(`blocks when enabled with CLAUDE_THREE_SECTION_CLOSE=${JSON.stringify(value)}`, () => {
      const transcript = join(transcriptDir, "enabled.jsonl");
      writeAssistantTranscript(transcript, LONG_BODY_WITHOUT_SECTIONS);

      const env = buildIsolatedEnv(home);
      env.CLAUDE_THREE_SECTION_CLOSE = value;

      const result = runHook(JSON.stringify({ transcript_path: transcript }), env);

      assert.equal(result.status, 0);
      const parsed = JSON.parse(result.stdout) as { decision?: string };
      assert.equal(parsed.decision, "block");
    });
  }
});
