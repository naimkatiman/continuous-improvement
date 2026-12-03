import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { checkProseSurfaces, deriveCounts, fixProseSurfaces, ordinal, } from "../bin/check-skill-count-prose.mjs";
import { rewritePin } from "../lib/count-pins.mjs";
const __dirname = fileURLToPath(new URL(".", import.meta.url));
const REPO_ROOT = join(__dirname, "..");
const CHECKER = join(REPO_ROOT, "bin", "check-skill-count-prose.mjs");
// A repo whose skills/ frontmatter drives the derived counts.
function setupSkillRepo(tiers) {
    const root = mkdtempSync(join(tmpdir(), "skill-count-prose-"));
    writeFileSync(join(root, "SKILL.md"), `---\nname: continuous-improvement\ntier: core\n---\n# core\n`);
    mkdirSync(join(root, "skills"), { recursive: true });
    for (const [name, tier] of Object.entries(tiers)) {
        writeFileSync(join(root, "skills", `${name}.md`), `---\nname: ${name}\ntier: "${tier}"\n---\n# ${name}\n`);
    }
    return root;
}
// A repo holding only the prose surface files (counts passed in explicitly).
function setupDocsRepo(files) {
    const root = mkdtempSync(join(tmpdir(), "skill-count-prose-docs-"));
    for (const [rel, content] of Object.entries(files)) {
        const full = join(root, rel);
        mkdirSync(dirname(full), { recursive: true });
        writeFileSync(full, content);
    }
    return root;
}
const COUNTS = {
    core: 1,
    featured: 1,
    tier1: 6,
    tier2: 15,
    companion: 3,
    unknown: 0,
    total: 26,
    next: 27,
};
// All-correct prose for COUNTS. Each value is the minimum string its surface
// must contain to pass.
function goodDocs() {
    return {
        "README.md": "The plugin ships 26 skills — 1 core + 1 featured + 6 tier-1 + 15 tier-2 + 3 always-bundled. Adding a 27th skill.",
        "docs/skills.md": "# the full 26-skill catalog\n1 core + 1 featured + 6 tier-1 + 15 tier-2 + 3 always-bundled = 26 skills. how to add a 27th skill.",
        "docs/skill-use-cases.md": "ships 26 skills (1 core + 1 featured + 6 tier-1 + 15 tier-2 + 3 always-bundled companions).",
        "CONTRIBUTING.md": 'The "26 skills" count appears in both.',
        "docs/using-this-plugin.md": "the full 26-skill catalog with per-skill descriptions.",
    };
}
describe("check-skill-count-prose — deriveCounts", () => {
    it("derives the total, the tier breakdown and the next ordinal from the live repo", () => {
        // Counted here without the code under test: a directory listing for the
        // total, and a regex on each file's raw `tier:` line for the breakdown.
        const skillFiles = readdirSync(join(REPO_ROOT, "skills")).filter((file) => file.endsWith(".md") && file !== "README.md");
        const total = skillFiles.length + 1; // plus the root SKILL.md
        const tierLines = [
            readFileSync(join(REPO_ROOT, "SKILL.md"), "utf8"),
            ...skillFiles.map((file) => readFileSync(join(REPO_ROOT, "skills", file), "utf8")),
        ].map((text) => /^tier:[ \t]*["']?([A-Za-z0-9-]+)["']?[ \t]*$/m.exec(text)?.[1] ?? "");
        const tally = (tier) => tierLines.filter((value) => value === tier).length;
        const c = deriveCounts(REPO_ROOT);
        assert.equal(c.total, total, `expected total ${total}, got ${c.total}`);
        assert.equal(c.core, 1);
        assert.equal(c.core, tally("core"));
        assert.equal(c.featured, 1);
        assert.equal(c.featured, tally("featured"));
        assert.equal(c.tier1, tally("1"));
        assert.equal(c.tier2, tally("2"));
        assert.equal(c.companion, tally("companion"));
        assert.equal(c.unknown, 0);
        assert.equal(c.core + c.featured + c.tier1 + c.tier2 + c.companion, total);
        assert.equal(c.next, total + 1);
    });
    it("derives the breakdown from frontmatter on a fixture", () => {
        const root = setupSkillRepo({ feat: "featured", a: "1", b: "2", c: "2", d: "companion" });
        try {
            const c = deriveCounts(root);
            // core (SKILL.md) + 1 featured + 1 tier-1 + 2 tier-2 + 1 companion = 6
            assert.equal(c.core, 1);
            assert.equal(c.featured, 1);
            assert.equal(c.tier1, 1);
            assert.equal(c.tier2, 2);
            assert.equal(c.companion, 1);
            assert.equal(c.total, 6);
            assert.equal(c.next, 7);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
describe("check-skill-count-prose — ordinal", () => {
    it("renders English ordinals including the 11–13 exception", () => {
        assert.equal(ordinal(1), "1st");
        assert.equal(ordinal(2), "2nd");
        assert.equal(ordinal(3), "3rd");
        assert.equal(ordinal(4), "4th");
        assert.equal(ordinal(11), "11th");
        assert.equal(ordinal(12), "12th");
        assert.equal(ordinal(13), "13th");
        assert.equal(ordinal(21), "21st");
        assert.equal(ordinal(22), "22nd");
        assert.equal(ordinal(27), "27th");
    });
});
describe("check-skill-count-prose — checkProseSurfaces", () => {
    it("returns zero failures when every surface is current", () => {
        const root = setupDocsRepo(goodDocs());
        try {
            const failures = checkProseSurfaces(root, COUNTS);
            assert.deepEqual(failures, []);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("flags a stale total (25 skills) on the named surface", () => {
        const docs = goodDocs();
        docs["README.md"] = docs["README.md"].replace("26 skills", "25 skills");
        const root = setupDocsRepo(docs);
        try {
            const failures = checkProseSurfaces(root, COUNTS);
            const hit = failures.find((f) => f.file === "README.md" && f.check === "total-skills");
            assert.ok(hit, "expected a total-skills failure on README.md");
            assert.equal(hit?.reason, "stale");
            assert.match(hit?.expected ?? "", /26 skills/);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("flags a stale tier-2 breakdown number", () => {
        const docs = goodDocs();
        docs["docs/skills.md"] = docs["docs/skills.md"].replace("15 tier-2", "14 tier-2");
        const root = setupDocsRepo(docs);
        try {
            const failures = checkProseSurfaces(root, COUNTS);
            const hit = failures.find((f) => f.file === "docs/skills.md" && f.check === "breakdown");
            assert.ok(hit, "expected a breakdown failure on docs/skills.md");
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("flags a stale ordinal (26th instead of 27th)", () => {
        const docs = goodDocs();
        docs["README.md"] = docs["README.md"].replace("27th skill", "26th skill");
        const root = setupDocsRepo(docs);
        try {
            const failures = checkProseSurfaces(root, COUNTS);
            const hit = failures.find((f) => f.file === "README.md" && f.check === "next-ordinal");
            assert.ok(hit, "expected a next-ordinal failure on README.md");
            assert.match(hit?.expected ?? "", /27th skill/);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("reports a missing surface file as target-missing, not a crash", () => {
        const docs = goodDocs();
        delete docs["CONTRIBUTING.md"];
        const root = setupDocsRepo(docs);
        try {
            const failures = checkProseSurfaces(root, COUNTS);
            const hit = failures.find((f) => f.file === "CONTRIBUTING.md");
            assert.ok(hit, "expected a failure for the missing CONTRIBUTING.md");
            assert.equal(hit?.reason, "target-missing");
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("passes on the live repo (counts derived from frontmatter)", () => {
        const failures = checkProseSurfaces(REPO_ROOT);
        assert.deepEqual(failures, [], `live repo prose drift: ${JSON.stringify(failures, null, 2)}`);
    });
});
describe("check-skill-count-prose — CLI", () => {
    it("exits 0 on the live repo", () => {
        const out = execFileSync("node", [CHECKER, REPO_ROOT], { encoding: "utf8" });
        assert.match(out, /OK skill-count-prose:/);
    });
    it("exits 1 and names the stale surface on a drifted fixture", () => {
        const root = setupSkillRepo({ feat: "featured", a: "1", b: "2", c: "companion" });
        // core + featured + 1 tier-1 + 1 tier-2 + 1 companion = 5, next = 6
        writeFileSync(join(root, "README.md"), "ships 99 skills — 1 core + 1 featured + 1 tier-1 + 1 tier-2 + 1 always-bundled. Adding a 6th skill.");
        mkdirSync(join(root, "docs"), { recursive: true });
        writeFileSync(join(root, "docs", "skills.md"), "# the full 5-skill catalog\n1 core + 1 featured + 1 tier-1 + 1 tier-2 + 1 always-bundled = 5 skills. how to add a 6th skill.");
        writeFileSync(join(root, "docs", "skill-use-cases.md"), "ships 5 skills (1 core + 1 featured + 1 tier-1 + 1 tier-2 + 1 always-bundled companions).");
        writeFileSync(join(root, "CONTRIBUTING.md"), 'The "5 skills" count.');
        writeFileSync(join(root, "docs", "using-this-plugin.md"), "the full 5-skill catalog.");
        try {
            let exited = false;
            try {
                execFileSync("node", [CHECKER, root], { encoding: "utf8" });
            }
            catch (err) {
                exited = true;
                const e = err;
                assert.equal(e.status, 1, `expected exit 1, got ${e.status}`);
                assert.match(e.stderr ?? "", /FAIL skill-count-prose:/);
                assert.match(e.stderr ?? "", /README\.md/);
                assert.match((e.stderr ?? "").trimEnd(), /npm run fix:counts$/, "a failure ends by naming the fix command");
            }
            assert.ok(exited, "CLI should have exited non-zero on the drifted README");
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
function readDocs(root, files) {
    const out = {};
    for (const f of files)
        out[f] = readFileSync(join(root, f), "utf8");
    return out;
}
// goodDocs() as it read one skill ago: 25 skills, 14 tier-2, the next is the 26th.
function staleDocs() {
    const docs = goodDocs();
    for (const file of Object.keys(docs)) {
        docs[file] = docs[file]
            .replaceAll("26 skills", "25 skills")
            .replaceAll("26-skill catalog", "25-skill catalog")
            .replaceAll("15 tier-2", "14 tier-2")
            .replaceAll("27th skill", "26th skill");
    }
    return docs;
}
describe("count-pins — rewritePin", () => {
    const BUNDLED = /(?<!\d)\d+ bundled skills/g;
    it("rewrites the one stale value, every place it appears", () => {
        const got = rewritePin("Ships 28 bundled skills. Yes, 28 bundled skills.", "29 bundled skills", BUNDLED);
        assert.equal(got.content, "Ships 29 bundled skills. Yes, 29 bundled skills.");
        assert.equal(got.from, "28 bundled skills");
        assert.equal(got.places, 2);
    });
    it("changes nothing when two different stale values match", () => {
        const text = "Was 13 bundled skills, then 20 bundled skills.";
        const got = rewritePin(text, "29 bundled skills", BUNDLED);
        assert.equal(got.content, text);
        assert.equal(got.from, null);
        assert.equal(got.places, 0);
    });
    it("changes nothing when no candidate matches", () => {
        const text = "Ships 28 skills in a bundle.";
        assert.equal(rewritePin(text, "29 bundled skills", BUNDLED).content, text);
    });
    it("rewrites only the candidates the filter accepts", () => {
        const got = rewritePin("25 skills ship. 9 skills are the minimum set.", "26 skills", /(?<![\w.-])\d+ skills\b/g, (match) => Number.parseInt(match, 10) === 25);
        assert.equal(got.content, "26 skills ship. 9 skills are the minimum set.");
        assert.equal(got.places, 1);
    });
});
describe("check-skill-count-prose — fixProseSurfaces", () => {
    it("rewrites every stale claim to the derived count, and the check then passes", () => {
        const root = setupDocsRepo(staleDocs());
        try {
            const result = fixProseSurfaces(root, COUNTS);
            assert.deepEqual(result.remaining, []);
            assert.deepEqual(readDocs(root, Object.keys(goodDocs())), goodDocs());
            assert.deepEqual(checkProseSurfaces(root, COUNTS), []);
            assert.ok(result.fixes.some((f) => f.file === "README.md" && f.from === "25 skills" && f.to === "26 skills"), `expected a README.md total-skills fix, got ${JSON.stringify(result.fixes)}`);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("leaves a tree whose counts are right untouched", () => {
        const root = setupDocsRepo(goodDocs());
        try {
            const result = fixProseSurfaces(root, COUNTS);
            assert.deepEqual(result.fixes, []);
            assert.deepEqual(result.remaining, []);
            assert.deepEqual(readDocs(root, Object.keys(goodDocs())), goodDocs());
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("does not touch an unrelated number on the same line or elsewhere in the file", () => {
        const stale = "Ships 25 skills across 7 Laws with 30 slash commands: 1 core + 1 featured + 6 tier-1 + 14 tier-2 + 3 always-bundled. " +
            "These 9 skills are the minimum set, and the 1st skill to read is the core one. Adding a 26th skill takes 6 steps.\n" +
            "\nInstalls all 25 skills, 12 hooks and 3 skills from a companion.\n";
        const fixed = "Ships 26 skills across 7 Laws with 30 slash commands: 1 core + 1 featured + 6 tier-1 + 15 tier-2 + 3 always-bundled. " +
            "These 9 skills are the minimum set, and the 1st skill to read is the core one. Adding a 27th skill takes 6 steps.\n" +
            "\nInstalls all 26 skills, 12 hooks and 3 skills from a companion.\n";
        const root = setupDocsRepo({ "README.md": stale });
        try {
            const surfaces = [
                { file: "README.md", checks: ["breakdown", "total-skills", "next-ordinal"] },
            ];
            const result = fixProseSurfaces(root, COUNTS, surfaces);
            assert.equal(readFileSync(join(root, "README.md"), "utf8"), fixed);
            assert.deepEqual(result.remaining, []);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("does not rewrite a count inside an HTML tag, where it describes a captured picture", () => {
        const picture = '<p><img src="dry-run.svg" alt="The dry run lists the 25 skills it would write."></p>\n';
        const stale = picture + "The plugin ships **25 skills**: 1 core + 1 featured + 6 tier-1 + 14 tier-2 + 3 always-bundled.\n";
        const fixed = picture + "The plugin ships **26 skills**: 1 core + 1 featured + 6 tier-1 + 15 tier-2 + 3 always-bundled.\n";
        const root = setupDocsRepo({ "README.md": stale });
        try {
            const surfaces = [{ file: "README.md", checks: ["breakdown", "total-skills"] }];
            const result = fixProseSurfaces(root, COUNTS, surfaces);
            assert.equal(readFileSync(join(root, "README.md"), "utf8"), fixed);
            assert.deepEqual(result.remaining, []);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    // The alt text of the README's dry-run picture states the count the capture
    // shows, and `npm run fix:counts` writes it from the capture. A capture taken
    // before the counts are written puts the new total there first.
    it("a total stated only inside an HTML tag is not the file stating it: the check fails and --write still rewrites the sentence", () => {
        const picture = '<p><img src="dry-run.svg" alt="The dry run lists the 26 skills it would write."></p>\n';
        const stale = picture + "The plugin ships **25 skills**: 1 core + 1 featured + 6 tier-1 + 14 tier-2 + 3 always-bundled.\n";
        const fixed = picture + "The plugin ships **26 skills**: 1 core + 1 featured + 6 tier-1 + 15 tier-2 + 3 always-bundled.\n";
        const root = setupDocsRepo({ "README.md": stale });
        try {
            const surfaces = [{ file: "README.md", checks: ["breakdown", "total-skills"] }];
            assert.deepEqual(checkProseSurfaces(root, COUNTS, surfaces).map((failure) => `${failure.check}: ${failure.reason}`), ["breakdown: stale", "total-skills: stale"]);
            const result = fixProseSurfaces(root, COUNTS, surfaces);
            assert.equal(readFileSync(join(root, "README.md"), "utf8"), fixed);
            assert.deepEqual(result.remaining, []);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("leaves a bare 'N skills' alone when no tier breakdown or catalog title says which number is stale", () => {
        const text = "A pull request that touches 3 skills is three concerns.\n";
        const root = setupDocsRepo({ "CONTRIBUTING.md": text });
        try {
            const surfaces = [{ file: "CONTRIBUTING.md", checks: ["total-skills"] }];
            const result = fixProseSurfaces(root, COUNTS, surfaces);
            assert.equal(readFileSync(join(root, "CONTRIBUTING.md"), "utf8"), text);
            assert.deepEqual(result.fixes, []);
            assert.equal(result.remaining.length, 1);
            assert.equal(result.remaining[0].file, "CONTRIBUTING.md");
            assert.equal(result.remaining[0].expected, "26 skills");
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("uses the stale total another file states to fix a file that only says 'N skills'", () => {
        const root = setupDocsRepo({
            "docs/using-this-plugin.md": "the full 25-skill catalog with per-skill descriptions.\n",
            "CONTRIBUTING.md": 'The "25 skills" count. A pull request that touches 3 skills is three concerns.\n',
        });
        try {
            const surfaces = [
                { file: "CONTRIBUTING.md", checks: ["total-skills"] },
                { file: "docs/using-this-plugin.md", checks: ["total-catalog"] },
            ];
            const result = fixProseSurfaces(root, COUNTS, surfaces);
            assert.deepEqual(result.remaining, []);
            assert.equal(readFileSync(join(root, "CONTRIBUTING.md"), "utf8"), 'The "26 skills" count. A pull request that touches 3 skills is three concerns.\n');
            assert.equal(readFileSync(join(root, "docs", "using-this-plugin.md"), "utf8"), "the full 26-skill catalog with per-skill descriptions.\n");
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    // `npm run fix:counts` runs check-generated-docs --write first, and that sets
    // the new total in one sentence of docs/skills.md ("N skills and M slash
    // commands"). The other sentences of the file still state the old total.
    it("rewrites the stale total in every sentence of a file where one sentence already states the new total", () => {
        const stale = "# the full 25-skill catalog\n" +
            "The 26 skills and 30 slash commands are prose. 1 core + 1 featured + 6 tier-1 + 14 tier-2 + 3 always-bundled = 25 skills.\n" +
            "All 25 skills ship. How to add a 27th skill: the steps for a 26th skill, written before it was added. These 9 skills are the minimum set.\n";
        const fixed = "# the full 26-skill catalog\n" +
            "The 26 skills and 30 slash commands are prose. 1 core + 1 featured + 6 tier-1 + 15 tier-2 + 3 always-bundled = 26 skills.\n" +
            "All 26 skills ship. How to add a 27th skill: the steps for a 27th skill, written before it was added. These 9 skills are the minimum set.\n";
        const root = setupDocsRepo({ "docs/skills.md": stale });
        try {
            const surfaces = [
                { file: "docs/skills.md", checks: ["breakdown", "total-skills", "total-catalog", "next-ordinal"] },
            ];
            const result = fixProseSurfaces(root, COUNTS, surfaces);
            assert.equal(readFileSync(join(root, "docs/skills.md"), "utf8"), fixed);
            assert.deepEqual(result.remaining, []);
            assert.ok(result.fixes.some((f) => f.check === "total-skills" && f.from === "25 skills" && f.places === 2), JSON.stringify(result.fixes));
            // A second run finds nothing stale and changes no byte.
            assert.deepEqual(fixProseSurfaces(root, COUNTS, surfaces).fixes, []);
            assert.equal(readFileSync(join(root, "docs/skills.md"), "utf8"), fixed);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    // The next skill's ordinal, written with the right English suffix.
    const ORDINALS = [
        { next: 21, stale: "20th", want: "21st" },
        { next: 22, stale: "21st", want: "22nd" },
        { next: 23, stale: "22nd", want: "23rd" },
        { next: 29, stale: "28th", want: "29th" },
        { next: 30, stale: "29th", want: "30th" },
        { next: 31, stale: "30th", want: "31st" },
    ];
    for (const { next, stale, want } of ORDINALS) {
        it(`rewrites "${stale} skill" to "${want} skill" when the next skill is number ${next}`, () => {
            assert.equal(ordinal(next), want);
            const total = next - 1;
            const counts = { ...COUNTS, tier2: total - 11, total, next };
            const root = setupDocsRepo({
                "docs/skills.md": `# the full ${total - 1}-skill catalog\nHow to add a ${stale} skill in 6 steps.\n`,
            });
            try {
                const surfaces = [{ file: "docs/skills.md", checks: ["total-catalog", "next-ordinal"] }];
                const result = fixProseSurfaces(root, counts, surfaces);
                assert.deepEqual(result.remaining, []);
                assert.equal(readFileSync(join(root, "docs", "skills.md"), "utf8"), `# the full ${total}-skill catalog\nHow to add a ${want} skill in 6 steps.\n`);
            }
            finally {
                rmSync(root, { recursive: true, force: true });
            }
        });
    }
});
describe("check-skill-count-prose — CLI --write", () => {
    // core + featured + 1 tier-1 + 1 tier-2 + 1 companion = 5, next = 6
    function setupLiveLike(docs) {
        const root = setupSkillRepo({ feat: "featured", a: "1", b: "2", c: "companion" });
        for (const [rel, content] of Object.entries(docs)) {
            mkdirSync(dirname(join(root, rel)), { recursive: true });
            writeFileSync(join(root, rel), content);
        }
        return root;
    }
    const RIGHT = {
        "README.md": "ships 5 skills on 3 agents: 1 core + 1 featured + 1 tier-1 + 1 tier-2 + 1 always-bundled. Adding a 6th skill.",
        "docs/skills.md": "# the full 5-skill catalog\n1 core + 1 featured + 1 tier-1 + 1 tier-2 + 1 always-bundled = 5 skills. how to add a 6th skill.",
        "docs/skill-use-cases.md": "ships 5 skills (1 core + 1 featured + 1 tier-1 + 1 tier-2 + 1 always-bundled companions).",
        "CONTRIBUTING.md": 'The "5 skills" count.',
        "docs/using-this-plugin.md": "the full 5-skill catalog.",
    };
    // The same tree one tier-2 skill ago: 4 skills, no tier-2, the next is the 5th.
    const WRONG = Object.fromEntries(Object.entries(RIGHT).map(([file, text]) => [
        file,
        text
            .replaceAll("5 skills", "4 skills")
            .replaceAll("5-skill catalog", "4-skill catalog")
            .replaceAll("1 tier-2", "0 tier-2")
            .replaceAll("6th skill", "5th skill"),
    ]));
    it("rewrites a drifted fixture, and the plain check then exits 0", () => {
        const root = setupLiveLike(WRONG);
        try {
            const run = spawnSync("node", [CHECKER, "--write", root], { encoding: "utf8" });
            assert.equal(run.status, 0, `--write should exit 0, got ${run.status}\n${run.stdout}\n${run.stderr}`);
            assert.deepEqual(readDocs(root, Object.keys(RIGHT)), RIGHT);
            const check = spawnSync("node", [CHECKER, root], { encoding: "utf8" });
            assert.equal(check.status, 0, check.stderr);
            assert.match(check.stdout, /OK skill-count-prose:/);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("leaves a fixture whose counts are right byte-identical", () => {
        const root = setupLiveLike(RIGHT);
        try {
            const before = Object.keys(RIGHT).map((f) => readFileSync(join(root, f)).toString("base64"));
            const run = spawnSync("node", [CHECKER, "--write", root], { encoding: "utf8" });
            assert.equal(run.status, 0, `--write should exit 0, got ${run.status}\n${run.stdout}\n${run.stderr}`);
            const after = Object.keys(RIGHT).map((f) => readFileSync(join(root, f)).toString("base64"));
            assert.deepEqual(after, before);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
