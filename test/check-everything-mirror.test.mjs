import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { checkMirrorPairs, discoverMirrorPairs, emptyBundles, } from "../bin/check-everything-mirror.mjs";
import { EXTRAS_BUNDLE } from "../lib/plugin-metadata.mjs";
const __dirname = fileURLToPath(new URL(".", import.meta.url));
const REPO_ROOT = join(__dirname, "..");
const CHECKER = join(REPO_ROOT, "bin", "check-everything-mirror.mjs");
const PLUGIN_ROOT_REL = "plugins/continuous-improvement";
function setupRepo() {
    const root = mkdtempSync(join(tmpdir(), "everything-mirror-test-"));
    mkdirSync(join(root, PLUGIN_ROOT_REL), { recursive: true });
    return root;
}
// Write a mirrored pair: same relative path under flat root and plugin root.
// Pass standaloneContent === null to omit the flat sibling (missing-flat case).
function writePair(root, relPath, pluginContent, standaloneContent) {
    const pluginPath = join(root, PLUGIN_ROOT_REL, relPath);
    mkdirSync(join(pluginPath, ".."), { recursive: true });
    writeFileSync(pluginPath, pluginContent);
    if (standaloneContent !== null) {
        const flatPath = join(root, relPath);
        mkdirSync(join(flatPath, ".."), { recursive: true });
        writeFileSync(flatPath, standaloneContent);
    }
}
// One matching command in the optional bundle. The command line checks every
// bundle in BUNDLES, so a synthetic repository is clean only when it has each.
function writeExtrasPair(root) {
    for (const base of [EXTRAS_BUNDLE.pluginRoot, EXTRAS_BUNDLE.sourceRoot]) {
        mkdirSync(join(root, base, "commands"), { recursive: true });
        writeFileSync(join(root, base, "commands", "side.md"), "side\n");
    }
}
describe("check-everything-mirror — unit", () => {
    it("returns no drifts when every mirrored file matches its flat sibling", () => {
        const root = setupRepo();
        try {
            writePair(root, "commands/foo.md", "foo body\n", "foo body\n");
            writePair(root, "instinct-packs/bar.json", '{"x":1}\n', '{"x":1}\n');
            writePair(root, "templates/baz/qux.md", "qux body\n", "qux body\n");
            const drifts = checkMirrorPairs(root);
            assert.equal(drifts.length, 0, `expected no drifts, got: ${JSON.stringify(drifts)}`);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("detects content drift between plugin and flat copy", () => {
        const root = setupRepo();
        try {
            writePair(root, "commands/foo.md", "foo body v2\n", "foo body v1\n");
            const drifts = checkMirrorPairs(root);
            assert.equal(drifts.length, 1);
            assert.equal(drifts[0].relPath, "commands/foo.md");
            assert.equal(drifts[0].reason, "content-drift");
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("detects missing flat sibling", () => {
        const root = setupRepo();
        try {
            writePair(root, "commands/foo.md", "foo body\n", null);
            const drifts = checkMirrorPairs(root);
            assert.equal(drifts.length, 1);
            assert.equal(drifts[0].relPath, "commands/foo.md");
            assert.equal(drifts[0].reason, "missing-flat");
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("excludes the allowlisted plugin-only files from comparison", () => {
        const root = setupRepo();
        try {
            // .claude-plugin/* and skills/ are skipped wholesale; README.md and
            // hooks/hooks.json are skipped by name. None of these need a flat sibling.
            mkdirSync(join(root, PLUGIN_ROOT_REL, ".claude-plugin"), {
                recursive: true,
            });
            writeFileSync(join(root, PLUGIN_ROOT_REL, ".claude-plugin", "plugin.json"), '{"name":"x"}\n');
            writeFileSync(join(root, PLUGIN_ROOT_REL, ".claude-plugin", "marketplace.json"), '{"name":"x"}\n');
            writeFileSync(join(root, PLUGIN_ROOT_REL, "README.md"), "plugin readme\n");
            mkdirSync(join(root, PLUGIN_ROOT_REL, "hooks"), { recursive: true });
            writeFileSync(join(root, PLUGIN_ROOT_REL, "hooks", "hooks.json"), "{}\n");
            mkdirSync(join(root, PLUGIN_ROOT_REL, "skills", "alpha"), {
                recursive: true,
            });
            writeFileSync(join(root, PLUGIN_ROOT_REL, "skills", "alpha", "SKILL.md"), "skill body\n");
            writeFileSync(join(root, PLUGIN_ROOT_REL, "skills", "README.md"), "skills readme\n");
            const pairs = discoverMirrorPairs(root);
            assert.equal(pairs.length, 0, `expected zero discovered pairs (all allowlisted), got: ${JSON.stringify(pairs.map((p) => p.relPath))}`);
            const drifts = checkMirrorPairs(root);
            assert.equal(drifts.length, 0);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("treats the generated .mcp.json as plugin-only", () => {
        const root = setupRepo();
        try {
            // The MCP registration is generated into the bundle. A flat sibling at
            // the repo root would be a project-scoped server config for this repo.
            writeFileSync(join(root, PLUGIN_ROOT_REL, ".mcp.json"), '{"mcpServers":{}}\n');
            assert.deepEqual(discoverMirrorPairs(root).map((pair) => pair.relPath), []);
            assert.deepEqual(checkMirrorPairs(root), []);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("returns empty list when plugin root is missing", () => {
        const root = mkdtempSync(join(tmpdir(), "everything-mirror-empty-"));
        try {
            const pairs = discoverMirrorPairs(root);
            assert.equal(pairs.length, 0);
            const drifts = checkMirrorPairs(root);
            assert.equal(drifts.length, 0);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
// The default bundle, and a second one whose own sources are under extras/.
const TWO_BUNDLES = [
    {
        name: "continuous-improvement",
        pluginRoot: PLUGIN_ROOT_REL,
        sourceRoot: ".",
        coreSkill: "SKILL.md",
    },
    { name: "side", pluginRoot: "plugins/side", sourceRoot: "extras", coreSkill: null },
];
function writeAt(root, rel, content) {
    const full = join(root, rel);
    mkdirSync(join(full, ".."), { recursive: true });
    writeFileSync(full, content);
}
function suffixOf(root, path) {
    return path.replace(/\\/g, "/").slice(root.replace(/\\/g, "/").length);
}
describe("check-everything-mirror — bundle list", () => {
    it("finds a second bundle's file under its source root, then at the repository root", () => {
        const root = setupRepo();
        try {
            writePair(root, "commands/foo.md", "foo body\n", "foo body\n");
            writeAt(root, "plugins/side/commands/bar.md", "bar body\n");
            writeAt(root, "extras/commands/bar.md", "bar body\n");
            // A compiled hook has one copy, at the repository root, for every bundle.
            writeAt(root, "plugins/side/hooks/h.mjs", "export const h = 1;\n");
            writeAt(root, "hooks/h.mjs", "export const h = 1;\n");
            const side = discoverMirrorPairs(root, TWO_BUNDLES).filter((p) => suffixOf(root, p.pluginPath).startsWith("/plugins/side/"));
            assert.deepEqual(side.map((p) => [p.relPath, suffixOf(root, p.flatPath)]), [
                ["commands/bar.md", "/extras/commands/bar.md"],
                ["hooks/h.mjs", "/hooks/h.mjs"],
            ]);
            assert.deepEqual(checkMirrorPairs(root, TWO_BUNDLES), []);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("compares with the copy under the bundle's source root when the repository root has one too", () => {
        const root = setupRepo();
        try {
            writePair(root, "scripts/README.md", "default scripts\n", "default scripts\n");
            writeAt(root, "plugins/side/scripts/README.md", "side scripts\n");
            writeAt(root, "extras/scripts/README.md", "side scripts\n");
            assert.deepEqual(checkMirrorPairs(root, TWO_BUNDLES), []);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("detects byte drift in a second bundle", () => {
        const root = setupRepo();
        try {
            writePair(root, "commands/foo.md", "foo body\n", "foo body\n");
            writeAt(root, "plugins/side/commands/bar.md", "bar body v2\n");
            writeAt(root, "extras/commands/bar.md", "bar body v1\n");
            const drifts = checkMirrorPairs(root, TWO_BUNDLES);
            assert.equal(drifts.length, 1);
            assert.equal(drifts[0].relPath, "commands/bar.md");
            assert.equal(drifts[0].reason, "content-drift");
            assert.equal(suffixOf(root, drifts[0].pluginPath), "/plugins/side/commands/bar.md");
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("reports a second bundle's file with no source as missing under its source root", () => {
        const root = setupRepo();
        try {
            writeAt(root, "plugins/side/commands/bar.md", "bar body\n");
            const drifts = checkMirrorPairs(root, TWO_BUNDLES);
            assert.equal(drifts.length, 1);
            assert.equal(drifts[0].reason, "missing-flat");
            assert.equal(suffixOf(root, drifts[0].flatPath), "/extras/commands/bar.md");
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("names every configured bundle that yields no pair", () => {
        const root = setupRepo();
        try {
            writePair(root, "commands/foo.md", "foo body\n", "foo body\n");
            assert.deepEqual(emptyBundles(root, TWO_BUNDLES).map((b) => b.name), ["side"]);
            writeAt(root, "plugins/side/commands/bar.md", "bar body\n");
            writeAt(root, "extras/commands/bar.md", "bar body\n");
            assert.deepEqual(emptyBundles(root, TWO_BUNDLES), []);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("CLI exits 1 when a configured bundle yields no pair", () => {
        // No plugins/ tree at all: before this guard the CLI printed
        // "OK everything-mirror: all 0 mirrored file(s) match".
        const root = mkdtempSync(join(tmpdir(), "everything-mirror-nobundle-"));
        try {
            let exited = false;
            try {
                execFileSync("node", [CHECKER, root], { encoding: "utf8", stdio: "pipe" });
            }
            catch (err) {
                exited = true;
                const e = err;
                assert.equal(e.status, 1, `expected exit 1, got ${e.status}`);
                assert.match(e.stderr ?? "", /FAIL everything-mirror: no mirrored file found/);
                assert.match(e.stderr ?? "", /plugins\/continuous-improvement/);
            }
            assert.ok(exited, "CLI should have exited non-zero when the bundle is empty");
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
describe("check-everything-mirror — integration", () => {
    it("CLI exits 1 on a repo that has the default bundle and not the optional one", () => {
        const root = setupRepo();
        try {
            writePair(root, "commands/foo.md", "foo\n", "foo\n");
            let exited = false;
            try {
                execFileSync("node", [CHECKER, root], { encoding: "utf8", stdio: "pipe" });
            }
            catch (err) {
                exited = true;
                const e = err;
                assert.equal(e.status, 1, `expected exit 1, got ${e.status}`);
                assert.match(e.stderr ?? "", /FAIL everything-mirror: no mirrored file found in 1 configured bundle/);
                assert.match(e.stderr ?? "", /ci-extras: nothing to compare under plugins\/ci-extras/);
            }
            assert.ok(exited, "CLI should have exited non-zero when the optional bundle is empty");
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("CLI exits 0 with OK message on a clean synthetic repo", () => {
        const root = setupRepo();
        try {
            writePair(root, "commands/foo.md", "foo\n", "foo\n");
            writePair(root, "lib/bar.mjs", "export const x = 1;\n", "export const x = 1;\n");
            writeExtrasPair(root);
            const out = execFileSync("node", [CHECKER, root], { encoding: "utf8" });
            assert.match(out, /OK everything-mirror: all 3 mirrored file\(s\) match/);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("CLI exits 1 with FAIL message on a drifted synthetic repo", () => {
        const root = setupRepo();
        try {
            writePair(root, "commands/foo.md", "foo v2\n", "foo v1\n");
            writeExtrasPair(root);
            let exited = false;
            try {
                execFileSync("node", [CHECKER, root], { encoding: "utf8" });
            }
            catch (err) {
                exited = true;
                const e = err;
                assert.equal(e.status, 1, `expected exit 1, got ${e.status}`);
                assert.match(e.stderr ?? "", /FAIL everything-mirror: 1 drift\(s\)/);
                assert.match(e.stderr ?? "", /byte drift/);
            }
            assert.ok(exited, "CLI should have exited non-zero on drift");
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("verifies the live repo has zero everything-mirror drifts", () => {
        const drifts = checkMirrorPairs(REPO_ROOT);
        assert.equal(drifts.length, 0, `live repo has everything-mirror drift: ${JSON.stringify(drifts, null, 2)}`);
    });
});
