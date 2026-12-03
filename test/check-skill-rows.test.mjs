import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { checkSkillRows, deriveRowCounts, fixPins, PINS, ROW_TABLES } from "../bin/check-skill-rows.mjs";
const __dirname = fileURLToPath(new URL(".", import.meta.url));
const REPO_ROOT = join(__dirname, "..");
const CHECKER = join(REPO_ROOT, "bin", "check-skill-rows.mjs");
/** The four tables and the count sentences, written for the skills and commands given. */
function docsFor(rowSkills, counts) {
    const names = counts.skills + counts.commands - counts.shared;
    const short = ["core | `continuous-improvement` | the loop | prose", ...rowSkills.map((s) => `2 | \`${s}\` | does it | prose`)];
    const full = ["1 | [`continuous-improvement`](../SKILL.md) | core | all 7 | loop | none", ...rowSkills.map((s, i) => `${i + 2} | [\`${s}\`](../skills/${s}.md) | 2 | 1 | does it | none`)];
    return {
        "docs/skills.md": [
            "# Skills",
            "",
            "## Skills: all of them, by tier",
            "",
            "| Tier | Skill | What | Backed by |",
            "|---|---|---|---|",
            ...short.map((r) => `| ${r} |`),
            "",
            `The ${counts.skills} skills and ${counts.commands} slash commands are prose.`,
            "",
            "## Full table",
            "",
            "| # | Skill | Tier | Law | What | Code |",
            "|---|---|---|---|---|---|",
            ...full.map((r) => `| ${r} |`),
            "",
            "## See also",
            "",
        ].join("\n"),
        "skills/README.md": [
            "# Source Skills",
            "",
            "## Tier 2",
            "",
            "| Skill | What | When |",
            "|---|---|---|",
            ...rowSkills.map((s) => `| \`${s}\` | does it | often |`),
            "",
            "## Ported skills and their upstream",
            "",
            "| Skill | Upstream |",
            "|---|---|",
            "| `not-a-skill` | elsewhere |",
            "",
        ].join("\n"),
        "CONTRIBUTING.md": [
            "# Contributing",
            "",
            "## Law Coverage Matrix",
            "",
            "| Law | Guidance | Code |",
            "|---|---|---|",
            `| **Law 1** | ${rowSkills.map((s) => `\`${s}\``).join(", ")}, \`/a-command\` | \`hooks/x.mjs\` |`,
            "",
            "## Release",
            "",
        ].join("\n"),
        "docs/using-this-plugin.md": `- **Skills and commands.** ${counts.skills} skills and ${counts.commands} slash commands.\n`,
        "docs/claude-code.md": [
            `| Skills / commands | ${counts.skills} / ${counts.commands} | 2 / 12 |`,
            `The plugin adds ${names} names to the listing: ${counts.skills} skills and ${counts.commands} commands, ${counts.shared} of which share a name.`,
            "",
        ].join("\n"),
        "docs/landing/index.html": [
            `<li><b>${counts.skills} skills, ${counts.commands} commands, ${counts.agents} agents.</b> Prose.</li>`,
            `<li><b>Skill and command listing:</b> ${names} names with descriptions.</li>`,
            "",
        ].join("\n"),
    };
}
/** A repository with a core skill, the skills and commands named, one agent, and the docs given. */
function setupRepo(skills, commands, docs) {
    const root = mkdtempSync(join(tmpdir(), "skill-rows-"));
    writeFileSync(join(root, "SKILL.md"), "---\nname: continuous-improvement\ntier: core\n---\n# core\n");
    for (const dir of ["skills", "commands", "agents"])
        mkdirSync(join(root, dir), { recursive: true });
    for (const name of skills)
        writeFileSync(join(root, "skills", `${name}.md`), `---\nname: ${name}\ntier: "2"\n---\n# ${name}\n`);
    for (const name of commands)
        writeFileSync(join(root, "commands", `${name}.md`), `---\nname: ${name}\n---\n`);
    writeFileSync(join(root, "agents", "reviewer.md"), "# reviewer\n");
    writeFileSync(join(root, "agents", "README.md"), "# agents\n");
    for (const [rel, content] of Object.entries(docs)) {
        mkdirSync(dirname(join(root, rel)), { recursive: true });
        writeFileSync(join(root, rel), content);
    }
    return root;
}
const COUNTS = { skills: 3, commands: 2, shared: 1, agents: 1 };
function withRepo(skills, commands, docs, run) {
    const root = setupRepo(skills, commands, docs);
    try {
        return run(root);
    }
    finally {
        rmSync(root, { recursive: true, force: true });
    }
}
describe("check-skill-rows: rows", () => {
    it("passes when every skill has its four rows and every count is right", () => {
        withRepo(["alpha", "beta"], ["alpha", "gamma"], docsFor(["alpha", "beta"], COUNTS), (root) => {
            assert.deepEqual(checkSkillRows(root), []);
        });
    });
    it("names each of the four tables that has no row for a new skill", () => {
        withRepo(["alpha", "beta"], ["alpha", "gamma"], docsFor(["alpha"], COUNTS), (root) => {
            const rows = checkSkillRows(root).filter((p) => /beta/.test(p));
            assert.equal(rows.length, ROW_TABLES.length, rows.join(" | "));
            for (const file of ["docs/skills.md", "skills/README.md", "CONTRIBUTING.md"]) {
                assert.ok(rows.some((p) => p.includes(file)), `${file} is named: ${rows.join(" | ")}`);
            }
        });
    });
    it("names a row left behind for a skill that is no longer on disk", () => {
        withRepo(["alpha"], ["alpha", "gamma"], docsFor(["alpha", "beta"], { ...COUNTS, skills: 2 }), (root) => {
            const left = checkSkillRows(root).filter((p) => /beta/.test(p));
            // The two tables of docs/skills.md and the tier tables. The matrix is read for missing names only.
            assert.equal(left.length, 3, left.join(" | "));
            assert.ok(left.every((p) => /no skill file/.test(p)), left.join(" | "));
        });
    });
    it("asks for the core skill in docs/skills.md only", () => {
        const docs = docsFor(["alpha", "beta"], COUNTS);
        docs["docs/skills.md"] = docs["docs/skills.md"].split("\n").filter((line) => !line.includes("`continuous-improvement`")).join("\n");
        withRepo(["alpha", "beta"], ["alpha", "gamma"], docs, (root) => {
            const problems = checkSkillRows(root);
            assert.equal(problems.length, 2, problems.join(" | "));
            assert.ok(problems.every((p) => p.includes("docs/skills.md") && p.includes("continuous-improvement")), problems.join(" | "));
        });
    });
    it("does not read a table outside the named sections", () => {
        // The ported-skills table of skills/README.md names `not-a-skill`, and the matrix names a command and a hook file.
        withRepo(["alpha", "beta"], ["alpha", "gamma"], docsFor(["alpha", "beta"], COUNTS), (root) => {
            assert.deepEqual(checkSkillRows(root).filter((p) => /not-a-skill|a-command|hooks/.test(p)), []);
        });
    });
    it("does not take a name in the matrix's last column, or under the table, for a row", () => {
        const docs = docsFor(["alpha", "beta"], COUNTS);
        docs["CONTRIBUTING.md"] = docsFor(["alpha"], COUNTS)["CONTRIBUTING.md"].replace("`hooks/x.mjs` |", "`hooks/x.mjs`, see `beta` |\n\nThe skill `beta` is covered elsewhere.");
        withRepo(["alpha", "beta"], ["alpha", "gamma"], docs, (root) => {
            const problems = checkSkillRows(root);
            assert.equal(problems.length, 1, problems.join(" | "));
            assert.match(problems[0], /CONTRIBUTING\.md: the Law Coverage Matrix has no row for `beta`/);
        });
    });
    it("tells a skill from one whose name starts the same, with Windows line endings too", () => {
        for (const eol of ["\n", "\r\n"]) {
            const docs = Object.fromEntries(Object.entries(docsFor(["grill-with-docs"], COUNTS)).map(([file, text]) => [file, text.replaceAll("\n", eol)]));
            withRepo(["grill", "grill-with-docs"], ["grill", "gamma"], docs, (root) => {
                const problems = checkSkillRows(root);
                assert.equal(problems.length, ROW_TABLES.length, problems.join(" | "));
                assert.ok(problems.every((p) => /no row for `grill`\./.test(p)), problems.join(" | "));
            });
        }
    });
    it("fails closed when a table's section or its file is gone", () => {
        const docs = docsFor(["alpha", "beta"], COUNTS);
        docs["CONTRIBUTING.md"] = "# Contributing\n";
        delete docs["skills/README.md"];
        withRepo(["alpha", "beta"], ["alpha", "gamma"], docs, (root) => {
            const problems = checkSkillRows(root);
            assert.ok(problems.some((p) => p.includes("CONTRIBUTING.md") && /no section/.test(p)), problems.join(" | "));
            assert.ok(problems.some((p) => p.includes("skills/README.md") && /not found/.test(p)), problems.join(" | "));
        });
    });
});
describe("check-skill-rows: counts", () => {
    it("derives the counts from the files on disk", () => {
        withRepo(["alpha", "beta"], ["alpha", "gamma"], {}, (root) => {
            assert.deepEqual(deriveRowCounts(root), { skills: 3, commands: 2, shared: 1, names: 4, agents: 1 });
        });
    });
    it("names the file and the exact string when a sentence states an old count", () => {
        const docs = docsFor(["alpha", "beta"], { ...COUNTS, commands: 9 });
        withRepo(["alpha", "beta"], ["alpha", "gamma"], docs, (root) => {
            const problems = checkSkillRows(root);
            assert.ok(problems.some((p) => p.includes("docs/using-this-plugin.md") && p.includes('"3 skills and 2 slash commands"')), problems.join(" | "));
            assert.ok(problems.some((p) => p.includes("docs/claude-code.md") && p.includes('"| Skills / commands | 3 / 2 |"')), problems.join(" | "));
            assert.ok(problems.some((p) => p.includes("docs/landing/index.html") && p.includes('"3 skills, 2 commands, 1 agents"')), problems.join(" | "));
        });
    });
    it("--write sets every stale count and leaves the rows to a person", () => {
        const docs = docsFor(["alpha"], { ...COUNTS, skills: 2, commands: 9 });
        withRepo(["alpha", "beta"], ["alpha", "gamma"], docs, (root) => {
            const fixes = fixPins(root);
            assert.equal(fixes.length, PINS.length, fixes.map((f) => f.file).join(" | "));
            const after = checkSkillRows(root);
            assert.ok(after.length > 0 && after.every((p) => /beta/.test(p)), after.join(" | "));
            assert.match(readFileSync(join(root, "docs/claude-code.md"), "utf8"), /adds 4 names to the listing: 3 skills and 2 commands, 1 of which share a name/);
            assert.deepEqual(fixPins(root), [], "a second run writes nothing");
        });
    });
    it("reports a sentence that is gone and writes nothing for it", () => {
        const docs = docsFor(["alpha", "beta"], COUNTS);
        docs["docs/using-this-plugin.md"] = "No count here.\n";
        withRepo(["alpha", "beta"], ["alpha", "gamma"], docs, (root) => {
            assert.deepEqual(fixPins(root), []);
            const problems = checkSkillRows(root);
            assert.equal(problems.length, 1, problems.join(" | "));
            assert.match(problems[0], /docs\/using-this-plugin\.md.*does not state "3 skills and 2 slash commands"/);
        });
    });
});
describe("check-skill-rows: the command", () => {
    it("passes on this repository", () => {
        const run = spawnSync(process.execPath, [CHECKER], { cwd: REPO_ROOT, encoding: "utf8" });
        assert.equal(run.status, 0, run.stderr);
        assert.match(run.stdout, /^OK skill-rows/);
    });
    it("exits 1, prints one line per problem and ends by naming what to do", () => {
        withRepo(["alpha", "beta"], ["alpha", "gamma"], docsFor(["alpha"], { ...COUNTS, commands: 9 }), (root) => {
            const run = spawnSync(process.execPath, [CHECKER, root], { encoding: "utf8" });
            assert.equal(run.status, 1);
            assert.match(run.stderr, /^FAIL skill-rows/);
            assert.match(run.stderr, /skills\/README\.md.*`beta`/);
            assert.match(run.stderr.trimEnd(), /npm run fix:counts$/);
        });
    });
    it("--write prints one fixed line per count and still exits 1 on a missing row", () => {
        withRepo(["alpha", "beta"], ["alpha", "gamma"], docsFor(["alpha"], { ...COUNTS, skills: 2 }), (root) => {
            const run = spawnSync(process.execPath, [CHECKER, "--write", root], { encoding: "utf8" });
            assert.equal(run.status, 1);
            assert.match(run.stdout, /^fixed docs\/skills\.md: "2 skills and 2 slash commands" -> "3 skills and 2 slash commands"/m);
        });
    });
    it("runs inside verify:all and inside fix:counts", () => {
        const scripts = JSON.parse(readFileSync(join(REPO_ROOT, "package.json"), "utf8")).scripts;
        assert.match(scripts["verify:skill-count-prose"], /check-skill-rows\.mjs$/);
        assert.match(scripts["fix:counts"], /check-skill-rows\.mjs --write/);
    });
});
