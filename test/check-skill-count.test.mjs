import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { countSkills } from "../bin/check-skill-count.mjs";
const __dirname = fileURLToPath(new URL(".", import.meta.url));
const REPO_ROOT = join(__dirname, "..");
const CHECKER = join(REPO_ROOT, "bin", "check-skill-count.mjs");
function setupRepo(skillNames, descriptions) {
    const root = mkdtempSync(join(tmpdir(), "skill-count-test-"));
    const bundleSkillsDir = join(root, "plugins", "continuous-improvement", "skills");
    mkdirSync(bundleSkillsDir, { recursive: true });
    mkdirSync(join(root, ".claude-plugin"), { recursive: true });
    mkdirSync(join(root, "plugins", "continuous-improvement", ".claude-plugin"), { recursive: true });
    mkdirSync(join(root, ".cloudplugin"), { recursive: true });
    mkdirSync(join(root, "docs", "landing"), { recursive: true });
    for (const name of skillNames) {
        mkdirSync(join(bundleSkillsDir, name), { recursive: true });
        writeFileSync(join(bundleSkillsDir, name, "SKILL.md"), `---\nname: ${name}\n---\n# ${name}\n`);
    }
    writeFileSync(join(root, ".claude-plugin", "marketplace.json"), JSON.stringify({ description: descriptions.marketplace ?? "" }));
    writeFileSync(join(root, "plugins", "continuous-improvement", ".claude-plugin", "plugin.json"), JSON.stringify({ description: descriptions.plugin ?? "" }));
    writeFileSync(join(root, "package.json"), JSON.stringify({ description: descriptions.package ?? "" }));
    writeFileSync(join(root, "llms.txt"), descriptions.llms ?? "");
    writeFileSync(join(root, ".cloudplugin", "marketplace.json"), JSON.stringify({ description: descriptions.cloudplugin ?? descriptions.marketplace ?? "" }));
    const count = skillNames.length;
    writeFileSync(join(root, "docs", "landing", "index.html"), descriptions.landing ??
        `<li><span class="v">${count}</span><span class="k">Bundled skills</span></li>`);
    return root;
}
describe("check-skill-count — unit", () => {
    it("counts only directories under the bundle skills dir, not loose files", () => {
        const root = setupRepo(["alpha", "beta", "gamma"], {});
        try {
            writeFileSync(join(root, "plugins", "continuous-improvement", "skills", "README.md"), "# README\n");
            assert.equal(countSkills(root), 3);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
describe("check-skill-count — integration", () => {
    it("CLI exits 0 when all six checked files state the correct count", () => {
        const phrase = "2 bundled skills";
        const root = setupRepo(["alpha", "beta"], {
            marketplace: `The 7 Laws — ${phrase}, gating hooks.`,
            plugin: `The 7 Laws — ${phrase}, gating hooks.`,
            package: `The 7 Laws — ${phrase}, gating hooks.`,
            llms: `The 7 Laws — ${phrase}, gating hooks.`,
        });
        try {
            const out = execFileSync("node", [CHECKER, root], { encoding: "utf8" });
            assert.match(out, /OK skill-count: all 6 description string\(s\) state "2 bundled skills"/);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("CLI exits 1 when the landing-page stat block states a stale count", () => {
        const phrase = "2 bundled skills";
        const root = setupRepo(["alpha", "beta"], {
            marketplace: `The 7 Laws — ${phrase}, gating hooks.`,
            plugin: `The 7 Laws — ${phrase}, gating hooks.`,
            package: `The 7 Laws — ${phrase}, gating hooks.`,
            llms: `The 7 Laws — ${phrase}, gating hooks.`,
            landing: `<li><span class="v">25</span><span class="k">Bundled skills</span></li>`,
        });
        try {
            let exited = false;
            try {
                execFileSync("node", [CHECKER, root], { encoding: "utf8" });
            }
            catch (err) {
                exited = true;
                const e = err;
                assert.equal(e.status, 1, `expected exit 1, got ${e.status}`);
                assert.match(e.stderr ?? "", /docs\/landing\/index\.html/);
            }
            assert.ok(exited, "CLI should have exited non-zero when the landing stat drifts");
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("CLI exits 1 when .cloudplugin/marketplace.json states a stale count", () => {
        const phrase = "2 bundled skills";
        const root = setupRepo(["alpha", "beta"], {
            marketplace: `The 7 Laws — ${phrase}, gating hooks.`,
            plugin: `The 7 Laws — ${phrase}, gating hooks.`,
            package: `The 7 Laws — ${phrase}, gating hooks.`,
            llms: `The 7 Laws — ${phrase}, gating hooks.`,
            cloudplugin: "The 7 Laws — 13 bundled skills, gating hooks.",
        });
        try {
            let exited = false;
            try {
                execFileSync("node", [CHECKER, root], { encoding: "utf8" });
            }
            catch (err) {
                exited = true;
                const e = err;
                assert.equal(e.status, 1, `expected exit 1, got ${e.status}`);
                assert.match(e.stderr ?? "", /\.cloudplugin\/marketplace\.json — states "13 bundled skills"/);
            }
            assert.ok(exited, "CLI should have exited non-zero when the cloudplugin count drifts");
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("CLI exits 1 and names the stale file when a count drifts", () => {
        const root = setupRepo(["alpha", "beta", "gamma"], {
            marketplace: "The 7 Laws — 3 bundled skills, gating hooks.",
            plugin: "The 7 Laws — 13 bundled skills, gating hooks.",
            package: "The 7 Laws — 3 bundled skills, gating hooks.",
            llms: "The 7 Laws — 3 bundled skills, gating hooks.",
        });
        try {
            let exited = false;
            try {
                execFileSync("node", [CHECKER, root], { encoding: "utf8" });
            }
            catch (err) {
                exited = true;
                const e = err;
                assert.equal(e.status, 1, `expected exit 1, got ${e.status}`);
                assert.match(e.stderr ?? "", /FAIL skill-count: 1 description string\(s\)/);
                assert.match(e.stderr ?? "", /plugin\.json — states "13 bundled skills"/);
            }
            assert.ok(exited, "CLI should have exited non-zero when a count drifts");
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("verifies the live repo states the correct bundled-skill count", () => {
        const out = execFileSync("node", [CHECKER, REPO_ROOT], { encoding: "utf8" });
        assert.match(out, /OK skill-count:/);
    });
    it("a failure ends by naming npm run fix:counts", () => {
        const root = setupRepo(["alpha", "beta", "gamma"], {
            marketplace: "The 7 Laws — 3 bundled skills, gating hooks.",
            plugin: "The 7 Laws — 13 bundled skills, gating hooks.",
            package: "The 7 Laws — 3 bundled skills, gating hooks.",
            llms: "The 7 Laws — 3 bundled skills, gating hooks.",
        });
        try {
            const run = spawnSync("node", [CHECKER, root], { encoding: "utf8" });
            assert.equal(run.status, 1);
            assert.match(run.stderr.trimEnd(), /npm run fix:counts$/);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
// The six files the check reads, relative to a fixture root.
const PINNED_FILES = [
    ".claude-plugin/marketplace.json",
    "plugins/continuous-improvement/.claude-plugin/plugin.json",
    "package.json",
    "llms.txt",
    ".cloudplugin/marketplace.json",
    "docs/landing/index.html",
];
function snapshot(root, files = PINNED_FILES) {
    const out = {};
    for (const f of files)
        out[f] = readFileSync(join(root, f)).toString("base64");
    return out;
}
describe("check-skill-count — --write", () => {
    // Three skills on disk, every file states 13, and each file carries other
    // numbers that are not the bundled-skill count.
    const STALE = "The 7 Laws. Ships 13 bundled skills, 7 hooks and 13 commands.";
    const FIXED = "The 7 Laws. Ships 3 bundled skills, 7 hooks and 13 commands.";
    const STALE_LANDING = `<li><span class="v">13</span><span class="k">Bundled skills</span></li>\n` +
        `<li><span class="v">13</span><span class="k">Tests in the suite</span></li>\n`;
    const FIXED_LANDING = `<li><span class="v">3</span><span class="k">Bundled skills</span></li>\n` +
        `<li><span class="v">13</span><span class="k">Tests in the suite</span></li>\n`;
    it("rewrites the stale count in all six files and touches no other number", () => {
        const root = setupRepo(["alpha", "beta", "gamma"], {
            marketplace: STALE,
            plugin: STALE,
            package: STALE,
            llms: STALE,
            landing: STALE_LANDING,
        });
        try {
            const run = spawnSync("node", [CHECKER, "--write", root], { encoding: "utf8" });
            assert.equal(run.status, 0, `--write should exit 0, got ${run.status}\n${run.stdout}\n${run.stderr}`);
            const json = JSON.stringify({ description: FIXED });
            assert.equal(readFileSync(join(root, ".claude-plugin", "marketplace.json"), "utf8"), json);
            assert.equal(readFileSync(join(root, "plugins", "continuous-improvement", ".claude-plugin", "plugin.json"), "utf8"), json);
            assert.equal(readFileSync(join(root, "package.json"), "utf8"), json);
            assert.equal(readFileSync(join(root, ".cloudplugin", "marketplace.json"), "utf8"), json);
            assert.equal(readFileSync(join(root, "llms.txt"), "utf8"), FIXED);
            assert.equal(readFileSync(join(root, "docs", "landing", "index.html"), "utf8"), FIXED_LANDING);
            // The plain check passes on what --write left behind.
            const check = spawnSync("node", [CHECKER, root], { encoding: "utf8" });
            assert.equal(check.status, 0, check.stderr);
            assert.match(check.stdout, /OK skill-count: all 6 description string\(s\) state "3 bundled skills"/);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("leaves a tree whose counts are right byte-identical", () => {
        const root = setupRepo(["alpha", "beta", "gamma"], {
            marketplace: FIXED,
            plugin: FIXED,
            package: FIXED,
            llms: FIXED,
            landing: FIXED_LANDING,
        });
        try {
            const before = snapshot(root);
            const run = spawnSync("node", [CHECKER, "--write", root], { encoding: "utf8" });
            assert.equal(run.status, 0, `--write should exit 0, got ${run.status}\n${run.stdout}\n${run.stderr}`);
            assert.deepEqual(snapshot(root), before);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("rewrites the source the build regenerates the two manifests from", () => {
        const root = setupRepo(["alpha", "beta", "gamma"], {
            marketplace: STALE,
            plugin: STALE,
            package: STALE,
            llms: STALE,
            landing: STALE_LANDING,
        });
        try {
            mkdirSync(join(root, "src", "lib"), { recursive: true });
            const source = join(root, "src", "lib", "plugin-metadata.mts");
            writeFileSync(source, `const LIMIT = 13;\nconst SHARED_PLUGIN_DESCRIPTION =\n  "${STALE}";\n`);
            const run = spawnSync("node", [CHECKER, "--write", root], { encoding: "utf8" });
            assert.equal(run.status, 0, `--write should exit 0, got ${run.status}\n${run.stdout}\n${run.stderr}`);
            assert.equal(readFileSync(source, "utf8"), `const LIMIT = 13;\nconst SHARED_PLUGIN_DESCRIPTION =\n  "${FIXED}";\n`);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("leaves a file with two different stale counts alone and names it with the expected string", () => {
        const ambiguous = "Shipped 13 bundled skills in v1 and 20 bundled skills in v2.";
        const root = setupRepo(["alpha", "beta", "gamma"], {
            marketplace: STALE,
            plugin: STALE,
            package: STALE,
            llms: ambiguous,
            landing: STALE_LANDING,
        });
        try {
            const run = spawnSync("node", [CHECKER, "--write", root], { encoding: "utf8" });
            assert.equal(run.status, 1, "an unresolved file must fail --write");
            assert.equal(readFileSync(join(root, "llms.txt"), "utf8"), ambiguous);
            assert.match(run.stderr, /llms\.txt — states "13 bundled skills", expected "3 bundled skills"/);
            // The files it could locate are still fixed.
            assert.equal(readFileSync(join(root, "package.json"), "utf8"), JSON.stringify({ description: FIXED }));
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
describe("fix:counts — the npm script", () => {
    const scripts = JSON.parse(readFileSync(join(REPO_ROOT, "package.json"), "utf8")).scripts;
    it("runs the --write mode of the three count checkers", () => {
        const fix = scripts["fix:counts"] ?? "";
        assert.match(fix, /check-skill-count\.mjs --write/);
        assert.match(fix, /check-skill-count-prose\.mjs --write/);
        assert.match(fix, /check-command-count\.mjs --write/);
    });
    it("builds first, writes the generated tables before the counts, and builds last", () => {
        const fix = scripts["fix:counts"] ?? "";
        const steps = fix.split(" && ");
        assert.ok(fix.startsWith("npm run build && "), fix);
        assert.equal(steps[steps.length - 1], "npm run build", fix);
        const tables = fix.indexOf("check-generated-docs.mjs --write");
        assert.ok(tables > 0, "fix:counts does not run check-generated-docs.mjs --write");
        for (const counts of ["check-skill-count.mjs --write", "check-skill-count-prose.mjs --write", "check-command-count.mjs --write"]) {
            assert.ok(tables < fix.indexOf(counts), `check-generated-docs.mjs --write must come before ${counts}`);
        }
    });
    // The dry-run picture shows how many skills the installer would write, so a
    // new skill changes it. The capture runs the built code, and the count
    // writers have by then rewritten the sentences beside the picture.
    it("records the demos and draws the pictures after the count writers, and before the last build", () => {
        const steps = (scripts["fix:counts"] ?? "").split(" && ");
        const capture = steps.indexOf("node bin/capture-readme-demos.mjs");
        assert.ok(capture > 0, "fix:counts does not run bin/capture-readme-demos.mjs");
        assert.equal(steps[capture + 1], "node bin/render-readme-assets.mjs --write", "the pictures are drawn directly after the capture");
        assert.equal(capture + 2, steps.length - 1, "only the last build follows the pictures");
        for (const writer of ["check-generated-docs.mjs", "check-skill-count.mjs", "check-skill-count-prose.mjs", "check-command-count.mjs"]) {
            const at = steps.indexOf(`node bin/${writer} --write`);
            assert.ok(at > 0 && at < capture, `${writer} --write runs before the capture`);
        }
    });
    it("is not part of verify:all", () => {
        assert.doesNotMatch(scripts["verify:all"], /fix:counts/);
    });
});
