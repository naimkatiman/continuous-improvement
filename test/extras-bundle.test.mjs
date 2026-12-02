import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, sep } from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BUNDLES, CORE_BUNDLE, EXTRAS_BUNDLE, EXTRAS_PLUGIN_NAME, EXTRAS_SOURCE_DIR, PACKAGE_NAME, VERSION, getExtrasPluginManifest, } from "../lib/plugin-metadata.mjs";
import { installRuntime } from "../lib/install-runtime.mjs";
import { readExtrasCatalog, readSkillCatalog } from "../lib/skill-export.mjs";
// The optional plugin, as the build wrote it into this repository. Every list
// here is exact, so a skill or command that moves in (or a file the build
// leaves behind) fails until the list says so.
const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE_ROOT = join(REPO_ROOT, EXTRAS_SOURCE_DIR);
const EXTRAS_ROOT = join(REPO_ROOT, "plugins", EXTRAS_PLUGIN_NAME);
const CORE_ROOT = join(REPO_ROOT, "plugins", PACKAGE_NAME);
const EXTRAS_SKILLS = ["model-forward", "proceed-with-the-recommendation", "wild-risa-balance"];
const EXTRAS_COMMANDS = ["model-forward", "proceed-with-the-recommendation"];
// scripts/README.md is the inventory verify:scripts-citation-drift reads; the
// other three are what proceed-with-the-recommendation runs.
const EXTRAS_SCRIPTS = [
    "README.md",
    "route-recommendation.mjs",
    "route-recommendation.routes.json",
    "scan-past-mistakes.mjs",
];
const EXTRAS_FILES = [
    ".claude-plugin/plugin.json",
    "LICENSE",
    "README.md",
    ...EXTRAS_COMMANDS.map((name) => `commands/${name}.md`),
    ...EXTRAS_SCRIPTS.map((name) => `scripts/${name}`),
    "skills/README.md",
    ...EXTRAS_SKILLS.map((name) => `skills/${name}/SKILL.md`),
].sort();
const tempDirs = [];
after(() => {
    for (const dir of tempDirs)
        rmSync(dir, { recursive: true, force: true });
});
/** The `scripts/<file>` paths a text names under `${CLAUDE_PLUGIN_ROOT}`. */
function pluginRootScripts(text) {
    return [...text.matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/(scripts\/[\w.-]+)/g)].map((match) => match[1]);
}
const RESTORE_COMMANDS = [
    `/plugin install ${EXTRAS_PLUGIN_NAME}@${PACKAGE_NAME}`,
    `npx ${PACKAGE_NAME} install --extras`,
    `npx ${PACKAGE_NAME} install --target <agent> --hooks --extras`,
];
function toPosix(filePath) {
    return filePath.split(sep).join("/");
}
function listFiles(root) {
    const files = [];
    const walk = (dir) => {
        for (const entry of readdirSync(dir, { withFileTypes: true })) {
            const full = join(dir, entry.name);
            if (entry.isDirectory())
                walk(full);
            else if (entry.isFile())
                files.push(toPosix(relative(root, full)));
        }
    };
    if (existsSync(root))
        walk(root);
    return files.sort();
}
/** `<dir>/*.md` without README.md, as names. A missing directory has none. */
function markdownNames(dir) {
    if (!existsSync(dir))
        return [];
    return readdirSync(dir)
        .filter((file) => file.endsWith(".md") && file !== "README.md")
        .map((file) => file.slice(0, -3))
        .sort();
}
function skillDirs(pluginRoot) {
    return readdirSync(join(pluginRoot, "skills"), { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
        .sort();
}
function readJson(path) {
    return JSON.parse(readFileSync(path, "utf8"));
}
/** The relative specifiers a compiled module imports, statically or by `import()`. */
function relativeImports(source) {
    return [...source.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)["'](\.{1,2}\/[^"']+)["']/g)].map((match) => match[1]);
}
describe("ci-extras: the build list", () => {
    it("has the default bundle first, then ci-extras with its sources under extras/", () => {
        assert.deepEqual(BUNDLES, [CORE_BUNDLE, EXTRAS_BUNDLE]);
        assert.deepEqual(EXTRAS_BUNDLE, {
            name: "ci-extras",
            pluginRoot: "plugins/ci-extras",
            sourceRoot: "extras",
            coreSkill: null,
        });
    });
});
describe("ci-extras: what the bundle holds", () => {
    it("has exactly these skills, each from extras/skills", () => {
        assert.deepEqual(skillDirs(EXTRAS_ROOT), EXTRAS_SKILLS);
        assert.deepEqual(markdownNames(join(SOURCE_ROOT, "skills")), EXTRAS_SKILLS);
    });
    it("has exactly these commands, each from extras/commands", () => {
        assert.deepEqual(markdownNames(join(EXTRAS_ROOT, "commands")), EXTRAS_COMMANDS);
        assert.deepEqual(markdownNames(join(SOURCE_ROOT, "commands")), EXTRAS_COMMANDS);
    });
    it("has exactly these scripts, each byte for byte from extras/scripts", () => {
        assert.deepEqual(readdirSync(join(EXTRAS_ROOT, "scripts")).sort(), EXTRAS_SCRIPTS);
        assert.deepEqual(readdirSync(join(SOURCE_ROOT, "scripts")).sort(), EXTRAS_SCRIPTS);
        for (const name of EXTRAS_SCRIPTS) {
            assert.deepEqual(readFileSync(join(EXTRAS_ROOT, "scripts", name)), readFileSync(join(SOURCE_ROOT, "scripts", name)), `bundled script drift: ${name}`);
        }
    });
    it("has no file beside the ones listed here", () => {
        assert.deepEqual(listFiles(EXTRAS_ROOT), EXTRAS_FILES);
    });
    it("shares no skill or command name with the default bundle", () => {
        const coreSkills = new Set(skillDirs(CORE_ROOT));
        const coreCommands = new Set(markdownNames(join(CORE_ROOT, "commands")));
        assert.deepEqual(EXTRAS_SKILLS.filter((name) => coreSkills.has(name)), []);
        assert.deepEqual(EXTRAS_COMMANDS.filter((name) => coreCommands.has(name)), []);
    });
    it("has no source left at the repository root for a name it carries", () => {
        const left = [
            ...EXTRAS_SKILLS.map((name) => `skills/${name}.md`),
            ...EXTRAS_COMMANDS.map((name) => `commands/${name}.md`),
            ...EXTRAS_SCRIPTS.filter((name) => name !== "README.md").map((name) => `scripts/${name}`),
        ].filter((path) => existsSync(join(REPO_ROOT, path)));
        assert.deepEqual(left, []);
    });
    it("has none of its scripts in the default bundle", () => {
        const core = new Set(readdirSync(join(CORE_ROOT, "scripts")));
        assert.deepEqual(EXTRAS_SCRIPTS.filter((name) => name !== "README.md" && core.has(name)), []);
    });
    it("is what the installers read as the optional catalog", () => {
        const extras = readExtrasCatalog(REPO_ROOT, readSkillCatalog(REPO_ROOT));
        assert.deepEqual(extras.skills.map((skill) => skill.name), EXTRAS_SKILLS);
        assert.deepEqual(extras.commands.map((command) => command.name), EXTRAS_COMMANDS);
    });
    it("says in its skill list that the sources are under extras/", () => {
        const readme = readFileSync(join(EXTRAS_ROOT, "skills", "README.md"), "utf8");
        assert.match(readme, /extras\/skills\/\*\.md/);
        assert.doesNotMatch(readme, /repo root \(SKILL\.md/);
        for (const name of EXTRAS_SKILLS)
            assert.ok(readme.includes(`\`${name}\``), `${name} is not listed`);
    });
});
// Claude Code sets CLAUDE_PLUGIN_ROOT to the root of the plugin a skill came
// from, so a script a skill runs has to be in that skill's own plugin.
describe("ci-extras: the scripts its skills run", () => {
    function skillsAndCommands(pluginRoot) {
        return listFiles(pluginRoot)
            .filter((file) => /^(skills|commands)\/.+\.md$/.test(file))
            .map((file) => ({ file, text: readFileSync(join(pluginRoot, file), "utf8") }));
    }
    it("proceed-with-the-recommendation names both of its scripts under the plugin root", () => {
        const text = readFileSync(join(EXTRAS_ROOT, "skills", "proceed-with-the-recommendation", "SKILL.md"), "utf8");
        assert.deepEqual([...new Set(pluginRootScripts(text))].sort(), [
            "scripts/route-recommendation.mjs",
            "scripts/scan-past-mistakes.mjs",
        ]);
    });
    it("every script a skill or command of either plugin names under its plugin root is in that plugin", () => {
        const missing = [];
        let named = 0;
        for (const pluginRoot of [CORE_ROOT, EXTRAS_ROOT]) {
            for (const { file, text } of skillsAndCommands(pluginRoot)) {
                for (const script of pluginRootScripts(text)) {
                    named += 1;
                    if (!existsSync(join(pluginRoot, script)))
                        missing.push(`${toPosix(relative(REPO_ROOT, pluginRoot))}/${file} names ${script}`);
                }
            }
        }
        assert.ok(named > 2, "found no script named under a plugin root");
        assert.deepEqual(missing, []);
    });
    it("the router script runs from the bundle and reads the routes file beside it", () => {
        const routes = readJson(join(EXTRAS_ROOT, "scripts", "route-recommendation.routes.json"));
        const listed = JSON.parse(execFileSync(process.execPath, [join(EXTRAS_ROOT, "scripts", "route-recommendation.mjs"), "--list", "--json"], {
            encoding: "utf8",
        }));
        assert.ok(routes.rows.length > 0);
        assert.equal(listed.rows.length, routes.rows.length);
    });
    it("the past-mistakes scan runs from the bundle against a project with nothing to find", () => {
        const project = mkdtempSync(join(tmpdir(), "ci-opt-scan-"));
        tempDirs.push(project);
        const out = execFileSync(process.execPath, [join(EXTRAS_ROOT, "scripts", "scan-past-mistakes.mjs"), project, "--json"], { encoding: "utf8", env: { ...process.env, HOME: project, USERPROFILE: project } });
        assert.equal(typeof JSON.parse(out), "object");
    });
    it("a runtime copy of this package has them beside the default scripts, for the exported copies of the skills", () => {
        const instincts = mkdtempSync(join(tmpdir(), "ci-opt-live-rt-"));
        tempDirs.push(instincts);
        const rt = installRuntime(REPO_ROOT, instincts, "9.9.9");
        const scripts = readdirSync(join(rt, "scripts")).sort();
        assert.deepEqual(scripts, [...new Set([...readdirSync(join(REPO_ROOT, "scripts")), ...EXTRAS_SCRIPTS])].sort());
        assert.deepEqual(readFileSync(join(rt, "scripts", "README.md")), readFileSync(join(REPO_ROOT, "scripts", "README.md")), "the runtime keeps the default plugin's index");
        const extras = readExtrasCatalog(REPO_ROOT, readSkillCatalog(REPO_ROOT));
        const named = [...extras.skills, ...extras.commands].flatMap((source) => pluginRootScripts(source.text));
        assert.ok(named.length >= 2);
        for (const script of named)
            assert.ok(existsSync(join(rt, script)), `the runtime is missing ${script}`);
    });
});
describe("ci-extras: the manifests", () => {
    it("the plugin manifest depends on the default plugin and takes the package version", () => {
        const manifest = readJson(join(EXTRAS_ROOT, ".claude-plugin", "plugin.json"));
        assert.deepEqual(manifest, getExtrasPluginManifest());
        assert.equal(manifest.name, "ci-extras");
        assert.deepEqual(manifest.dependencies, ["continuous-improvement"]);
        assert.equal(manifest.version, VERSION);
        assert.equal(manifest.version, readJson(join(REPO_ROOT, "package.json")).version);
    });
    it("the description names every skill the bundle holds and says it is optional", () => {
        const { description } = getExtrasPluginManifest();
        for (const name of EXTRAS_SKILLS)
            assert.ok(description.includes(name), `${name} is not in the description`);
        assert.match(description, /Optional/);
        assert.match(description, /[Nn]ot installed by default/);
    });
    it("the marketplace lists it second, from ./plugins/ci-extras, before the vendored companions", () => {
        const { plugins } = readJson(join(REPO_ROOT, ".claude-plugin", "marketplace.json"));
        assert.equal(plugins[0].name, PACKAGE_NAME);
        const entry = plugins[1];
        assert.equal(entry.name, "ci-extras");
        assert.equal(entry.source, "./plugins/ci-extras");
        assert.equal(entry.version, VERSION);
        assert.equal(entry.description, getExtrasPluginManifest().description);
        assert.equal(plugins.length, 6);
        assert.deepEqual(plugins.slice(2).filter((plugin) => !plugin.source.startsWith("./third-party/")), []);
    });
    it("its description never states a bundled-skill count, which verify:skill-count reads", () => {
        assert.doesNotMatch(getExtrasPluginManifest().description, /\d+ bundled skills/);
    });
});
describe("ci-extras: the source root", () => {
    it("extras/README.md says it is optional and carries the three restore commands", () => {
        const readme = readFileSync(join(SOURCE_ROOT, "README.md"), "utf8");
        assert.ok(readme.includes("Optional. Not installed by default."));
        for (const command of RESTORE_COMMANDS)
            assert.ok(readme.includes(command), `missing: ${command}`);
    });
    it("no script name is in both scripts/ and extras/scripts/", () => {
        const names = (dir) => (existsSync(dir) ? readdirSync(dir) : []);
        const core = new Set(names(join(REPO_ROOT, "scripts")).filter((name) => name !== "README.md"));
        assert.deepEqual(names(join(SOURCE_ROOT, "scripts")).filter((name) => core.has(name)), []);
    });
});
describe("ci-extras: what a checkout on another machine gets", () => {
    it("every relative import of a bundled .mjs is a file in the bundle", () => {
        const missing = listFiles(EXTRAS_ROOT)
            .filter((file) => file.endsWith(".mjs"))
            .flatMap((file) => relativeImports(readFileSync(join(EXTRAS_ROOT, file), "utf8"))
            .filter((specifier) => !existsSync(join(EXTRAS_ROOT, dirname(file), specifier)))
            .map((specifier) => `${file} imports ${specifier}`));
        assert.deepEqual(missing, []);
    });
    it("every .mjs and .sh in both bundles is 100755 in the git index", () => {
        const listed = execFileSync("git", ["ls-files", "-s", "--", ...BUNDLES.map((bundle) => bundle.pluginRoot)], { cwd: REPO_ROOT, encoding: "utf8" })
            .split("\n")
            .filter((line) => /\.(mjs|sh)$/.test(line));
        assert.ok(listed.length > 0, "git listed no bundled .mjs or .sh");
        assert.deepEqual(listed.filter((line) => !line.startsWith("100755 ")), []);
    });
});
