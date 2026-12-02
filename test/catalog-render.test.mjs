import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { loadCatalog } from "../lib/catalog.mjs";
import { COMMAND_GROUPS, renderCommandList, renderLawMatrix, renderSkillsByTier, renderSkillsFull, renderTierTable, } from "../lib/catalog-render.mjs";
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
        const names = [...guidance.matchAll(/`([^`]+)`/g)].map((match) => match[1]);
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
/**
 * Where the hand-written Law Coverage Matrix of CONTRIBUTING.md placed each
 * skill and command before the table was generated, copied from that table.
 * A skill or command added since is not in these lists and is not checked.
 */
const HAND_PLACED_SKILLS = {
    "**Law 1, Research Before Executing**": ["gateguard", "recall", "reconcile", "grill-me", "grill-with-docs", "roast", "ship"],
    "**Law 2, Plan Is Sacred**": ["be-ambitious", "intent-driven-development", "wild-risa-balance", "goal-monitor"],
    "**Law 3, One Thing at a Time**": ["tdd-workflow", "ship"],
    "**Law 4, Verify Before Reporting**": ["verification-loop", "tdd-workflow", "ship", "deploy-receipt", "audit", "simplicity-review"],
    "**Law 5, Reflect After Every Session**": ["handoff"],
    "**Law 6, Iterate Means One Thing**": [],
    "**Law 7, Learn From Every Session**": ["skill-distillation", "grill-with-docs"],
    "**All 7**": ["proceed-with-the-recommendation", "model-forward"],
    "**Activator (routes to Law-aligned skills)**": ["superpowers"],
};
const HAND_PLACED_COMMANDS = {
    "**Law 2, Plan Is Sacred**": ["planning-with-files", "goal-check"],
    "**Law 5, Reflect After Every Session**": ["continuous-improvement", "seven-laws", "dashboard"],
    "**Law 7, Learn From Every Session**": ["distill", "harvest", "continuous-improvement"],
};
/** The commands that shipped when the table was generated: one of them in a row not named above is a change. */
const COMMANDS_AT_GENERATION = [
    "audit", "be-ambitious", "companion-preference", "continuous-improvement", "dashboard", "discipline", "distill",
    "goal-check", "grill-me", "grill-with-docs", "handoff", "harvest", "intent-driven-development", "model-forward",
    "planning-with-files", "proceed-with-the-recommendation", "production-readiness-review", "recall", "reconcile",
    "release-train", "roast", "seven-laws", "ship", "simplicity-review", "superpowers", "verify-install",
];
describe("catalog-render: renderLawMatrix on the live repo", () => {
    const catalog = loadCatalog(REPO_ROOT);
    const matrix = renderLawMatrix(catalog.skills, catalog.commands);
    const live = matrixRows(matrix);
    const handSkills = [...new Set(Object.values(HAND_PLACED_SKILLS).flat())];
    it("prints the nine rows", () => {
        assert.deepEqual(live.map((row) => row.label), MATRIX_LABELS);
    });
    it("places each skill of the hand-written table in the rows that table had it in, and no other", () => {
        assert.equal(handSkills.length, 21, "the hand table listed every skill but the core one");
        for (const row of live) {
            const placed = row.skills.filter((name) => handSkills.includes(name)).sort();
            assert.deepEqual(placed, [...HAND_PLACED_SKILLS[row.label]].sort(), row.label);
        }
    });
    it("places each command of the hand-written table in the rows that table had it in, and no other", () => {
        assert.equal(COMMANDS_AT_GENERATION.length, 26);
        for (const row of live) {
            const placed = row.commands.filter((name) => COMMANDS_AT_GENERATION.includes(name)).sort();
            assert.deepEqual(placed, [...(HAND_PLACED_COMMANDS[row.label] ?? [])].sort(), row.label);
        }
    });
    it("prints the Law 6 sentence while no skill and no command carries Law 6", () => {
        const law6 = live[5];
        // A row that lists a skill or a command starts with a backticked name. The sentence starts with "The".
        if (law6.guidance.startsWith("`"))
            assert.ok(!law6.guidance.includes("No other skill carries a Law 6 tag"), law6.guidance);
        else
            assert.equal(law6.guidance, LAW_6_FALLBACK);
    });
    it("names the commands of that time with no Law and no same-name skill in the sentence after the table", () => {
        const last = matrix.split("\n").pop();
        for (const name of ["companion-preference", "discipline", "production-readiness-review", "release-train", "verify-install"]) {
            assert.ok(last.includes(`\`/${name}\``), `${name}: ${last}`);
        }
        const named = [...last.matchAll(/`\/([a-z0-9-]+)`/g)].map((match) => match[1]);
        assert.deepEqual(named.filter((name) => COMMANDS_AT_GENERATION.includes(name)), ["companion-preference", "discipline", "production-readiness-review", "release-train", "verify-install"]);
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
