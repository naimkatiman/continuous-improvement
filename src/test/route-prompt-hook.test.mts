import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
// __dirname resolves to <repo>/test/ at runtime. Hook lives under <repo>/hooks/.
const HOOK_PATH = join(__dirname, "..", "hooks", "route-prompt.mjs");

// The router is opt-in: every case that expects routing sets this.
const ON: NodeJS.ProcessEnv = { CI_ROUTE_PROMPT: "1" };

const MATCHING_PROMPT = "Give me a step-by-step plan before any code changes.";

interface HookResult {
  status: number | null;
  stdout: string;
  stderr: string;
}

interface HookOutput {
  hookSpecificOutput: {
    hookEventName: "UserPromptSubmit";
    additionalContext: string;
  };
}

function buildIsolatedEnv(home: string): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env };
  delete env.HOME;
  delete env.USERPROFILE;
  delete env.CI_ROUTE_PROMPT;
  delete env.CI_ROUTE_PROMPT_DISABLE;
  env.HOME = home;
  env.USERPROFILE = home;
  return env;
}

function runHook(
  payload: unknown,
  home: string,
  extraEnv: NodeJS.ProcessEnv = {},
): HookResult {
  const input = typeof payload === "string" ? payload : JSON.stringify(payload);
  const result = spawnSync(process.execPath, [HOOK_PATH], {
    input,
    env: { ...buildIsolatedEnv(home), ...extraEnv },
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

describe("route-prompt hook", () => {
  let home: string;

  before(() => {
    home = mkdtempSync(join(tmpdir(), "ci-route-prompt-"));
  });

  after(() => {
    rmSync(home, { recursive: true, force: true });
  });

  it("emits empty stdout for malformed JSON stdin", () => {
    const r = runHook("not json", home, ON);
    assert.equal(r.status, 0);
    assert.equal(r.stdout, "");
  });

  it("emits empty stdout when prompt is missing", () => {
    const r = runHook({ session_id: "x" }, home, ON);
    assert.equal(r.status, 0);
    assert.equal(r.stdout, "");
  });

  it("emits empty stdout when prompt does not match any row", () => {
    const r = runHook(
      { prompt: "hello world, just saying hi today" },
      home,
      ON,
    );
    assert.equal(r.status, 0);
    assert.equal(r.stdout, "");
  });

  it("matches a TDD prompt to tdd-workflow", () => {
    const r = runHook(
      { prompt: "Can you write a failing test for the auth module?" },
      home,
      ON,
    );
    assert.equal(r.status, 0);
    const parsed = JSON.parse(r.stdout) as HookOutput;
    assert.equal(parsed.hookSpecificOutput.hookEventName, "UserPromptSubmit");
    assert.match(parsed.hookSpecificOutput.additionalContext, /tdd-workflow/);
    assert.doesNotMatch(parsed.hookSpecificOutput.additionalContext, /\/tdd-workflow/);
    assert.match(parsed.hookSpecificOutput.additionalContext, /available/);
    assert.match(parsed.hookSpecificOutput.additionalContext, /already|repeat/i);
    assert.match(
      parsed.hookSpecificOutput.additionalContext,
      /system-reminder/,
    );
  });

  it("matches a verify prompt to verification-loop", () => {
    const r = runHook(
      { prompt: "Please verify the build before declaring it done." },
      home,
      ON,
    );
    assert.equal(r.status, 0);
    const parsed = JSON.parse(r.stdout) as HookOutput;
    assert.match(
      parsed.hookSpecificOutput.additionalContext,
      /verification-loop/,
    );
  });

  it("matches a plan prompt to intent-driven-development", () => {
    const r = runHook({ prompt: MATCHING_PROMPT }, home, ON);
    assert.equal(r.status, 0);
    const parsed = JSON.parse(r.stdout) as HookOutput;
    assert.match(
      parsed.hookSpecificOutput.additionalContext,
      /intent-driven-development/,
    );
  });

  it("routes a defensive review of a specific change to audit and leaves broader security questions alone", () => {
    const r = runHook(
      { prompt: "Do a security review of this pull request." },
      home,
      ON,
    );
    assert.equal(r.status, 0);
    const parsed = JSON.parse(r.stdout) as HookOutput;
    assert.match(
      parsed.hookSpecificOutput.additionalContext,
      /audit/,
    );
    assert.equal(runHook({ prompt: "What is a threat model?" }, home, ON).stdout, "");
  });

  it("matches a review of code changes to the bundled audit skill", () => {
    const r = runHook(
      { prompt: "Please review my code on the latest diff." },
      home,
      ON,
    );
    assert.equal(r.status, 0);
    const parsed = JSON.parse(r.stdout) as HookOutput;
    assert.match(parsed.hookSpecificOutput.additionalContext, /audit/);
  });

  it("recommends handoff at a session transition and ignores casual mentions", () => {
    const result = runHook({ prompt: "Write a handoff note for the next session." }, home, ON);
    assert.match((JSON.parse(result.stdout) as HookOutput).hookSpecificOutput.additionalContext, /handoff/);
    for (const prompt of [
      "How is your day?", "What is a handoff?", "What does planning mean?", "What is a test plan?",
      "Do not write a handoff note; I only want the time.",
      "What does it mean to write a failing test?",
      "Please don't verify the build yet.",
      "Skip skill tips; write a handoff note.",
    ]) {
      assert.equal(runHook({ prompt }, home, ON).stdout, "", prompt);
    }
    const separate = runHook({ prompt: "Don't write a failing test; please verify the build." }, home, ON);
    assert.match((JSON.parse(separate.stdout) as HookOutput).hookSpecificOutput.additionalContext, /verification-loop/);
  });

  it("keeps every shipped default route tied to a bundled skill", () => {
    const plugin = join(__dirname, "..", "plugins", "continuous-improvement");
    const table = JSON.parse(readFileSync(join(plugin, "hooks", "route-table.json"), "utf8")) as {
      rows: Array<{ skill: string }>;
    };
    assert.ok(table.rows.length > 0);
    for (const row of table.rows) assert.ok(existsSync(join(plugin, "skills", row.skill, "SKILL.md")), row.skill);
  });

  it("first match wins — TDD pattern beats verify pattern in the same prompt", () => {
    // TDD row comes before verify row; both could match this phrasing.
    const state = join(home, "first-match");
    const r = runHook(
      { prompt: "Write a failing test and then verify it passes for my private-project-note." },
      home,
      { ...ON, CI_INSTINCTS_HOME: state },
    );
    assert.equal(r.status, 0);
    const parsed = JSON.parse(r.stdout) as HookOutput;
    assert.match(parsed.hookSpecificOutput.additionalContext, /tdd-workflow/);
    assert.doesNotMatch(
      parsed.hookSpecificOutput.additionalContext,
      /verification-loop/,
    );
    const [project] = readdirSync(state);
    const log = readFileSync(join(state, project, "route-prompt.jsonl"), "utf8").trim();
    assert.equal(JSON.parse(log).skill, "tdd-workflow");
    assert.doesNotMatch(log, /private-project-note/);
  });

  it("emits nothing for a matching prompt when CI_ROUTE_PROMPT_DISABLE=1", () => {
    const r = runHook(
      { prompt: "Give me a step-by-step plan, then write a failing test." },
      home,
      { ...ON, CI_ROUTE_PROMPT_DISABLE: "1" },
    );
    assert.equal(r.status, 0);
    assert.equal(r.stdout, "");
  });

  it("still routes when CI_ROUTE_PROMPT_DISABLE is set to any value other than 1 or true", () => {
    const r = runHook(
      { prompt: MATCHING_PROMPT },
      home,
      { ...ON, CI_ROUTE_PROMPT_DISABLE: "0" },
    );
    assert.equal(r.status, 0);
    const parsed = JSON.parse(r.stdout) as HookOutput;
    assert.match(
      parsed.hookSpecificOutput.additionalContext,
      /intent-driven-development/,
    );
  });
});

describe("route-prompt hook is opt-in", () => {
  it("emits nothing and writes no telemetry for a matching prompt when CI_ROUTE_PROMPT is unset", () => {
    const home = mkdtempSync(join(tmpdir(), "ci-route-prompt-off-"));
    try {
      const r = runHook({ prompt: MATCHING_PROMPT }, home);
      assert.equal(r.status, 0);
      assert.equal(r.stdout, "");
      assert.equal(existsSync(join(home, ".claude")), false);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  for (const value of ["0", "off", "false", "no", "enabled", ""]) {
    it(`emits nothing when CI_ROUTE_PROMPT=${JSON.stringify(value)}`, () => {
      const home = mkdtempSync(join(tmpdir(), "ci-route-prompt-off-"));
      try {
        const r = runHook({ prompt: MATCHING_PROMPT }, home, {
          CI_ROUTE_PROMPT: value,
        });
        assert.equal(r.status, 0);
        assert.equal(r.stdout, "");
      } finally {
        rmSync(home, { recursive: true, force: true });
      }
    });
  }

  for (const value of ["1", "on", "true", "yes", "ON", " Yes ", "TRUE"]) {
    it(`routes when CI_ROUTE_PROMPT=${JSON.stringify(value)}`, () => {
      const home = mkdtempSync(join(tmpdir(), "ci-route-prompt-on-"));
      try {
        const r = runHook({ prompt: MATCHING_PROMPT }, home, {
          CI_ROUTE_PROMPT: value,
        });
        assert.equal(r.status, 0);
        const parsed = JSON.parse(r.stdout) as HookOutput;
        assert.match(
          parsed.hookSpecificOutput.additionalContext,
          /intent-driven-development/,
        );
      } finally {
        rmSync(home, { recursive: true, force: true });
      }
    });
  }

  for (const disable of ["1", "true"]) {
    it(`CI_ROUTE_PROMPT_DISABLE=${disable} wins over CI_ROUTE_PROMPT=on`, () => {
      const home = mkdtempSync(join(tmpdir(), "ci-route-prompt-both-"));
      try {
        const r = runHook({ prompt: MATCHING_PROMPT }, home, {
          CI_ROUTE_PROMPT: "on",
          CI_ROUTE_PROMPT_DISABLE: disable,
        });
        assert.equal(r.status, 0);
        assert.equal(r.stdout, "");
        assert.equal(existsSync(join(home, ".claude")), false);
      } finally {
        rmSync(home, { recursive: true, force: true });
      }
    });
  }
});
