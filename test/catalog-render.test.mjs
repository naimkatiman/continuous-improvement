import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { runRoutingEval } from "../bin/eval-routing.mjs";
import { loadCatalog } from "../lib/catalog.mjs";
import { COMMAND_GROUPS, placedSkillNames, renderCommandList, renderLawMatrix, renderRoutingStats, renderSkillsByTier, renderSkillsFull, renderSpineUnplaced, renderTierTable, renderUseCasesUnplaced, } from "../lib/catalog-render.mjs";
const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
function describeWith(useWhen, lawSentence) {
    return `Has the agent do one thing. Use when ${useWhen}. Not for the other thing. ${lawSentence}`;
}
/** A skill entry with the fields a test does not care about filled in. */
function entry(name, tier, over = {}) {
    return {
        name,
        file: tier === "core" ? "SKILL.md" : `skills/${name}.md`,
        tier,
        description: describeWith("the thing needs doing", "Guidance for Law 4 (Verify Before Reporting)."),
        summary: `${name} summary`,
        does: `${name} does`,
        laws: ["4"],
        userOnly: false,
        modelOnly: false,
        ...over,
    };
}
/** Six skills, one per tier plus a second tier-2 skill, in an order no table prints. */
const SKILLS = [
    entry("zeta", "2"),
    entry("helper", "companion", {
        laws: ["activator"],
        description: describeWith("unsure which skill fits a task", "Law activator for the 7 Laws."),
    }),
    entry("continuous-improvement", "core", {
        laws: [],
        description: "Tells the agent to work in seven steps. Use when a task changes code (fix, refactor) or runs commands.",
        backedBy: "The logger `bin/observe.mjs`",
    }),
    entry("alpha", "2", { userOnly: true }),
    entry("walker", "featured", {
        laws: ["all"],
        description: describeWith("the user approves the list", "Guidance for all 7 Laws."),
    }),
    entry("beta", "1", {
        modelOnly: true,
        laws: ["3", "4"],
        description: describeWith("adding behavior test-first, or fixing a bug in task_plan.md handling", "Guidance for Law 3 (One Thing at a Time) and Law 4 (Verify Before Reporting)."),
        backedBy: "`hooks/beta.mjs` is off by default",
    }),
];
function rows(table) {
    return table.split("\n");
}
describe("catalog-render: renderSkillsByTier (the short table of docs/skills.md)", () => {
    it("prints the header, then one row per skill in tier order core, featured, 1, 2, companion, then by name", () => {
        assert.deepEqual(rows(renderSkillsByTier(SKILLS)), [
            "| Tier | Skill | What it describes | Backed by |",
            "|---|---|---|---|",
            "| core | `continuous-improvement` | continuous-improvement summary | The logger `bin/observe.mjs` |",
            "| featured | `walker` | walker summary | Prose |",
            "| 1 | `beta` (M) | beta summary | `hooks/beta.mjs` is off by default |",
            "| 2 | `alpha` (U) | alpha summary | Prose |",
            "| 2 | `zeta` | zeta summary | Prose |",
            "| companion | `helper` | helper summary | Prose |",
        ]);
    });
    it("marks a user-only skill (U) and a model-only skill (M)", () => {
        const table = renderSkillsByTier(SKILLS);
        assert.ok(table.includes("| `alpha` (U) |"));
        assert.ok(table.includes("| `beta` (M) |"));
        assert.equal(table.match(/\((?:U|M)\)/g)?.length, 2);
    });
    it('prints "Prose" when no code backs the skill', () => {
        const [, , row] = rows(renderSkillsByTier([entry("solo", "2")]));
        assert.equal(row, "| 2 | `solo` | solo summary | Prose |");
    });
    it("prints a skill with an unrecognized tier last", () => {
        const lines = rows(renderSkillsByTier([entry("odd", "unknown"), ...SKILLS]));
        assert.equal(lines[lines.length - 1], "| unknown | `odd` | odd summary | Prose |");
    });
    it("does not change the list it is given", () => {
        const before = SKILLS.map((skill) => skill.name);
        renderSkillsByTier(SKILLS);
        assert.deepEqual(SKILLS.map((skill) => skill.name), before);
    });
});
describe("catalog-render: renderSkillsFull (the full table of docs/skills.md)", () => {
    it("prints the header, then numbered rows in tier order, with a link, the Law tag, the text and the code", () => {
        assert.deepEqual(rows(renderSkillsFull(SKILLS)), [
            "| # | Skill | Tier | Law | What it tells the agent to do | Code behind it |",
            "|---|-------|------|-----|-------------------------------|----------------|",
            "| 1 | [`continuous-improvement`](../SKILL.md) | core | all 7 (the spec) | continuous-improvement does | The logger `bin/observe.mjs` |",
            "| 2 | [`walker`](../skills/walker.md) ⭐ | featured | all 7 | walker does | Prose |",
            "| 3 | [`beta`](../skills/beta.md) | 1 | 3 + 4 | beta does | `hooks/beta.mjs` is off by default |",
            "| 4 | [`alpha`](../skills/alpha.md) | 2 | 4 | alpha does | Prose |",
            "| 5 | [`zeta`](../skills/zeta.md) | 2 | 4 | zeta does | Prose |",
            "| 6 | [`helper`](../skills/helper.md) | companion | activator | helper does | Prose |",
        ]);
    });
    it("links the core skill to ../SKILL.md and every other skill to ../skills/<name>.md", () => {
        const table = renderSkillsFull(SKILLS);
        assert.ok(table.includes("[`continuous-improvement`](../SKILL.md)"));
        assert.ok(!table.includes("../skills/continuous-improvement.md"));
        assert.ok(table.includes("[`zeta`](../skills/zeta.md)"));
    });
    it("puts the star on the featured skill only", () => {
        const starred = rows(renderSkillsFull(SKILLS)).filter((line) => line.includes("⭐"));
        assert.equal(starred.length, 1);
        assert.ok(starred[0].includes("[`walker`](../skills/walker.md) ⭐"));
    });
    it("prints no (U) or (M) marker", () => {
        assert.doesNotMatch(renderSkillsFull(SKILLS), /\((?:U|M)\)/);
    });
    it('prints "all 7 (the spec)" as the Law of the core skill, which carries no Law tag', () => {
        const [, , row] = rows(renderSkillsFull([entry("continuous-improvement", "core", { laws: [] })]));
        assert.ok(row.includes("| core | all 7 (the spec) |"), row);
    });
});
describe("catalog-render: renderTierTable (one table per tier in skills/README.md)", () => {
    it("prints the header and only the skills of the tier asked for, by name", () => {
        assert.deepEqual(rows(renderTierTable(SKILLS, "2")), [
            "| Skill | What it tells the agent to do | Use it when | Law |",
            "|-------|-------------------------------|-------------|-----|",
            "| [`alpha`](alpha.md) | alpha does | The thing needs doing | Law 4 (Verify Before Reporting) |",
            "| [`zeta`](zeta.md) | zeta does | The thing needs doing | Law 4 (Verify Before Reporting) |",
        ]);
    });
    it("prints the Use when sentence without its first two words and its final full stop, first letter upper-cased", () => {
        const [, , row] = rows(renderTierTable(SKILLS, "1"));
        assert.equal(row, "| [`beta`](beta.md) | beta does | Adding behavior test-first, or fixing a bug in task_plan.md handling | Law 3 (One Thing at a Time), Law 4 (Verify Before Reporting) |");
    });
    it("puts the star on the featured skill and prints All 7 Laws", () => {
        const [, , row] = rows(renderTierTable(SKILLS, "featured"));
        assert.equal(row, "| [`walker`](walker.md) ⭐ | walker does | The user approves the list | All 7 Laws |");
    });
    it("prints Activator for a Law activator", () => {
        const [, , row] = rows(renderTierTable(SKILLS, "companion"));
        assert.equal(row, "| [`helper`](helper.md) | helper does | Unsure which skill fits a task | Activator |");
    });
    it("prints no code column, no (U) and no (M)", () => {
        const table = renderTierTable(SKILLS, "1") + renderTierTable(SKILLS, "2");
        assert.ok(!table.includes("hooks/beta.mjs"));
        assert.doesNotMatch(table, /\((?:U|M)\)/);
    });
    it("prints only the header for a tier with no skill", () => {
        assert.equal(rows(renderTierTable([entry("solo", "2")], "1")).length, 2);
    });
});
describe("catalog-render: every row is one line of one table", () => {
    const awkward = entry("awkward", "2", {
        summary: "first line\nsecond line",
        does: "one\r\n  two",
        backedBy: "`hooks/a.mjs`\nis off by default",
        description: describeWith("a | b is typed", "Guidance for Law 4 (Verify Before Reporting)."),
    });
    it("joins a line break inside a text with one space", () => {
        for (const table of [renderSkillsByTier([awkward]), renderSkillsFull([awkward]), renderTierTable([awkward], "2")]) {
            assert.equal(rows(table).length, 3, table);
        }
        assert.ok(renderSkillsByTier([awkward]).includes("| first line second line | `hooks/a.mjs` is off by default |"));
        assert.ok(renderSkillsFull([awkward]).includes("| one two | `hooks/a.mjs` is off by default |"));
    });
    it("escapes a pipe in the Use when sentence, which no lint checks", () => {
        const [, , row] = rows(renderTierTable([awkward], "2"));
        assert.ok(row.includes("| A \\| b is typed |"), row);
    });
    it("gives every row the same number of cells as its header", () => {
        const cells = (line) => line.replace(/\\\|/g, "").split("|").length;
        for (const table of [
            renderSkillsByTier([...SKILLS, awkward]),
            renderSkillsFull([...SKILLS, awkward]),
            renderTierTable([...SKILLS, awkward], "2"),
        ]) {
            const [header, ...rest] = rows(table);
            for (const line of rest)
                assert.equal(cells(line), cells(header), line);
        }
    });
});
/** A command entry with the fields a test does not care about filled in. */
function command(name, group, over = {}) {
    return {
        name,
        file: `commands/${name}.md`,
        description: "Does one thing on request.",
        summary: `${name} summary`,
        group,
        laws: [],
        body: "Do the thing.",
        ...over,
    };
}
/** Seven commands over the five groups, in an order the list does not print. */
const COMMANDS = [
    command("zeta", "reference"),
    command("probe", "memory", { needs: "mcp", summary: "Search the log" }),
    command("a-much-longer-name", "git"),
    command("alpha", "memory"),
    command("offline", "planning", { needs: "clone", summary: "a".repeat(62) }),
    command("solo", "orchestration"),
    command("beta", "git"),
];
describe("catalog-render: renderCommandList (the fenced list of docs/commands.md)", () => {
    it("names the five groups in the order the list prints them, with their headings", () => {
        assert.deepEqual(COMMAND_GROUPS, [
            { id: "memory", heading: "Memory and lessons" },
            { id: "git", heading: "Git, review and shipping" },
            { id: "planning", heading: "Planning and alignment" },
            { id: "orchestration", heading: "Orchestration" },
            { id: "reference", heading: "Reference and setup" },
        ]);
    });
    it("prints a fenced block: a heading per group in order, a blank line between groups, names sorted inside a group", () => {
        // The longest name, "/a-much-longer-name", is 19 characters, so every summary starts at column 21.
        assert.deepEqual(rows(renderCommandList(COMMANDS)), [
            "```",
            "Memory and lessons",
            "/alpha               alpha summary",
            // "Search the log" is 14 characters: 50 spaces bring the flag to column 64 of the summary.
            `/probe               Search the log${" ".repeat(50)}[MCP]`,
            "",
            "Git, review and shipping",
            "/a-much-longer-name  a-much-longer-name summary",
            "/beta                beta summary",
            "",
            "Planning and alignment",
            `/offline             ${"a".repeat(62)}  [clone]`,
            "",
            "Orchestration",
            "/solo                solo summary",
            "",
            "Reference and setup",
            "/zeta                zeta summary",
            "```",
        ]);
    });
    it("keeps every /name at column 0 and pads the name column to the longest name plus two spaces", () => {
        const lines = rows(renderCommandList(COMMANDS)).filter((line) => line.startsWith("/"));
        assert.equal(lines.length, COMMANDS.length);
        const width = Math.max(...COMMANDS.map((entry) => entry.name.length + 1)) + 2;
        for (const line of lines) {
            const name = /^\/[a-z0-9-]+/.exec(line)[0];
            assert.equal(line.slice(name.length, width).trim(), "", line);
            assert.notEqual(line[width], " ", line);
        }
    });
    it("pads the summary to 64 columns before a flag, and writes no trailing space on any line", () => {
        const lines = rows(renderCommandList(COMMANDS));
        const width = "/a-much-longer-name".length + 2;
        const flagged = lines.filter((line) => /\[(?:MCP|clone)\]$/.test(line));
        assert.equal(flagged.length, 2);
        for (const line of flagged)
            assert.equal(line.indexOf("[", width), width + 64, line);
        for (const line of lines)
            assert.equal(line, line.trimEnd(), JSON.stringify(line));
    });
    it("leaves out the heading of a group with no command", () => {
        assert.deepEqual(rows(renderCommandList([command("solo", "orchestration")])), [
            "```",
            "Orchestration",
            "/solo  solo summary",
            "```",
        ]);
    });
    it("does not change the list it is given", () => {
        const before = COMMANDS.map((entry) => entry.name);
        renderCommandList(COMMANDS);
        assert.deepEqual(COMMANDS.map((entry) => entry.name), before);
    });
});
/** The rows of a rendered Law Coverage Matrix, read back from the Markdown. */
function matrixRows(matrix) {
    return matrix
        .split("\n")
        .filter((line) => line.startsWith("| **"))
        .map((line) => {
        const [label, guidance, code] = line.slice(2, -2).split(" | ");
        // A cell that lists names starts with one. Any other cell is a sentence, and a name in backticks inside it is not listed.
        const names = guidance.startsWith("`") ? [...guidance.matchAll(/`([^`]+)`/g)].map((match) => match[1]) : [];
        return {
            label,
            guidance,
            code,
            skills: names.filter((name) => !name.startsWith("/")),
            commands: names.filter((name) => name.startsWith("/")).map((name) => name.slice(1)),
        };
    });
}
const MATRIX_LABELS = [
    "**Law 1, Research Before Executing**",
    "**Law 2, Plan Is Sacred**",
    "**Law 3, One Thing at a Time**",
    "**Law 4, Verify Before Reporting**",
    "**Law 5, Reflect After Every Session**",
    "**Law 6, Iterate Means One Thing**",
    "**Law 7, Learn From Every Session**",
    "**All 7**",
    "**Activator (routes to Law-aligned skills)**",
];
const LAW_6_FALLBACK = "The Law 6 section of the core skill, [SKILL.md](SKILL.md). No other skill carries a Law 6 tag since `ralph` was retired";
describe("catalog-render: renderLawMatrix (the Law Coverage Matrix of CONTRIBUTING.md)", () => {
    const skills = [
        entry("zeta", "2", { laws: ["1"] }),
        entry("alpha", "2", { laws: ["1", "4"] }),
        entry("beta", "1", { laws: ["1"] }),
        entry("walker", "featured", { laws: ["all"] }),
        entry("helper", "companion", { laws: ["activator"] }),
        entry("continuous-improvement", "core", { laws: [] }),
    ];
    const commands = [
        command("zeta", "planning", { laws: ["1"] }),
        command("alpha", "planning", { laws: ["4", "5"] }),
        command("probe", "memory", { laws: ["1"] }),
        command("audit-log", "memory", { laws: ["1", "7"] }),
        command("helper", "orchestration", { laws: ["activator"] }),
        command("beta", "git"),
        command("status", "reference"),
        command("setup", "reference"),
    ];
    const matrix = renderLawMatrix(skills, commands);
    const byLabel = new Map(matrixRows(matrix).map((row) => [row.label, row]));
    it("prints the header, then a row per Law, then All 7 and the Activator row", () => {
        const lines = matrix.split("\n");
        assert.equal(lines[0], "| Law | Guidance the agent reads (skills, `/commands`) | Code that runs |");
        assert.equal(lines[1], "|-----|------------------------------------------------|----------------|");
        assert.deepEqual(matrixRows(matrix).map((row) => row.label), MATRIX_LABELS);
        assert.equal(lines.length, 2 + MATRIX_LABELS.length + 2);
    });
    it("lists the skills of a row by tier then name, then its commands by name", () => {
        assert.equal(byLabel.get(MATRIX_LABELS[0])?.guidance, "`beta`, `alpha`, `zeta`, `/audit-log`, `/probe`");
        assert.equal(byLabel.get(MATRIX_LABELS[7])?.guidance, "`walker`");
    });
    it("leaves a command out of a row that lists a skill of the same name, and only out of that row", () => {
        // /zeta carries Law 1 and the skill zeta is in the Law 1 row.
        assert.ok(!byLabel.get(MATRIX_LABELS[0])?.commands.includes("zeta"));
        // /alpha carries Laws 4 and 5. The skill alpha is in the Law 4 row and not in the Law 5 row.
        assert.equal(byLabel.get(MATRIX_LABELS[3])?.guidance, "`alpha`");
        assert.equal(byLabel.get(MATRIX_LABELS[4])?.guidance, "`/alpha`");
        assert.equal(byLabel.get(MATRIX_LABELS[8])?.guidance, "`helper`");
    });
    it("places a command with two Laws in both rows", () => {
        assert.ok(byLabel.get(MATRIX_LABELS[0])?.commands.includes("audit-log"));
        assert.equal(byLabel.get(MATRIX_LABELS[6])?.guidance, "`/audit-log`");
    });
    it('prints the Law 6 sentence for a Law 6 row with no skill and no command, and "None" for any other empty row', () => {
        assert.equal(byLabel.get(MATRIX_LABELS[5])?.guidance, LAW_6_FALLBACK);
        assert.equal(byLabel.get(MATRIX_LABELS[1])?.guidance, "None");
        const withLaw6 = renderLawMatrix([...skills, entry("looper", "2", { laws: ["6"] })], commands);
        assert.equal(matrixRows(withLaw6)[5].guidance, "`looper`");
    });
    it("gives every row its code cell, and three cells", () => {
        for (const row of matrixRows(matrix))
            assert.ok(row.code.length > 0, row.label);
        assert.ok(byLabel.get(MATRIX_LABELS[0])?.code.startsWith("`hooks/gateguard.mjs` denies an edit of an existing file"));
        assert.equal(byLabel.get(MATRIX_LABELS[4])?.code, "None");
        assert.ok(byLabel.get(MATRIX_LABELS[8])?.code.startsWith("`hooks/companion-preference.mjs` logs"));
        for (const line of matrix.split("\n").filter((text) => text.startsWith("| "))) {
            assert.equal(line.split(" | ").length, 3, line);
        }
    });
    it("names, after the table, the commands that carry no Law and have no skill of the same name", () => {
        const lines = matrix.split("\n");
        assert.equal(lines[lines.length - 2], "");
        assert.equal(lines[lines.length - 1], "These commands carry no Law and have no skill of the same name, so no row lists them: `/setup` and `/status`.");
        const three = renderLawMatrix(skills, [...commands, command("extra", "reference")]).split("\n");
        assert.ok(three[three.length - 1].endsWith(": `/extra`, `/setup` and `/status`."), three[three.length - 1]);
        const one = renderLawMatrix(skills, commands.filter((entry) => entry.name !== "setup")).split("\n");
        assert.equal(one[one.length - 1], "This command carries no Law and has no skill of the same name, so no row lists it: `/status`.");
    });
    it("ends at the last row when every command carries a Law or has a skill of the same name", () => {
        const lines = renderLawMatrix(skills, commands.filter((entry) => !["status", "setup"].includes(entry.name))).split("\n");
        assert.equal(lines.length, 2 + MATRIX_LABELS.length);
        assert.ok(lines[lines.length - 1].startsWith(`| ${MATRIX_LABELS[8]} |`));
    });
});
/** The tag a skill or command carries to be listed in a row, in the order of MATRIX_LABELS. */
const MATRIX_TAGS = ["1", "2", "3", "4", "5", "6", "7", "all", "activator"];
function sortedNames(entries) {
    return entries.map((entry) => entry.name).sort();
}
/**
 * The matrix of the live repo is compared with the Law tags the catalog reads
 * from the skill and command files, and with no list of names kept in this
 * file. Adding a skill or a command, changing a Law tag or retiring a command
 * changes the matrix and no line here.
 */
describe("catalog-render: renderLawMatrix on the live repo", () => {
    const catalog = loadCatalog(REPO_ROOT);
    const matrix = renderLawMatrix(catalog.skills, catalog.commands);
    const live = matrixRows(matrix);
    it("prints the nine rows", () => {
        assert.deepEqual(live.map((row) => row.label), MATRIX_LABELS);
        assert.equal(MATRIX_TAGS.length, MATRIX_LABELS.length);
    });
    it("lists each skill in the row of every Law tag its description carries, and in no other row", () => {
        live.forEach((row, index) => {
            const tagged = catalog.skills.filter((skill) => skill.laws.includes(MATRIX_TAGS[index]));
            assert.deepEqual([...row.skills].sort(), sortedNames(tagged), row.label);
        });
    });
    it("lists every skill but the core one in at least one row", () => {
        const listed = new Set(live.flatMap((row) => row.skills));
        for (const skill of catalog.skills) {
            if (skill.tier === "core")
                continue;
            assert.ok(listed.has(skill.name), `${skill.file}: no row of the Law Coverage Matrix lists this skill, so no Law tag was read from its description`);
        }
    });
    it("lists each command in the row of every Law it carries unless the row lists a skill of the same name, and in no other row", () => {
        live.forEach((row, index) => {
            const tagged = catalog.commands.filter((entry) => entry.laws.includes(MATRIX_TAGS[index]) && !row.skills.includes(entry.name));
            assert.deepEqual([...row.commands].sort(), sortedNames(tagged), row.label);
        });
    });
    it("prints the Law 6 sentence while no skill and no command carries Law 6", () => {
        const law6 = live[5];
        // A row that lists a skill or a command starts with a backticked name. The sentence starts with "The".
        if (law6.guidance.startsWith("`"))
            assert.ok(!law6.guidance.includes("No other skill carries a Law 6 tag"), law6.guidance);
        else
            assert.equal(law6.guidance, LAW_6_FALLBACK);
    });
    it("names after the table every command that carries no Law and has no skill of the same name, and no other", () => {
        const skillNames = new Set(catalog.skills.map((skill) => skill.name));
        const unplaced = catalog.commands.filter((entry) => entry.laws.length === 0 && !skillNames.has(entry.name));
        // The sentence is the last line when there is one. The last line is a table row when there is none.
        const last = matrix.split("\n").pop();
        const named = last.startsWith("|") ? [] : [...last.matchAll(/`\/([a-z0-9-]+)`/g)].map((match) => match[1]);
        assert.deepEqual(named.sort(), sortedNames(unplaced), last);
    });
});
describe("catalog-render: renderCommandList on the live repo", () => {
    const catalog = loadCatalog(REPO_ROOT);
    const lines = renderCommandList(catalog.commands).split("\n");
    it("prints one line per command, each under the heading of its group", () => {
        const headings = new Map(COMMAND_GROUPS.map((group) => [group.heading, group.id]));
        const groupOf = new Map();
        let current = "";
        for (const line of lines) {
            if (headings.has(line))
                current = headings.get(line);
            const name = /^\/([a-z0-9-]+)/.exec(line)?.[1];
            if (name)
                groupOf.set(name, current);
        }
        assert.deepEqual([...groupOf.keys()].sort(), catalog.commands.map((entry) => entry.name).sort());
        for (const entry of catalog.commands)
            assert.equal(groupOf.get(entry.name), entry.group, entry.name);
    });
    it("prints [MCP] and [clone] on the commands whose needs key says so, and on no other", () => {
        const flagOf = (name) => /\[(MCP|clone)\]$/.exec(lines.find((line) => line.startsWith(`/${name} `)) ?? "")?.[1];
        for (const entry of catalog.commands) {
            const expected = entry.needs === "mcp" ? "MCP" : entry.needs === "clone" ? "clone" : undefined;
            assert.equal(flagOf(entry.name), expected, entry.name);
        }
    });
});
/** A routing report with the totals given and nothing else a sentence reads. */
function routingReport(over) {
    return {
        skills: Array.from({ length: over.skills }, (_, index) => ({ name: `skill-${index}`, description: "" })),
        caseFiles: [],
        problems: Array.from({ length: over.problems ?? 0 }, (_, index) => ({
            kind: "missing-case-file",
            skill: `skill-${index}`,
            detail: `no evals/cases/skill-${index}.json`,
        })),
        evaluation: {
            skills: Array.from({ length: over.caseFiles }, (_, index) => ({
                skill: `skill-${index}`,
                positives: [],
                negatives: [],
                positivesPassed: 0,
                negativesPassed: 0,
                rank1: 0,
            })),
            positiveTotal: over.positive,
            negativeTotal: over.negative,
            failed: over.failed ?? 0,
            rank1Total: over.rank1,
            rank1RatePct: over.positive === 0 ? 0 : (over.rank1 / over.positive) * 100,
        },
        similarPairs: over.pairs ?? [],
    };
}
describe("catalog-render: renderRoutingStats (the numbers of evals/README.md)", () => {
    it("states the skills, case files and prompts, that every prompt passes, the rank-1 rate with its fraction and the most similar pair", () => {
        // The numbers evals/README.md stated by hand before this block was generated.
        const report = routingReport({
            skills: 22,
            caseFiles: 22,
            positive: 89,
            negative: 61,
            rank1: 66,
            pairs: [
                { a: "grill-me", b: "grill-with-docs", score: 0.34512 },
                { a: "audit", b: "ship", score: 0.2 },
            ],
        });
        assert.equal(renderRoutingStats(report), "22 skills, 22 case files, 89 positive and 61 negative prompts, every prompt passing. The rank-1 rate is 74.2% (66 of 89). The most similar pair of descriptions is `grill-me` and `grill-with-docs` at 0.345.");
    });
    it("states how many prompts fail when one does, and does not say every prompt passes", () => {
        const base = { skills: 3, caseFiles: 3, positive: 9, negative: 6, rank1: 9 };
        const three = renderRoutingStats(routingReport({ ...base, failed: 3 }));
        assert.ok(three.startsWith("3 skills, 3 case files, 9 positive and 6 negative prompts, 3 prompts failing. "), three);
        assert.ok(!three.includes("every prompt passing"), three);
        assert.ok(renderRoutingStats(routingReport({ ...base, failed: 1 })).includes(" prompts, 1 prompt failing. "));
    });
    it("states the case file problems when there is one, and does not say every prompt passes", () => {
        const base = { skills: 3, caseFiles: 2, positive: 6, negative: 4, rank1: 6 };
        const one = renderRoutingStats(routingReport({ ...base, problems: 1 }));
        assert.ok(one.startsWith("3 skills, 2 case files, 6 positive and 4 negative prompts, 1 case file problem. "), one);
        const both = renderRoutingStats(routingReport({ ...base, problems: 2, failed: 4 }));
        assert.ok(both.includes(" prompts, 4 prompts failing and 2 case file problems. "), both);
        assert.ok(!one.includes("every prompt passing") && !both.includes("every prompt passing"));
    });
    it("writes the singular for one skill, one case file and one negative prompt, and no pair sentence when there is no pair", () => {
        assert.equal(renderRoutingStats(routingReport({ skills: 1, caseFiles: 1, positive: 3, negative: 1, rank1: 2 })), "1 skill, 1 case file, 3 positive and 1 negative prompt, every prompt passing. The rank-1 rate is 66.7% (2 of 3).");
    });
    it("is one line", () => {
        const text = renderRoutingStats(routingReport({ skills: 2, caseFiles: 2, positive: 6, negative: 4, rank1: 5, pairs: [{ a: "a", b: "b", score: 0.5 }] }));
        assert.ok(!text.includes("\n"), text);
        assert.ok(text.endsWith("`a` and `b` at 0.500."), text);
    });
});
describe("catalog-render: renderRoutingStats on the live repo", () => {
    it("states the skill files, the case files and the prompts in them, counted here from the files", () => {
        // Counted without the routing code: directory listings, and the two arrays of
        // each case file. On the commit that wrote this test the sentence stated 22
        // skills, 22 case files, 89 positive and 61 negative prompts, 74.2% (66 of 89),
        // and `grill-me` and `grill-with-docs` at 0.345. None of those is pinned here.
        const skills = readdirSync(join(REPO_ROOT, "skills")).filter((file) => file.endsWith(".md") && file !== "README.md").length + 1;
        const caseFiles = readdirSync(join(REPO_ROOT, "evals", "cases")).filter((file) => file.endsWith(".json"));
        let positive = 0;
        let negative = 0;
        for (const file of caseFiles) {
            const cases = JSON.parse(readFileSync(join(REPO_ROOT, "evals", "cases", file), "utf8"));
            positive += cases.positive.length;
            negative += cases.negative.length;
        }
        const sentence = renderRoutingStats(runRoutingEval(REPO_ROOT));
        const opening = `${skills} skills, ${caseFiles.length} case files, ${positive} positive and ${negative} negative prompts, every prompt passing. The rank-1 rate is `;
        assert.ok(sentence.startsWith(opening), sentence);
        assert.match(sentence.slice(opening.length), new RegExp(`^\\d+\\.\\d% \\(\\d+ of ${positive}\\)\\. The most similar pair of descriptions is \`[a-z0-9-]+\` and \`[a-z0-9-]+\` at 0\\.\\d{3}\\.$`));
    });
});
describe("catalog-render: placedSkillNames", () => {
    it("returns the backticked name that opens a table row, and no name from any other place", () => {
        const text = [
            "Prose that names `zeta` is no row.",
            "",
            "| Skill | Tier |",
            "|---|---|",
            "| `continuous-improvement` (core) | core |",
            "| `walker` ⭐ | featured |",
            "|`beta`| 1 |",
            "| **bold** | `alpha` |",
            "  | `helper` | indented, so no row of a table at column 0 |",
        ].join("\n");
        assert.deepEqual([...placedSkillNames(text)].sort(), ["beta", "continuous-improvement", "walker"]);
        assert.deepEqual([...placedSkillNames("")], []);
    });
    it("reads rows that end in CRLF", () => {
        assert.deepEqual([...placedSkillNames("| `alpha` | a |\r\n| `beta` | b |\r\n")].sort(), ["alpha", "beta"]);
    });
});
const UNPLACED_LEAD = "has a hand-written row above. These rows are written from the skill files until one is added:";
describe("catalog-render: renderSpineUnplaced (after the spine table of docs/skill-use-cases.md)", () => {
    it("prints one sentence when every core, featured and tier-1 skill has a row, whatever the other tiers have", () => {
        assert.equal(renderSpineUnplaced(SKILLS, new Set(["continuous-improvement", "walker", "beta"])), "Every core, featured and tier-1 skill has a row above.");
    });
    it("prints a complete table of the spine skills with no row: name, tier, Law, summary and the Use when text", () => {
        assert.deepEqual(rows(renderSpineUnplaced(SKILLS, new Set(["continuous-improvement", "alpha"]))), [
            `Not every core, featured and tier-1 skill ${UNPLACED_LEAD}`,
            "",
            "| Skill | Tier | Law | The one job it does | Reach for it when |",
            "|---|---|---|---|---|",
            "| `walker` ⭐ | featured | all 7 | walker summary | The user approves the list |",
            "| `beta` | 1 | 3 + 4 | beta summary | Adding behavior test-first, or fixing a bug in task_plan.md handling |",
        ]);
    });
    it('prints "all 7" as the Law of the core skill', () => {
        const lines = rows(renderSpineUnplaced(SKILLS, new Set()));
        assert.equal(lines.length, 7, lines.join("\n"));
        assert.equal(lines[4], "| `continuous-improvement` | core | all 7 | continuous-improvement summary | A task changes code (fix, refactor) or runs commands |");
    });
});
describe("catalog-render: renderUseCasesUnplaced (the end of section 3 of docs/skill-use-cases.md)", () => {
    it("prints one sentence when every skill has a row", () => {
        assert.equal(renderUseCasesUnplaced(SKILLS, new Set(SKILLS.map((skill) => skill.name))), "Every bundled skill has a row above.");
    });
    it('prints a complete table of the skills with no row: name, the Use when text and the Not for text, or "none stated"', () => {
        const placed = new Set(["walker", "beta", "zeta", "helper"]);
        assert.deepEqual(rows(renderUseCasesUnplaced(SKILLS, placed)), [
            `Not every bundled skill ${UNPLACED_LEAD}`,
            "",
            "| Skill | Reach for it when | Not for |",
            "|---|---|---|",
            "| `continuous-improvement` | A task changes code (fix, refactor) or runs commands | none stated |",
            "| `alpha` | The thing needs doing | The other thing |",
        ]);
    });
    it("escapes a pipe and joins a line break, so a row stays one line of the table", () => {
        const awkward = entry("awkward", "2", {
            description: "Does it. Use when a | b is typed. Not for c\n  or d. Guidance for Law 4 (Verify Before Reporting).",
        });
        assert.deepEqual(rows(renderUseCasesUnplaced([awkward], new Set())).slice(4), [
            "| `awkward` | A \\| b is typed | C or d |",
        ]);
    });
    it("does not change the list it is given", () => {
        const before = SKILLS.map((skill) => skill.name);
        renderSpineUnplaced(SKILLS, new Set());
        renderUseCasesUnplaced(SKILLS, new Set());
        assert.deepEqual(SKILLS.map((skill) => skill.name), before);
    });
});
