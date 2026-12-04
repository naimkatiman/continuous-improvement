import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, it } from "node:test";
import { fileURLToPath } from "node:url";
import { PROJECT_DIR_ENV } from "../lib/agent-paths.mjs";
import { getToolDefinitions, PACKAGE_NAME, VERSION } from "../lib/plugin-metadata.mjs";
const root = fileURLToPath(new URL("../", import.meta.url));
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const cli = join(root, pkg.bin[PACKAGE_NAME]);
let fixture, project, home;
beforeEach(() => {
    fixture = mkdtempSync(join(tmpdir(), "ci-agent-cli-"));
    project = join(fixture, "project");
    home = join(fixture, "home");
    mkdirSync(project);
    mkdirSync(home);
});
afterEach(() => rmSync(fixture, { recursive: true, force: true }));
function run(args, input = "") {
    const env = { ...process.env, HOME: home, USERPROFILE: home, CI_INSTINCTS_HOME: join(home, "state") };
    for (const key of PROJECT_DIR_ENV)
        delete env[key];
    const result = spawnSync(process.execPath, [cli, ...args], {
        cwd: project, env, input, encoding: "utf8", timeout: 15_000,
    });
    assert.ifError(result.error);
    return result;
}
it("describes mode-specific tools and readable package skills as one JSON document", () => {
    for (const mode of ["beginner", "expert"]) {
        const args = mode === "beginner" ? [] : ["--mode", "expert"];
        const result = run(["describe", "--json", ...args]);
        assert.equal(result.status, 0, result.stderr);
        const manifest = JSON.parse(result.stdout);
        assert.equal(manifest.schemaVersion, 1);
        assert.equal(manifest.name, PACKAGE_NAME);
        assert.equal(manifest.version, VERSION);
        assert.equal(manifest.transport, "stdio");
        assert.equal(manifest.mode, mode);
        assert.deepEqual(manifest.tools, getToolDefinitions(mode));
        assert.ok(manifest.skills.some((s) => s.name === "handoff" && s.uri && s.description));
    }
    assert.deepEqual(readdirSync(project), []);
    assert.deepEqual(readdirSync(home), []);
});
it("serves only JSON-RPC on the package MCP entrypoint through EOF", () => {
    execFileSync("git", ["init", "-q"], { cwd: project });
    const description = run(["describe"]);
    assert.equal(description.status, 0, description.stderr);
    const handoff = JSON.parse(description.stdout).skills.find((s) => s.name === "handoff");
    const requests = [
        { id: 1, method: "initialize", params: { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "test", version: "1" } } },
        { method: "notifications/initialized" },
        { id: 2, method: "tools/list" },
        { id: 3, method: "resources/list" },
        { id: 4, method: "resources/read", params: { uri: handoff.uri } },
        { id: 5, method: "tools/call", params: { name: "ci_status", arguments: {} } },
    ].map((message) => JSON.stringify({ jsonrpc: "2.0", ...message })).join("\n") + "\n";
    for (const mode of ["beginner", "expert"]) {
        const args = mode === "beginner" ? ["mcp"] : ["mcp", "--mode", mode];
        const result = run(args, requests);
        assert.equal(result.status, 0, result.stderr);
        const replies = result.stdout.trim().split("\n").map((line) => JSON.parse(line));
        assert.deepEqual(replies.map((r) => r.id), [1, 2, 3, 4, 5]);
        assert.deepEqual(replies[0].result.serverInfo, { name: PACKAGE_NAME, version: VERSION });
        assert.deepEqual(replies[1].result.tools, getToolDefinitions(mode));
        assert.ok(replies[2].result.resources.some((s) => s.uri === handoff.uri));
        assert.equal(replies[3].result.contents[0].uri, handoff.uri);
        assert.match(replies[3].result.contents[0].text, /handoff/i);
        assert.match(replies[4].result.content[0].text, /continuous-improvement Status/);
        assert.match(replies[4].result.content[0].text, /\*\*Project:\*\* project\b/);
        assert.ok(!replies[4].result.isError);
    }
    assert.deepEqual(readdirSync(project), [".git"]);
    assert.deepEqual(readdirSync(home), []);
});
it("returns usage without starting the server and rejects unsupported agent command flags", () => {
    const help = run(["mcp", "--help"]);
    assert.equal(help.status, 0, help.stderr);
    assert.match(help.stdout, /mcp.*--mode/);
    assert.doesNotMatch(help.stderr, /server.*started/i);
    for (const args of [["describe", "--mode", "typo"], ["mcp", "--json"], ["mcp", "--mode"], ["describe", "--uninstall"]]) {
        const result = run(args);
        assert.notEqual(result.status, 0, args.join(" "));
        assert.equal(result.stdout, "");
        assert.ok(result.stderr.trim());
    }
    assert.deepEqual(readdirSync(project), []);
    assert.deepEqual(readdirSync(home), []);
});
