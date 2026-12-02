import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { renderSkillsByTier, renderSkillsFull, renderTierTable } from "../lib/catalog-render.mjs";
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
