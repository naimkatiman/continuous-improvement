/**
 * `--extras` on both installers (docs/plans/2026-12-01-ci-extras-plugin.md,
 * commit 3). The optional plugin is plugins/ci-extras. The rule is the same on
 * both paths: a fresh install gets the default set, `--extras` adds the
 * optional one, and what an earlier install wrote is kept and refreshed. One
 * printed line says which of the three happened.
 *
 * Every test here builds its own package root, so none of them depends on
 * whether the repository has an optional plugin yet. A package without one is
 * the first case: there `--extras` writes nothing more and says so.
 *
 * RED first: readExtrasCatalog, planExtrasCommands and extrasLine did not
 * exist, planSkillExport took no optional catalog, parseHookArgs dropped the
 * flag, the runtime copy held the package's scripts/ only, and the Claude Code
 * install copied COMMAND_FILES and nothing else.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { parseHookArgs, parseLedger, planAgentInstall } from "../lib/agent-install-plans.mjs";
import { installRuntime, runHookInstall, runHookUninstall } from "../lib/install-runtime.mjs";
import { EXTRAS_PLUGIN_NAME, PACKAGE_NAME } from "../lib/plugin-metadata.mjs";
import { SKILL_EXPORT_AGENTS, SKILL_MARK, extrasLine, planExtrasCommands, planSkillExport, readExtrasCatalog, readSkillCatalog, renderExportedSkill, } from "../lib/skill-export.mjs";
const REPO_ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const INSTALL = join(REPO_ROOT, "bin", "install.mjs");
const RT = "/home/u/.claude/instincts/runtime/9.9.9";
const HOME = "/home/u";
const ROOT = "/work/repo";
const PLACEHOLDER = "${CLAUDE_PLUGIN_ROOT}";
const roots = [];
after(() => {
    for (const root of roots)
        rmSync(root, { recursive: true, force: true });
});
function temp(prefix) {
    const root = realpathSync(mkdtempSync(join(tmpdir(), prefix)));
    roots.push(root);
    return root;
}
const slashed = (path) => path.replace(/\\/g, "/");
function ctx(over = {}, files = {}) {
    return {
        scope: "project", runtimeDir: RT, projectRoot: ROOT, home: HOME, platform: "linux", env: {}, failClosed: false,
        read: (path) => (Object.hasOwn(files, path) ? files[path] : null),
        listDir: () => [],
        documentsDir: () => null,
        ...over,
    };
}
const skill = (name, body = "Body.\n") => `---\nname: ${name}\ndescription: The ${name} skill.\n---\n\n${body}`;
const CORE = {
    skills: [{ name: "gateguard", text: skill("gateguard") }, { name: "ship", text: skill("ship") }],
    commands: [{ name: "ship", text: skill("ship", "The ship command.\n") }, { name: "dashboard", text: skill("dashboard") }],
};
// Two optional skills, one with a same-name command, and one command with no skill of its name.
const OPTIONAL = {
    skills: [
        { name: "opt-floor", text: skill("opt-floor") },
        { name: "opt-router", text: skill("opt-router", `Run \`node "${PLACEHOLDER}/scripts/opt-script.mjs"\`.\n`) },
    ],
    commands: [{ name: "opt-router", text: skill("opt-router", "The opt-router command.\n") }, { name: "opt-setting", text: skill("opt-setting") }],
};
const NONE = { skills: [], commands: [] };
// No command files of their own: their commands are copied as skills (skill-export.test.mts pins the list).
const COMMANDS_AS_SKILLS = ["codex", "copilot", "devin", "kiro", "goose", "amp"];
const names = (plan) => plan.files.map((file) => file.name);
// The lines that speak about the optional plugin: the rule is one per install.
const aboutExtras = (lines) => lines.filter((line) => line.includes(EXTRAS_PLUGIN_NAME) || line.includes("--extras"));
describe("the optional plugin's name", () => {
    it("is ci-extras, beside the default plugin and not the same", () => {
        assert.equal(EXTRAS_PLUGIN_NAME, "ci-extras");
        assert.notEqual(EXTRAS_PLUGIN_NAME, PACKAGE_NAME);
    });
});
describe("parseHookArgs and --extras", () => {
    it("is not one of the flags that need --hooks, so the Claude Code install takes `install --extras` as it takes `install`", () => {
        for (const argv of [["install"], ["install", "--mode", "expert"], ["install", "--target", "gemini,codex"], ["--uninstall"], ["install", "--pack", "react"]]) {
            assert.deepEqual(parseHookArgs([...argv, "--extras"]), { mode: "none" }, argv.join(" "));
            assert.deepEqual(parseHookArgs(["--extras", ...argv]), { mode: "none" }, argv.join(" "));
        }
    });
    it("changes no refusal: an agent with no rules-only install still needs --hooks, with or without it", () => {
        for (const argv of [["install", "--target", "qwen"], ["install", "--dry-run"], ["install", "--hooks"], ["install", "--target", "claude", "--hooks"]]) {
            const plain = parseHookArgs(argv);
            assert.equal(plain.mode, "error", argv.join(" "));
            assert.deepEqual(parseHookArgs([...argv, "--extras"]), plain, argv.join(" "));
        }
    });
    it("is carried by a --hooks install, false when not given", () => {
        const without = parseHookArgs(["install", "--target", "codex", "--hooks"]);
        assert.ok(without.mode === "install");
        assert.equal(without.extras, false);
        for (const argv of [["install", "--target", "codex", "--hooks", "--extras"], ["install", "--extras", "--target", "codex", "--hooks", "--scope", "user"]]) {
            const parsed = parseHookArgs(argv);
            assert.ok(parsed.mode === "install", argv.join(" "));
            assert.equal(parsed.extras, true, argv.join(" "));
            assert.deepEqual(parsed.agents, ["codex"]);
        }
    });
});
describe("the one line about the optional plugin", () => {
    it("says nothing when the package has nothing optional and nobody asked", () => {
        assert.equal(extrasLine("skills", false, [], []), null);
        assert.equal(extrasLine("commands", false, [], []), null);
    });
    it("says --extras added nothing when the package has nothing optional", () => {
        assert.equal(extrasLine("skills", true, [], []), "--extras: this version has no optional skills (ci-extras) to add.");
        assert.equal(extrasLine("commands", true, [], []), "--extras: this version has no optional commands (ci-extras) to add.");
    });
    it("names what --extras wrote, what an earlier install's copies were kept, and what a fresh install left out", () => {
        assert.equal(extrasLine("skills", true, ["a", "b"], []), "--extras: optional skills (ci-extras) written: a, b.");
        assert.equal(extrasLine("skills", true, [], ["a"]), "--extras: no optional skills (ci-extras) written: a (see the lines about each).");
        assert.equal(extrasLine("skills", false, ["a"], []), "Optional skills (ci-extras) kept from an earlier install and refreshed: a.");
        assert.equal(extrasLine("commands", false, ["/a"], ["/b", "/c"]), "Optional commands (ci-extras) kept from an earlier install and refreshed: /a. Not installed: /b, /c; --extras adds them.");
        assert.equal(extrasLine("commands", false, [], ["/a", "/b"]), "Optional commands (ci-extras) not installed: /a, /b. Add them with --extras.");
    });
    it("is one line in every case", () => {
        for (const add of [true, false]) {
            for (const [written, left] of [[[], []], [["a"], []], [[], ["a"]], [["a"], ["b"]]]) {
                const line = extrasLine("skills", add, written, left);
                if (line !== null)
                    assert.ok(!line.includes("\n"), line);
            }
        }
    });
});
describe("readExtrasCatalog", () => {
    function pkg() {
        const root = temp("ci-opt-catalog-");
        const core = join(root, "plugins", PACKAGE_NAME);
        mkdirSync(join(core, "skills", "ship"), { recursive: true });
        mkdirSync(join(core, "commands"), { recursive: true });
        writeFileSync(join(core, "skills", "ship", "SKILL.md"), skill("ship"));
        writeFileSync(join(core, "commands", "ship.md"), skill("ship"));
        writeFileSync(join(core, "commands", "dashboard.md"), skill("dashboard"));
        return root;
    }
    const extrasDir = (root) => join(root, "plugins", EXTRAS_PLUGIN_NAME);
    function put(root, kind, name) {
        const file = kind === "skill" ? join(extrasDir(root), "skills", name, "SKILL.md") : join(extrasDir(root), "commands", `${name}.md`);
        mkdirSync(join(file, ".."), { recursive: true });
        writeFileSync(file, skill(name));
    }
    it("is empty for a package with no optional plugin, and for one with an empty plugin dir", () => {
        const root = pkg();
        const core = readSkillCatalog(root);
        assert.deepEqual(readExtrasCatalog(root, core), NONE);
        mkdirSync(extrasDir(root), { recursive: true });
        assert.deepEqual(readExtrasCatalog(root, core), NONE);
    });
    it("reads the optional plugin's skills and commands, sorted, and skips the skills index", () => {
        const root = pkg();
        put(root, "skill", "opt-router");
        put(root, "skill", "opt-floor");
        put(root, "command", "opt-setting");
        put(root, "command", "opt-router");
        writeFileSync(join(extrasDir(root), "skills", "README.md"), "# index\n");
        writeFileSync(join(extrasDir(root), "commands", "notes.txt"), "not a command\n");
        const extras = readExtrasCatalog(root, readSkillCatalog(root));
        assert.deepEqual(extras.skills.map((entry) => entry.name), ["opt-floor", "opt-router"]);
        assert.deepEqual(extras.commands.map((entry) => entry.name), ["opt-router", "opt-setting"]);
        assert.equal(extras.skills[1].text, skill("opt-router"));
    });
    it("reads a plugin that has commands and no skills", () => {
        const root = pkg();
        put(root, "command", "opt-setting");
        const extras = readExtrasCatalog(root, readSkillCatalog(root));
        assert.deepEqual(extras.skills, []);
        assert.deepEqual(extras.commands.map((entry) => entry.name), ["opt-setting"]);
    });
    it("leaves the default catalog as it was: the optional names are not in it", () => {
        const root = pkg();
        put(root, "skill", "opt-router");
        put(root, "command", "opt-setting");
        const core = readSkillCatalog(root);
        assert.deepEqual(core.skills.map((entry) => entry.name), ["ship"]);
        assert.deepEqual(core.commands.map((entry) => entry.name), ["dashboard", "ship"]);
    });
    it("refuses a name both plugins carry, as a skill or as a command, in either order", () => {
        const cases = [["skill", "ship"], ["command", "ship"], ["command", "dashboard"], ["skill", "dashboard"]];
        for (const [kind, name] of cases) {
            const root = pkg();
            put(root, kind, name);
            assert.throws(() => readExtrasCatalog(root, readSkillCatalog(root)), new RegExp(`${name}.*(both|twice)`), `${kind} ${name}`);
        }
    });
    it("refuses an optional skill dir that holds more than SKILL.md, and a malformed optional skill", () => {
        const root = pkg();
        put(root, "skill", "opt-router");
        writeFileSync(join(extrasDir(root), "skills", "opt-router", "asset.txt"), "x\n");
        assert.throws(() => readExtrasCatalog(root, readSkillCatalog(root)), /asset\.txt/);
        const other = pkg();
        mkdirSync(join(extrasDir(other), "skills", "opt-router"), { recursive: true });
        writeFileSync(join(extrasDir(other), "skills", "opt-router", "SKILL.md"), "no frontmatter\n");
        assert.throws(() => readExtrasCatalog(other, readSkillCatalog(other)), /opt-router/);
    });
});
describe("planSkillExport and the optional catalog", () => {
    it("plans what it planned before when the package has nothing optional and --extras was not given", () => {
        for (const agent of SKILL_EXPORT_AGENTS) {
            for (const scope of ["project", "user"]) {
                assert.deepEqual(planSkillExport(agent, ctx({ scope }), CORE, { catalog: NONE, add: false }), planSkillExport(agent, ctx({ scope }), CORE), `${agent} ${scope}`);
            }
        }
    });
    it("with --extras and nothing optional in the package: the same files, and one more line that says so", () => {
        for (const agent of SKILL_EXPORT_AGENTS) {
            const plain = planSkillExport(agent, ctx(), CORE);
            const asked = planSkillExport(agent, ctx(), CORE, { catalog: NONE, add: true });
            assert.deepEqual(asked.files, plain.files, agent);
            assert.deepEqual(asked.warnings, plain.warnings, agent);
            assert.deepEqual(aboutExtras(asked.notes), ["--extras: this version has no optional skills (ci-extras) to add."], agent);
            assert.equal(asked.notes.length, plain.notes.length + 1, agent);
        }
    });
    it("a fresh install gets the default set only, and one line names what --extras would add", () => {
        for (const agent of SKILL_EXPORT_AGENTS) {
            const plain = planSkillExport(agent, ctx(), CORE);
            const fresh = planSkillExport(agent, ctx(), CORE, { catalog: OPTIONAL, add: false });
            assert.deepEqual(fresh.files, plain.files, agent);
            const optional = COMMANDS_AS_SKILLS.includes(agent) ? "opt-floor, opt-router, opt-setting" : "opt-floor, opt-router";
            assert.deepEqual(aboutExtras(fresh.notes), [`Optional skills (ci-extras) not installed: ${optional}. Add them with --extras.`], agent);
        }
    });
    it("--extras adds every optional skill, and the optional commands with no same-name skill where the agent has no command files", () => {
        for (const agent of SKILL_EXPORT_AGENTS) {
            const plain = planSkillExport(agent, ctx(), CORE);
            const asked = planSkillExport(agent, ctx(), CORE, { catalog: OPTIONAL, add: true });
            const optional = COMMANDS_AS_SKILLS.includes(agent) ? ["opt-floor", "opt-router", "opt-setting"] : ["opt-floor", "opt-router"];
            assert.deepEqual(names(asked), [...names(plain), ...optional], agent);
            assert.equal(new Set(asked.files.map((file) => file.path)).size, asked.files.length, `${agent}: one write per path`);
            for (const file of asked.files.filter((entry) => optional.includes(entry.name))) {
                assert.equal(file.path, `${asked.dir}/${file.name}/SKILL.md`, agent);
                assert.equal(file.created, true, agent);
                assert.ok(file.content.includes(SKILL_MARK), agent);
            }
            const router = asked.files.find((file) => file.name === "opt-router");
            assert.ok(router.content.includes(`node "${RT}/scripts/opt-script.mjs"`), `${agent}: the script path points at the runtime`);
            assert.ok(!router.content.includes("The opt-router command."), `${agent}: the skill wins over a same-name command`);
            assert.deepEqual(aboutExtras(asked.notes), [`--extras: optional skills (ci-extras) written: ${optional.join(", ")}.`], agent);
        }
    });
    it("without --extras it keeps and refreshes an optional copy an earlier install wrote, and only that one", () => {
        const kept = `${ROOT}/.qwen/skills/opt-floor/SKILL.md`;
        const old = renderExportedSkill(skill("opt-floor", "old\n"), "/old/runtime");
        const plan = planSkillExport("qwen", ctx({}, { [kept]: old }), CORE, { catalog: OPTIONAL, add: false });
        assert.deepEqual(names(plan), ["gateguard", "ship", "opt-floor"]);
        const file = plan.files.find((entry) => entry.name === "opt-floor");
        assert.equal(file.created, false);
        assert.equal(file.content, renderExportedSkill(skill("opt-floor"), RT), "the copy is rewritten from this package");
        assert.deepEqual(aboutExtras(plan.notes), ["Optional skills (ci-extras) kept from an earlier install and refreshed: opt-floor. Not installed: opt-router; --extras adds them."]);
    });
    it("keeps an optional command an earlier install copied as a skill, for an agent with no command files", () => {
        const kept = `${HOME}/.agents/skills/opt-setting/SKILL.md`;
        const plan = planSkillExport("codex", ctx({ scope: "user" }, { [kept]: renderExportedSkill(skill("opt-setting", "old\n"), "/old") }), CORE, { catalog: OPTIONAL, add: false });
        assert.deepEqual(names(plan), ["gateguard", "ship", "dashboard", "opt-setting"]);
        assert.deepEqual(aboutExtras(plan.notes), ["Optional skills (ci-extras) kept from an earlier install and refreshed: opt-setting. Not installed: opt-floor, opt-router; --extras adds them."]);
    });
    it("does not take a same-name file it did not write for an earlier install: not kept, not overwritten, no warning", () => {
        const theirs = `${ROOT}/.qwen/skills/opt-floor/SKILL.md`;
        const files = { [theirs]: skill("opt-floor", "Mine.\n") };
        const plain = planSkillExport("qwen", ctx({}, files), CORE);
        const plan = planSkillExport("qwen", ctx({}, files), CORE, { catalog: OPTIONAL, add: false });
        assert.deepEqual(plan.files, plain.files);
        assert.deepEqual(plan.warnings, plain.warnings);
        assert.deepEqual(aboutExtras(plan.notes), ["Optional skills (ci-extras) not installed: opt-floor, opt-router. Add them with --extras."]);
    });
    it("with --extras a same-name file it did not write stays, with the warning the default skills get", () => {
        const theirs = `${ROOT}/.qwen/skills/opt-floor/SKILL.md`;
        const plan = planSkillExport("qwen", ctx({}, { [theirs]: skill("opt-floor", "Mine.\n") }), CORE, { catalog: OPTIONAL, add: true });
        assert.deepEqual(names(plan), ["gateguard", "ship", "opt-router"]);
        assert.ok(plan.warnings.some((warning) => warning.includes(theirs) && warning.includes("opt-floor")));
        assert.deepEqual(aboutExtras(plan.notes), ["--extras: optional skills (ci-extras) written: opt-router."]);
    });
    it("the install planner turns each optional copy into an owned write the ledger records, and none when the context has no optional catalog", () => {
        const without = planAgentInstall("codex", ctx({ catalog: CORE }));
        assert.deepEqual(without.writes.filter((write) => write.skill !== undefined).map((write) => write.skill), ["gateguard", "ship", "dashboard"]);
        assert.deepEqual(aboutExtras(without.notes), []);
        const plan = planAgentInstall("codex", ctx({ catalog: CORE, extras: { catalog: OPTIONAL, add: true } }));
        assert.equal(plan.error, undefined);
        const skills = plan.writes.filter((write) => write.skill !== undefined);
        assert.deepEqual(skills.map((write) => write.skill), ["gateguard", "ship", "dashboard", "opt-floor", "opt-router", "opt-setting"]);
        for (const write of skills)
            assert.match(write.script?.sha256 ?? "", /^[0-9a-f]{64}$/);
        assert.equal(aboutExtras(plan.notes).length, 1);
    });
});
describe("planExtrasCommands", () => {
    const LIST = ["opt-router.md", "opt-setting.md"];
    const has = (bundled, installed) => ({ bundled: (file) => bundled.includes(file), installed: (file) => installed.includes(file) });
    it("copies nothing and says nothing for a package with no optional plugin", () => {
        assert.deepEqual(planExtrasCommands(LIST, false, has([], [])), { copy: [], line: null });
        assert.deepEqual(planExtrasCommands(LIST, false, has([], LIST)), { copy: [], line: null }, "a copy the default list still writes is not the optional plugin's");
    });
    it("with --extras and no optional plugin: copies nothing, one line", () => {
        assert.deepEqual(planExtrasCommands(LIST, true, has([], [])), { copy: [], line: "--extras: this version has no optional commands (ci-extras) to add." });
    });
    it("a fresh install copies none of them and names what --extras would add", () => {
        assert.deepEqual(planExtrasCommands(LIST, false, has(LIST, [])), { copy: [], line: "Optional commands (ci-extras) not installed: /opt-router, /opt-setting. Add them with --extras." });
    });
    it("--extras copies every listed command the optional plugin carries, and no other file of it", () => {
        assert.deepEqual(planExtrasCommands(LIST, true, has([...LIST, "unlisted.md"], [])), { copy: LIST, line: "--extras: optional commands (ci-extras) written: /opt-router, /opt-setting." });
        assert.deepEqual(planExtrasCommands(LIST, true, has(["opt-setting.md"], [])).copy, ["opt-setting.md"], "a listed name that has not moved yet is left to the default list");
    });
    it("without --extras it keeps what an earlier install wrote, and only that", () => {
        assert.deepEqual(planExtrasCommands(LIST, false, has(LIST, ["opt-setting.md"])), {
            copy: ["opt-setting.md"],
            line: "Optional commands (ci-extras) kept from an earlier install and refreshed: /opt-setting. Not installed: /opt-router; --extras adds them.",
        });
        assert.deepEqual(planExtrasCommands(LIST, false, has(LIST, LIST)), { copy: LIST, line: "Optional commands (ci-extras) kept from an earlier install and refreshed: /opt-router, /opt-setting." });
    });
});
// A package root with what a --hooks install copies and reads, and nothing else:
// placeholders for the runtime parts, a default plugin of one skill and two
// commands, and (when asked) an optional plugin.
function hookPackage(withExtras) {
    const pkg = temp("ci-opt-pkg-");
    for (const part of ["hooks", "bin", "lib", "instinct-packs", join("templates", "planning-with-files"), "scripts"]) {
        mkdirSync(join(pkg, part), { recursive: true });
        writeFileSync(join(pkg, part, "placeholder.txt"), `${part}\n`);
    }
    writeFileSync(join(pkg, "package.json"), "{}\n");
    writeFileSync(join(pkg, "scripts", "core-script.mjs"), "// core\n");
    writeFileSync(join(pkg, "scripts", "README.md"), "# core scripts\n");
    const core = join(pkg, "plugins", PACKAGE_NAME);
    mkdirSync(join(core, "skills", "ship"), { recursive: true });
    mkdirSync(join(core, "commands"), { recursive: true });
    writeFileSync(join(core, "skills", "ship", "SKILL.md"), skill("ship"));
    writeFileSync(join(core, "commands", "ship.md"), skill("ship", "The ship command.\n"));
    writeFileSync(join(core, "commands", "dashboard.md"), skill("dashboard"));
    if (withExtras)
        addExtras(pkg);
    return pkg;
}
function addExtras(pkg, body = `Run \`node "${PLACEHOLDER}/scripts/opt-script.mjs"\`.\n`) {
    const extras = join(pkg, "plugins", EXTRAS_PLUGIN_NAME);
    mkdirSync(join(extras, "skills", "opt-router"), { recursive: true });
    mkdirSync(join(extras, "commands"), { recursive: true });
    mkdirSync(join(extras, "scripts"), { recursive: true });
    writeFileSync(join(extras, "skills", "opt-router", "SKILL.md"), skill("opt-router", body));
    writeFileSync(join(extras, "commands", "opt-router.md"), skill("opt-router", "The opt-router command.\n"));
    writeFileSync(join(extras, "commands", "opt-setting.md"), skill("opt-setting"));
    writeFileSync(join(extras, "scripts", "opt-script.mjs"), "// optional\n");
    writeFileSync(join(extras, "scripts", "README.md"), "# optional scripts\n");
}
describe("the runtime copy and the optional plugin's scripts", () => {
    it("holds the package's scripts and nothing more when the package has no optional plugin", () => {
        const pkg = hookPackage(false);
        const rt = installRuntime(pkg, temp("ci-opt-rt-"), "9.9.9");
        assert.deepEqual(readdirSync(join(rt, "scripts")).sort(), readdirSync(join(pkg, "scripts")).sort());
    });
    it("also holds the optional plugin's scripts, in the one scripts/ dir the rewritten paths point at, without its README", () => {
        const pkg = hookPackage(true);
        const rt = installRuntime(pkg, temp("ci-opt-rt-"), "9.9.9");
        assert.deepEqual(readdirSync(join(rt, "scripts")).sort(), ["README.md", "core-script.mjs", "opt-script.mjs", "placeholder.txt"]);
        assert.equal(readFileSync(join(rt, "scripts", "opt-script.mjs"), "utf8"), "// optional\n");
        assert.equal(readFileSync(join(rt, "scripts", "README.md"), "utf8"), "# core scripts\n", "the package's own README stays");
        assert.ok(!existsSync(join(rt, "plugins")), "only the scripts come over");
    });
    it("refuses a script name both carry, and leaves the runtime that was there", () => {
        const pkg = hookPackage(true);
        const instincts = temp("ci-opt-rt-");
        const rt = installRuntime(pkg, instincts, "9.9.9");
        writeFileSync(join(pkg, "plugins", EXTRAS_PLUGIN_NAME, "scripts", "core-script.mjs"), "// clash\n");
        assert.throws(() => installRuntime(pkg, instincts, "9.9.9"), /core-script\.mjs/);
        assert.equal(readFileSync(join(rt, "scripts", "core-script.mjs"), "utf8"), "// core\n");
        assert.deepEqual(readdirSync(join(instincts, "runtime")), ["9.9.9"], "no staging dir is left behind");
    });
});
describe("install --target <agent> --hooks --extras on a fixture package", () => {
    function hookIo(root, pkg, lines) {
        const home = join(root, "home");
        return {
            home, projectRoot: join(root, "proj"), packageRoot: pkg, version: "9.9.9", platform: process.platform, env: {}, instinctsRoot: join(home, ".claude", "instincts"),
            documentsDir: () => null, skillMd: () => skill("x"), out: (line) => lines.push(line), err: (line) => lines.push(`ERR ${line}`),
        };
    }
    function hookRun(root, pkg, argv) {
        const lines = [];
        const args = parseHookArgs(argv);
        assert.ok(args.mode === "install" || args.mode === "uninstall", argv.join(" "));
        const code = (args.mode === "install" ? runHookInstall : runHookUninstall)(args, hookIo(root, pkg, lines));
        return { code, lines };
    }
    function scene(prefix) {
        const root = temp(prefix);
        mkdirSync(join(root, "home"), { recursive: true });
        return { root, skills: join(root, "home", ".agents", "skills"), rt: slashed(join(root, "home", ".claude", "instincts", "runtime", "9.9.9")) };
    }
    const INSTALL_CODEX = ["install", "--target", "codex", "--hooks", "--scope", "user"];
    const recorded = (root) => {
        const ledger = parseLedger(readFileSync(join(root, "home", ".claude", "instincts", "global", "install-ledger.json"), "utf8"));
        assert.ok(ledger !== null);
        return ledger.entries.flatMap((entry) => entry.files.filter((file) => file.skill !== undefined).map((file) => file.skill)).sort();
    };
    it("a fresh install writes the default skills only, and one line names the optional ones", () => {
        const { root, skills } = scene("ci-opt-fresh-");
        const out = hookRun(root, hookPackage(true), INSTALL_CODEX);
        assert.equal(out.code, 0, out.lines.join("\n"));
        assert.deepEqual(readdirSync(skills).sort(), ["dashboard", "ship"]);
        assert.deepEqual(aboutExtras(out.lines), ["  ℹ Optional skills (ci-extras) not installed: opt-router, opt-setting. Add them with --extras."]);
        assert.deepEqual(recorded(root), ["dashboard", "ship"]);
    });
    it("--extras writes the optional skills too, marked, with their script in the runtime, recorded in the ledger, and says so once", () => {
        const { root, skills, rt } = scene("ci-opt-add-");
        const out = hookRun(root, hookPackage(true), [...INSTALL_CODEX, "--extras"]);
        assert.equal(out.code, 0, out.lines.join("\n"));
        assert.deepEqual(readdirSync(skills).sort(), ["dashboard", "opt-router", "opt-setting", "ship"]);
        const router = readFileSync(join(skills, "opt-router", "SKILL.md"), "utf8");
        assert.ok(router.includes(SKILL_MARK));
        assert.ok(router.includes(`node "${rt}/scripts/opt-script.mjs"`), router);
        assert.ok(existsSync(join(rt, "scripts", "opt-script.mjs")), "the path the copy names exists");
        assert.ok(out.lines.some((line) => /codex → 4 skills in /.test(line)), out.lines.join("\n"));
        assert.deepEqual(aboutExtras(out.lines), ["  ℹ --extras: optional skills (ci-extras) written: opt-router, opt-setting."]);
        assert.deepEqual(recorded(root), ["dashboard", "opt-router", "opt-setting", "ship"]);
    });
    it("a later install without --extras keeps the optional copies, rewrites them from the new package, and still records them", () => {
        const { root, skills } = scene("ci-opt-keep-");
        const pkg = hookPackage(true);
        assert.equal(hookRun(root, pkg, [...INSTALL_CODEX, "--extras"]).code, 0);
        addExtras(pkg, "Second edition.\n");
        const again = hookRun(root, pkg, INSTALL_CODEX);
        assert.equal(again.code, 0, again.lines.join("\n"));
        assert.deepEqual(readdirSync(skills).sort(), ["dashboard", "opt-router", "opt-setting", "ship"]);
        const router = readFileSync(join(skills, "opt-router", "SKILL.md"), "utf8");
        assert.ok(router.includes("Second edition.") && router.includes(SKILL_MARK), router);
        assert.deepEqual(aboutExtras(again.lines), ["  ℹ Optional skills (ci-extras) kept from an earlier install and refreshed: opt-router, opt-setting."]);
        assert.deepEqual(recorded(root), ["dashboard", "opt-router", "opt-setting", "ship"]);
    });
    it("the uninstall removes the optional copies with the rest, after --extras and after a kept reinstall", () => {
        for (const reinstall of [false, true]) {
            const { root, skills } = scene("ci-opt-gone-");
            const pkg = hookPackage(true);
            assert.equal(hookRun(root, pkg, [...INSTALL_CODEX, "--extras"]).code, 0);
            if (reinstall)
                assert.equal(hookRun(root, pkg, INSTALL_CODEX).code, 0);
            const gone = hookRun(root, pkg, ["--uninstall", "--target", "codex", "--scope", "user"]);
            assert.equal(gone.code, 0, gone.lines.join("\n"));
            assert.ok(gone.lines.includes("  ✓ deleted 4 skill copies"), gone.lines.join("\n"));
            assert.deepEqual(readdirSync(skills), [], `reinstall ${reinstall}`);
        }
    });
    it("the dry run counts the optional skills, prints the line, and writes nothing", () => {
        const { root } = scene("ci-opt-dry-");
        const out = hookRun(root, hookPackage(true), [...INSTALL_CODEX, "--extras", "--dry-run"]);
        assert.equal(out.code, 0, out.lines.join("\n"));
        assert.ok(out.lines.some((line) => /would write 4 skills to .*\.agents\/skills \(codex\)/.test(line)), out.lines.join("\n"));
        assert.equal(aboutExtras(out.lines).length, 1);
        assert.deepEqual(readdirSync(join(root, "home")), []);
    });
    it("an agent with command files of its own gets the optional skill and not the optional commands", () => {
        const { root } = scene("ci-opt-qwen-");
        const out = hookRun(root, hookPackage(true), ["install", "--target", "qwen", "--hooks", "--scope", "user", "--extras"]);
        assert.equal(out.code, 0, out.lines.join("\n"));
        assert.deepEqual(readdirSync(join(root, "home", ".qwen", "skills")).sort(), ["opt-router", "ship"]);
        assert.deepEqual(aboutExtras(out.lines), ["  ℹ --extras: optional skills (ci-extras) written: opt-router."]);
    });
    it("against a package with no optional plugin, --extras writes what a plain install writes and says it added nothing", () => {
        const pkg = hookPackage(false);
        const plain = scene("ci-opt-none-");
        const asked = scene("ci-opt-none-");
        const plainOut = hookRun(plain.root, pkg, INSTALL_CODEX);
        const askedOut = hookRun(asked.root, pkg, [...INSTALL_CODEX, "--extras"]);
        assert.equal(plainOut.code, 0, plainOut.lines.join("\n"));
        assert.equal(askedOut.code, 0, askedOut.lines.join("\n"));
        assert.deepEqual(aboutExtras(plainOut.lines), [], "a plain install says nothing about a plugin the package does not have");
        assert.deepEqual(aboutExtras(askedOut.lines), ["  ℹ --extras: this version has no optional skills (ci-extras) to add."]);
        assert.deepEqual(readdirSync(asked.skills).sort(), readdirSync(plain.skills).sort());
        assert.deepEqual(readdirSync(join(asked.rt, "scripts")).sort(), readdirSync(join(plain.rt, "scripts")).sort());
        const rootless = (lines, root) => lines.map((line) => slashed(line).split(slashed(root)).join(""));
        assert.deepEqual(rootless(askedOut.lines.filter((line) => aboutExtras([line]).length === 0), asked.root), rootless(plainOut.lines, plain.root), "every other line is the plain install's");
    });
    it("refuses to install, writing nothing, when the optional plugin carries a name the default plugin has", () => {
        const { root } = scene("ci-opt-dup-");
        const pkg = hookPackage(true);
        writeFileSync(join(pkg, "plugins", EXTRAS_PLUGIN_NAME, "commands", "dashboard.md"), skill("dashboard"));
        const out = hookRun(root, pkg, INSTALL_CODEX);
        assert.equal(out.code, 1);
        assert.ok(out.lines.some((line) => line.startsWith("ERR") && line.includes("dashboard")), out.lines.join("\n"));
        assert.ok(out.lines.includes("ERR Nothing was written."));
        assert.deepEqual(readdirSync(join(root, "home")), []);
    });
});
// A copy of the package parts the Claude Code install reads, so the installer
// that runs is the built one and the package root is the fixture's. `moved`
// puts /superpowers where the optional plugin keeps its commands and takes it
// out of commands/, which is what the tree looks like once the command has moved.
function claudePackage(moved) {
    const pkg = temp("ci-opt-claude-pkg-");
    for (const part of ["bin", "lib", "hooks", "commands", "skills"])
        cpSync(join(REPO_ROOT, part), join(pkg, part), { recursive: true });
    for (const file of ["SKILL.md", "package.json"])
        cpSync(join(REPO_ROOT, file), join(pkg, file));
    if (moved) {
        rmSync(join(pkg, "commands", "superpowers.md"), { force: true });
        setBundledSuperpowers(pkg, "first edition");
    }
    return pkg;
}
function setBundledSuperpowers(pkg, body) {
    const dir = join(pkg, "plugins", EXTRAS_PLUGIN_NAME, "commands");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "superpowers.md"), `---\nname: superpowers\ndescription: fixture\n---\n\n${body}\n`);
    writeFileSync(join(dir, "unlisted-extra.md"), "---\nname: unlisted-extra\ndescription: fixture\n---\n");
}
describe("install --extras for Claude Code (spawned, fixture package)", () => {
    function run(pkg, home, args) {
        const env = {};
        for (const [key, value] of Object.entries(process.env)) {
            if (["path", "pathext", "systemroot", "comspec", "temp", "tmp", "windir", "systemdrive"].includes(key.toLowerCase()) && value !== undefined)
                env[key] = value;
        }
        Object.assign(env, { HOME: home, USERPROFILE: home, APPDATA: join(home, "AppData", "Roaming"), CLAUDE_CI_UPDATE_CHECK: "off", GIT_CEILING_DIRECTORIES: join(home, "..") });
        const pathKey = Object.keys(env).find((key) => key.toLowerCase() === "path") ?? "PATH";
        env[pathKey] = `${join(home, "nobin")}${delimiter}${env[pathKey] ?? ""}`;
        const result = spawnSync(process.execPath, [join(pkg, "bin", "install.mjs"), ...args], { cwd: home, env, encoding: "utf8", timeout: 60_000 });
        return { status: result.status, stdout: result.stdout, stderr: result.stderr, lines: `${result.stdout}\n${result.stderr}`.split(/\r?\n/) };
    }
    function freshHome(prefix) {
        const home = join(temp(prefix), "home");
        mkdirSync(join(home, ".claude"), { recursive: true });
        return { home, commands: join(home, ".claude", "commands") };
    }
    const BUNDLED = (pkg) => readFileSync(join(pkg, "plugins", EXTRAS_PLUGIN_NAME, "commands", "superpowers.md"), "utf8");
    it("against a package with no optional plugin, `install --extras` exits 0 without --hooks, writes the commands a plain install writes, and says it added nothing", () => {
        const pkg = claudePackage(false);
        const plain = freshHome("ci-opt-claude-plain-");
        const asked = freshHome("ci-opt-claude-asked-");
        const plainOut = run(pkg, plain.home, ["install"]);
        const askedOut = run(pkg, asked.home, ["install", "--extras"]);
        assert.equal(plainOut.status, 0, plainOut.stderr);
        assert.equal(askedOut.status, 0, askedOut.stderr);
        assert.doesNotMatch(askedOut.stderr, /needs --hooks/);
        assert.ok(readdirSync(plain.commands).includes("continuous-improvement.md"));
        assert.deepEqual(readdirSync(asked.commands).sort(), readdirSync(plain.commands).sort());
        assert.deepEqual(aboutExtras(plainOut.lines), [], "a plain install says nothing about a plugin the package does not have");
        assert.deepEqual(aboutExtras(askedOut.lines), ["  ℹ --extras: this version has no optional commands (ci-extras) to add."]);
    });
    it("a fresh install leaves a moved command out, and one line says --extras adds it", () => {
        const pkg = claudePackage(true);
        const { home, commands } = freshHome("ci-opt-claude-fresh-");
        const out = run(pkg, home, ["install"]);
        assert.equal(out.status, 0, out.stderr);
        assert.ok(existsSync(join(commands, "continuous-improvement.md")));
        assert.ok(!existsSync(join(commands, "superpowers.md")));
        assert.ok(!existsSync(join(commands, "unlisted-extra.md")));
        assert.deepEqual(aboutExtras(out.lines), ["  ℹ Optional commands (ci-extras) not installed: /superpowers. Add them with --extras."]);
    });
    it("--extras copies the moved command from the optional plugin, and only the commands this installer lists", () => {
        const pkg = claudePackage(true);
        const { home, commands } = freshHome("ci-opt-claude-add-");
        const out = run(pkg, home, ["install", "--extras"]);
        assert.equal(out.status, 0, out.stderr);
        assert.equal(readFileSync(join(commands, "superpowers.md"), "utf8"), BUNDLED(pkg));
        assert.ok(!existsSync(join(commands, "unlisted-extra.md")));
        assert.ok(existsSync(join(commands, "continuous-improvement.md")));
        assert.deepEqual(aboutExtras(out.lines), ["  ℹ --extras: optional commands (ci-extras) written: /superpowers."]);
    });
    it("a later install without --extras keeps the command an earlier install wrote and rewrites it from the new package", () => {
        const pkg = claudePackage(true);
        const { home, commands } = freshHome("ci-opt-claude-keep-");
        assert.equal(run(pkg, home, ["install", "--extras"]).status, 0);
        setBundledSuperpowers(pkg, "second edition");
        const again = run(pkg, home, ["install"]);
        assert.equal(again.status, 0, again.stderr);
        assert.match(readFileSync(join(commands, "superpowers.md"), "utf8"), /second edition/);
        assert.deepEqual(aboutExtras(again.lines), ["  ℹ Optional commands (ci-extras) kept from an earlier install and refreshed: /superpowers."]);
    });
    it("an install from before the move counts as an earlier install: its copy is kept and refreshed", () => {
        const pkg = claudePackage(true);
        const { home, commands } = freshHome("ci-opt-claude-upgrade-");
        mkdirSync(commands, { recursive: true });
        writeFileSync(join(commands, "superpowers.md"), "the copy the last version wrote\n");
        const out = run(pkg, home, ["install"]);
        assert.equal(out.status, 0, out.stderr);
        assert.equal(readFileSync(join(commands, "superpowers.md"), "utf8"), BUNDLED(pkg));
        assert.equal(aboutExtras(out.lines).length, 1);
    });
    it("--uninstall removes the optional command with the rest, and keeps the user's own", () => {
        const pkg = claudePackage(true);
        const { home, commands } = freshHome("ci-opt-claude-gone-");
        assert.equal(run(pkg, home, ["install", "--extras"]).status, 0);
        writeFileSync(join(commands, "my-own-command.md"), "# mine\n");
        const gone = run(pkg, home, ["--uninstall"]);
        assert.equal(gone.status, 0, gone.stderr);
        assert.ok(gone.stdout.includes("Removed /superpowers command"), gone.stdout);
        assert.deepEqual(readdirSync(commands), ["my-own-command.md"]);
    });
    // The package itself, not a fixture: what this version gives a Claude Code
    // user. The lines are matched by their own words, because the path of this
    // checkout may itself contain the plugin's name.
    it("this package: a fresh install leaves /proceed-with-the-recommendation and /superpowers out, --extras writes the optional plugin's copies, a later install keeps them, and --uninstall removes them", () => {
        const moved = ["proceed-with-the-recommendation.md", "superpowers.md"];
        const optionalLines = (lines) => lines.filter((line) => /Optional commands \(ci-extras\)|--extras: /.test(line));
        const { home, commands } = freshHome("ci-opt-claude-live-");
        const fresh = run(REPO_ROOT, home, ["install"]);
        assert.equal(fresh.status, 0, fresh.stderr);
        assert.ok(existsSync(join(commands, "continuous-improvement.md")));
        for (const file of moved)
            assert.ok(!existsSync(join(commands, file)), `a fresh install wrote the optional command ${file}`);
        assert.equal(optionalLines(fresh.lines).length, 1, fresh.stdout);
        assert.match(optionalLines(fresh.lines)[0], /not installed: .*\/proceed-with-the-recommendation\b.*Add them with --extras\./);
        assert.match(optionalLines(fresh.lines)[0], /not installed: .*\/superpowers\b.*Add them with --extras\./);
        const asked = run(REPO_ROOT, home, ["install", "--extras"]);
        assert.equal(asked.status, 0, asked.stderr);
        for (const file of moved) {
            assert.equal(readFileSync(join(commands, file), "utf8"), readFileSync(join(REPO_ROOT, "plugins", EXTRAS_PLUGIN_NAME, "commands", file), "utf8"));
        }
        assert.equal(optionalLines(asked.lines).length, 1, asked.stdout);
        assert.match(optionalLines(asked.lines)[0], /--extras: optional commands \(ci-extras\) written: .*\/proceed-with-the-recommendation\b/);
        assert.match(optionalLines(asked.lines)[0], /--extras: optional commands \(ci-extras\) written: .*\/superpowers\b/);
        // Only the two this installer used to write: it never wrote the other two.
        for (const never of ["companion-preference.md", "model-forward.md"]) {
            assert.ok(!existsSync(join(commands, never)), `--extras wrote ${never}`);
        }
        const again = run(REPO_ROOT, home, ["install"]);
        assert.equal(again.status, 0, again.stderr);
        for (const file of moved)
            assert.ok(existsSync(join(commands, file)), `a later install without the flag dropped ${file}`);
        assert.match(optionalLines(again.lines).join("\n"), /kept from an earlier install and refreshed: .*\/proceed-with-the-recommendation\b/);
        assert.match(optionalLines(again.lines).join("\n"), /kept from an earlier install and refreshed: .*\/superpowers\b/);
        const gone = run(REPO_ROOT, home, ["--uninstall"]);
        assert.equal(gone.status, 0, gone.stderr);
        for (const file of moved)
            assert.ok(!existsSync(join(commands, file)), `the uninstall left ${file}`);
    });
    it("the help names the flag", () => {
        const result = spawnSync(process.execPath, [INSTALL, "--help"], { encoding: "utf8", timeout: 60_000 });
        assert.equal(result.status, 0, result.stderr);
        assert.match(result.stdout, /^ {2}--extras {2,}\S/m);
        assert.match(result.stdout.replace(/\s+/g, " "), /npx continuous-improvement install --extras/);
    });
});
