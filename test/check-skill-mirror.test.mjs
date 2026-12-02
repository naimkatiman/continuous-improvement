import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { checkPairs, discoverPairs, emptyBundles } from "../bin/check-skill-mirror.mjs";
import { EXTRAS_BUNDLE } from "../lib/plugin-metadata.mjs";
const __dirname = fileURLToPath(new URL(".", import.meta.url));
const REPO_ROOT = join(__dirname, "..");
const CHECKER = join(REPO_ROOT, "bin", "check-skill-mirror.mjs");
const PLUGIN_SKILLS = "plugins/continuous-improvement/skills";
function setupRepo() {
    const root = mkdtempSync(join(tmpdir(), "skill-mirror-test-"));
    mkdirSync(join(root, PLUGIN_SKILLS), { recursive: true });
    mkdirSync(join(root, "skills"), { recursive: true });
    return root;
}
function writePair(root, name, pluginContent, standaloneContent) {
    const skillDir = join(root, PLUGIN_SKILLS, name);
    mkdirSync(skillDir, { recursive: true });
    writeFileSync(join(skillDir, "SKILL.md"), pluginContent);
    if (standaloneContent !== null) {
        const standalonePath = name === "continuous-improvement"
            ? join(root, "SKILL.md")
            : join(root, "skills", `${name}.md`);
        writeFileSync(standalonePath, standaloneContent);
    }
}
// One matching skill in the optional bundle. The command line checks every
// bundle in BUNDLES, so a synthetic repository is clean only when it has each.
function writeExtrasPair(root) {
    const skillDir = join(root, EXTRAS_BUNDLE.pluginRoot, "skills", "side");
    const sourceDir = join(root, EXTRAS_BUNDLE.sourceRoot, "skills");
    mkdirSync(skillDir, { recursive: true });
    mkdirSync(sourceDir, { recursive: true });
    writeFileSync(join(skillDir, "SKILL.md"), "side\n");
    writeFileSync(join(sourceDir, "side.md"), "side\n");
}
describe("check-skill-mirror — unit", () => {
    it("returns no drifts when every pair is byte-identical", () => {
        const root = setupRepo();
        try {
            writePair(root, "alpha", "alpha body\n", "alpha body\n");
            writePair(root, "beta", "beta body\n", "beta body\n");
            const drifts = checkPairs(root);
            assert.equal(drifts.length, 0, `expected no drifts, got: ${JSON.stringify(drifts)}`);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("detects content drift between plugin and standalone copy", () => {
        const root = setupRepo();
        try {
            writePair(root, "alpha", "alpha body v2\n", "alpha body v1\n");
            const drifts = checkPairs(root);
            assert.equal(drifts.length, 1);
            assert.equal(drifts[0].name, "alpha");
            assert.equal(drifts[0].reason, "content-drift");
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("detects missing standalone copy", () => {
        const root = setupRepo();
        try {
            writePair(root, "alpha", "alpha body\n", null);
            const drifts = checkPairs(root);
            assert.equal(drifts.length, 1);
            assert.equal(drifts[0].name, "alpha");
            assert.equal(drifts[0].reason, "missing-standalone");
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("maps the core continuous-improvement skill to root SKILL.md", () => {
        const root = setupRepo();
        try {
            writePair(root, "continuous-improvement", "core body\n", "core body\n");
            const pairs = discoverPairs(root);
            assert.equal(pairs.length, 1);
            assert.equal(pairs[0].name, "continuous-improvement");
            const standaloneSuffix = pairs[0].standalonePath
                .replace(/\\/g, "/")
                .slice(root.replace(/\\/g, "/").length);
            assert.equal(standaloneSuffix, "/SKILL.md", `core skill standalone path should be root SKILL.md, got: ${pairs[0].standalonePath}`);
            const drifts = checkPairs(root);
            assert.equal(drifts.length, 0);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("ignores non-directory entries and dirs without a SKILL.md", () => {
        const root = setupRepo();
        try {
            writePair(root, "alpha", "alpha body\n", "alpha body\n");
            mkdirSync(join(root, PLUGIN_SKILLS, "empty-dir"), { recursive: true });
            writeFileSync(join(root, PLUGIN_SKILLS, "stray.txt"), "noise");
            const pairs = discoverPairs(root);
            assert.equal(pairs.length, 1);
            assert.equal(pairs[0].name, "alpha");
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("returns empty list when plugin skills dir is missing", () => {
        const root = mkdtempSync(join(tmpdir(), "skill-mirror-empty-"));
        try {
            const pairs = discoverPairs(root);
            assert.equal(pairs.length, 0);
            const drifts = checkPairs(root);
            assert.equal(drifts.length, 0);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
// The default bundle, and a second one whose skill sources are under extras/.
const TWO_BUNDLES = [
    {
        name: "continuous-improvement",
        pluginRoot: "plugins/continuous-improvement",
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
describe("check-skill-mirror — bundle list", () => {
    it("pairs a second bundle's skill with the copy under that bundle's source root", () => {
        const root = setupRepo();
        try {
            writePair(root, "alpha", "alpha body\n", "alpha body\n");
            writeAt(root, "plugins/side/skills/beta/SKILL.md", "beta body\n");
            writeAt(root, "extras/skills/beta.md", "beta body\n");
            const pairs = discoverPairs(root, TWO_BUNDLES);
            assert.deepEqual(pairs.map((p) => p.name), ["alpha", "beta"]);
            assert.equal(suffixOf(root, pairs[1].standalonePath), "/extras/skills/beta.md");
            assert.deepEqual(checkPairs(root, TWO_BUNDLES), []);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("detects content drift in a second bundle", () => {
        const root = setupRepo();
        try {
            writePair(root, "alpha", "alpha body\n", "alpha body\n");
            writeAt(root, "plugins/side/skills/beta/SKILL.md", "beta body v2\n");
            writeAt(root, "extras/skills/beta.md", "beta body v1\n");
            const drifts = checkPairs(root, TWO_BUNDLES);
            assert.equal(drifts.length, 1);
            assert.equal(drifts[0].name, "beta");
            assert.equal(drifts[0].reason, "content-drift");
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("does not take the repository root's skills/ as the source of a second bundle's skill", () => {
        const root = setupRepo();
        try {
            writeAt(root, "plugins/side/skills/beta/SKILL.md", "beta body\n");
            writeAt(root, "skills/beta.md", "beta body\n");
            const drifts = checkPairs(root, TWO_BUNDLES);
            assert.equal(drifts.length, 1);
            assert.equal(drifts[0].reason, "missing-standalone");
            assert.equal(suffixOf(root, drifts[0].standalonePath), "/extras/skills/beta.md");
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("maps a skill named after a bundle that has no core skill to skills/<name>.md", () => {
        const root = setupRepo();
        try {
            writeAt(root, "plugins/side/skills/side/SKILL.md", "side body\n");
            writeAt(root, "extras/skills/side.md", "side body\n");
            const pairs = discoverPairs(root, TWO_BUNDLES);
            assert.equal(pairs.length, 1);
            assert.equal(suffixOf(root, pairs[0].standalonePath), "/extras/skills/side.md");
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("names every configured bundle that yields no pair", () => {
        const root = setupRepo();
        try {
            writePair(root, "alpha", "alpha body\n", "alpha body\n");
            assert.deepEqual(emptyBundles(root, TWO_BUNDLES).map((b) => b.name), ["side"]);
            writeAt(root, "plugins/side/skills/beta/SKILL.md", "beta body\n");
            writeAt(root, "extras/skills/beta.md", "beta body\n");
            assert.deepEqual(emptyBundles(root, TWO_BUNDLES), []);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("CLI exits 1 when a configured bundle yields no pair", () => {
        // No plugins/ tree at all: before this guard the CLI printed
        // "OK skill-mirror: all 0 skill pair(s) match".
        const root = mkdtempSync(join(tmpdir(), "skill-mirror-nobundle-"));
        try {
            let exited = false;
            try {
                execFileSync("node", [CHECKER, root], { encoding: "utf8", stdio: "pipe" });
            }
            catch (err) {
                exited = true;
                const e = err;
                assert.equal(e.status, 1, `expected exit 1, got ${e.status}`);
                assert.match(e.stderr ?? "", /FAIL skill-mirror: no skill found/);
                assert.match(e.stderr ?? "", /plugins\/continuous-improvement\/skills/);
            }
            assert.ok(exited, "CLI should have exited non-zero when the bundle has no skills");
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
describe("check-skill-mirror — integration", () => {
    it("CLI exits 1 on a repo that has the default bundle and not the optional one", () => {
        const root = setupRepo();
        try {
            writePair(root, "alpha", "alpha\n", "alpha\n");
            let exited = false;
            try {
                execFileSync("node", [CHECKER, root], { encoding: "utf8", stdio: "pipe" });
            }
            catch (err) {
                exited = true;
                const e = err;
                assert.equal(e.status, 1, `expected exit 1, got ${e.status}`);
                assert.match(e.stderr ?? "", /FAIL skill-mirror: no skill found in 1 configured bundle/);
                assert.match(e.stderr ?? "", /ci-extras: no <name>\/SKILL\.md under plugins\/ci-extras\/skills/);
            }
            assert.ok(exited, "CLI should have exited non-zero when the optional bundle has no skills");
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("CLI exits 0 with OK message on a clean synthetic repo", () => {
        const root = setupRepo();
        try {
            writePair(root, "alpha", "alpha\n", "alpha\n");
            writePair(root, "beta", "beta\n", "beta\n");
            writeExtrasPair(root);
            const out = execFileSync("node", [CHECKER, root], { encoding: "utf8" });
            assert.match(out, /OK skill-mirror: all 3 skill pair\(s\) match/);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("CLI exits 1 with FAIL message on a drifted synthetic repo", () => {
        const root = setupRepo();
        try {
            writePair(root, "alpha", "alpha v2\n", "alpha v1\n");
            writeExtrasPair(root);
            let exited = false;
            try {
                execFileSync("node", [CHECKER, root], { encoding: "utf8" });
            }
            catch (err) {
                exited = true;
                const e = err;
                assert.equal(e.status, 1, `expected exit 1, got ${e.status}`);
                assert.match(e.stderr ?? "", /FAIL skill-mirror: 1 drift\(s\)/);
                assert.match(e.stderr ?? "", /content drift/);
            }
            assert.ok(exited, "CLI should have exited non-zero on drift");
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("verifies the live repo has zero drifts", () => {
        const drifts = checkPairs(REPO_ROOT);
        assert.equal(drifts.length, 0, `live repo has skill-mirror drift: ${JSON.stringify(drifts, null, 2)}`);
    });
});
