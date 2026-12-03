import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { formatReport, loadSkillDocs, runRoutingEval } from "../bin/eval-routing.mjs";
import { DEFAULT_TOP_K, MAX_DESCRIPTION_SIMILARITY, MIN_NEGATIVE_PROMPTS, MIN_POSITIVE_PROMPTS, RANK1_RATE_FLOOR_PCT, checkCaseStructure, evaluateCases, parseCaseFile, } from "../lib/skill-routing-cases.mjs";
import { buildCorpus, descriptionSimilarity, rank, stem, tokenize, } from "../lib/skill-routing.mjs";
const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(REPO_ROOT, "bin", "eval-routing.mjs");
const FIXTURE = [
    { name: "db-migrate", description: "Runs database schema migrations and rolls them back." },
    {
        name: "deploy-check",
        description: "Confirms a deploy reached production and the healthcheck passes.",
    },
    { name: "test-first", description: "Writes a failing test before the code that makes it pass." },
];
function parsed(cases) {
    return { file: `${cases.skill}.json`, cases, errors: [] };
}
describe("skill-routing: stem", () => {
    it("strips plural endings", () => {
        assert.equal(stem("tests"), "test");
        assert.equal(stem("branches"), "branch");
        assert.equal(stem("fixes"), "fix");
        assert.equal(stem("queries"), "query");
        assert.equal(stem("passes"), "pass");
        assert.equal(stem("prs"), "pr");
    });
    it("leaves words that only look plural", () => {
        assert.equal(stem("pass"), "pass");
        assert.equal(stem("status"), "status");
        assert.equal(stem("analysis"), "analysis");
    });
    it("strips -ing and undoubles the consonant it leaves", () => {
        assert.equal(stem("testing"), "test");
        assert.equal(stem("running"), "run");
        assert.equal(stem("shipping"), "ship");
        assert.equal(stem("passing"), "pass");
        assert.equal(stem("adding"), "add");
    });
    it("strips -ed and keeps words where -ed is not a suffix", () => {
        assert.equal(stem("stopped"), "stop");
        assert.equal(stem("fixed"), "fix");
        assert.equal(stem("tried"), "try");
        assert.equal(stem("need"), "need");
        assert.equal(stem("red"), "red");
    });
    it("keeps -ing words that have no stem under the suffix", () => {
        assert.equal(stem("string"), "string");
        assert.equal(stem("thing"), "thing");
    });
    it("maps every form of a verb to one stem", () => {
        const families = [
            ["delete", "deletes", "deleted", "deleting"],
            ["commit", "commits", "committed", "committing"],
            ["retry", "retries", "retried", "retrying"],
            ["push", "pushes", "pushed", "pushing"],
            ["release", "releases", "released", "releasing"],
            ["merge", "merges", "merged", "merging"],
        ];
        for (const family of families) {
            const stems = new Set(family.map(stem));
            assert.equal(stems.size, 1, `${family.join(", ")} gave ${[...stems].join(", ")}`);
        }
    });
});
describe("skill-routing: tokenize", () => {
    it("lowercases and splits on everything that is not a letter or a digit", () => {
        assert.deepEqual(tokenize("HTTP 404 from /api/v2 (today)"), ["http", "404", "api", "v2", "today"]);
    });
    it("splits hyphenated names into their words", () => {
        assert.deepEqual(tokenize("tdd-workflow"), ["tdd", "workflow"]);
    });
    it("drops stop words and single characters", () => {
        assert.deepEqual(tokenize("Is it the branch I should not push to?"), ["branch", "push"]);
        assert.deepEqual(tokenize("the skill's hook"), ["skill", "hook"]);
    });
    it("stems what it keeps", () => {
        assert.deepEqual(tokenize("Deleting branches, then pushed commits"), [
            stem("delete"),
            "branch",
            "push",
            "commit",
        ]);
    });
    it("keeps letters outside ASCII together", () => {
        assert.deepEqual(tokenize("respuesta corta"), ["respuesta", "corta"]);
        assert.deepEqual(tokenize("cuántos tokens"), ["cuánto", "token"]);
    });
    it("returns nothing for text with no words", () => {
        assert.deepEqual(tokenize(""), []);
        assert.deepEqual(tokenize(" -- ?! "), []);
    });
    // "don't" used to split into "don" and "t", and "don" is also the stem of
    // "done", so a prompt with "don't" in it matched every description that
    // says "done".
    it("reads a contraction as its first word, not as a new word", () => {
        assert.deepEqual(tokenize("don't"), []);
        assert.ok(!tokenize("don't fix it yet").includes(stem("done")));
        assert.deepEqual(tokenize("it isn't, I haven't, we've, you're, they'll, I'd, I'm"), []);
        assert.deepEqual(tokenize("can't and won't"), []);
        assert.deepEqual(tokenize("the test doesn’t pass"), ["test", "pass"]);
    });
    it("keeps the noun under a possessive", () => {
        assert.deepEqual(tokenize("the PR's branch and the skill’s hook"), ["pr", "branch", "skill", "hook"]);
    });
    // Each of these once decided a routing result on its own: "up" sent prompts
    // to a description that says "set up", "now" to one that says "can do now".
    it("drops function words and request filler that name no topic", () => {
        assert.deepEqual(tokenize("just tell me about it now"), []);
        assert.deepEqual(tokenize("give me anything, I still want something over here"), []);
        assert.deepEqual(tokenize("tidy it up and write it out before any of them"), ["tidy", stem("write")]);
        assert.deepEqual(tokenize("each one is too slow, same as the other"), ["one", "slow"]);
    });
});
describe("skill-routing: rank", () => {
    it("returns every skill, best match first", () => {
        const ranked = rank(buildCorpus(FIXTURE), "roll back the last migration");
        assert.equal(ranked.length, FIXTURE.length);
        assert.equal(ranked[0].name, "db-migrate");
        assert.ok(ranked[0].score > 0, `expected a score above zero, got ${ranked[0].score}`);
        for (let i = 1; i < ranked.length; i++) {
            assert.ok(ranked[i - 1].score >= ranked[i].score, "scores must not increase down the list");
        }
    });
    it("scores zero for every skill and orders by name when no word matches", () => {
        const ranked = rank(buildCorpus(FIXTURE), "xyzzy plugh");
        assert.deepEqual(ranked.map((r) => r.name), ["db-migrate", "deploy-check", "test-first"]);
        assert.deepEqual(ranked.map((r) => r.score), [0, 0, 0]);
    });
    it("matches on the skill name alone", () => {
        const corpus = buildCorpus([
            ...FIXTURE,
            { name: "zeta-rollback", description: "Does one thing." },
        ]);
        const ranked = rank(corpus, "rollback");
        assert.equal(ranked[0].name, "zeta-rollback");
        assert.ok(ranked[0].score > 0);
    });
    it("weighs a word in the name above the same word in the description", () => {
        const corpus = buildCorpus([
            { name: "alpha-lint", description: "Checks code." },
            { name: "beta", description: "Checks code lint." },
        ]);
        const ranked = rank(corpus, "lint");
        assert.equal(ranked[0].name, "alpha-lint");
        assert.ok(ranked[0].score > ranked[1].score);
        assert.ok(ranked[1].score > 0);
    });
    it("weighs a rare word above a word every skill shares", () => {
        const corpus = buildCorpus([
            { name: "one", description: "Deploy the service." },
            { name: "two", description: "Deploy the canary." },
            { name: "three", description: "Deploy the docs." },
        ]);
        assert.equal(rank(corpus, "deploy canary")[0].name, "two");
        const idfDeploy = corpus.idf.get(stem("deploy"));
        const idfCanary = corpus.idf.get(stem("canary"));
        assert.ok(idfDeploy !== undefined && idfCanary !== undefined);
        assert.ok(idfCanary > idfDeploy, `idf canary ${idfCanary} should exceed idf deploy ${idfDeploy}`);
    });
    it("scores 1 for a prompt made of exactly the skill's own document", () => {
        const corpus = buildCorpus(FIXTURE);
        const doc = "db migrate db migrate Runs database schema migrations and rolls them back.";
        const ranked = rank(corpus, doc);
        assert.equal(ranked[0].name, "db-migrate");
        assert.ok(Math.abs(ranked[0].score - 1) < 1e-9, `expected 1, got ${ranked[0].score}`);
    });
    it("keeps every score between 0 and 1", () => {
        const corpus = buildCorpus(FIXTURE);
        for (const prompt of ["deploy deploy deploy", "test the migration deploy", "production"]) {
            for (const r of rank(corpus, prompt)) {
                assert.ok(r.score >= 0 && r.score <= 1 + 1e-9, `${prompt} gave ${r.name} ${r.score}`);
            }
        }
    });
    it("gives the same order on every call and leaves its input alone", () => {
        const skills = FIXTURE.map((s) => ({ ...s }));
        const corpus = buildCorpus(skills);
        const first = rank(corpus, "is the healthcheck passing in production");
        const second = rank(corpus, "is the healthcheck passing in production");
        assert.deepEqual(first, second);
        assert.deepEqual(skills, FIXTURE);
        assert.equal(first[0].name, "deploy-check");
    });
});
describe("skill-routing: descriptionSimilarity", () => {
    it("returns one entry for each pair, most similar first", () => {
        const pairs = descriptionSimilarity(FIXTURE);
        assert.equal(pairs.length, 3);
        for (let i = 1; i < pairs.length; i++) {
            assert.ok(pairs[i - 1].score >= pairs[i].score);
        }
    });
    it("scores 1 for identical descriptions and 0 for descriptions with no shared word", () => {
        const pairs = descriptionSimilarity([
            { name: "a", description: "Runs the linter over staged files." },
            { name: "b", description: "Runs the linter over staged files." },
            { name: "c", description: "Uploads a nightly backup." },
        ]);
        const score = (x, y) => {
            const pair = pairs.find((p) => (p.a === x && p.b === y) || (p.a === y && p.b === x));
            assert.ok(pair, `no pair for ${x} and ${y}`);
            return pair.score;
        };
        assert.ok(Math.abs(score("a", "b") - 1) < 1e-9);
        assert.equal(score("a", "c"), 0);
        assert.equal(pairs[0].a, "a");
        assert.equal(pairs[0].b, "b");
    });
    it("compares descriptions only, not names", () => {
        const pairs = descriptionSimilarity([
            { name: "release-notes", description: "Summarizes merged work." },
            { name: "release-notes-two", description: "Uploads a nightly backup." },
        ]);
        assert.equal(pairs[0].score, 0);
    });
});
describe("skill-routing-cases: parseCaseFile", () => {
    it("accepts the documented shape", () => {
        const raw = JSON.stringify({
            skill: "db-migrate",
            positive: [{ prompt: "roll back the last migration", top_k: 1 }, { prompt: "run migrations" }],
            negative: [{ prompt: "did the deploy land", owner: "deploy-check" }],
        });
        const result = parseCaseFile("db-migrate.json", raw);
        assert.deepEqual(result.errors, []);
        assert.equal(result.cases?.skill, "db-migrate");
        assert.equal(result.cases?.positive.length, 2);
        assert.equal(result.cases?.positive[0].top_k, 1);
        assert.equal(result.cases?.positive[1].top_k, undefined);
        assert.equal(result.cases?.negative[0].owner, "deploy-check");
    });
    it("reports JSON that does not parse", () => {
        const result = parseCaseFile("db-migrate.json", "{ not json");
        assert.equal(result.cases, null);
        assert.equal(result.errors.length, 1);
        assert.match(result.errors[0], /JSON/);
    });
    it("reports a file whose name is not its skill", () => {
        const raw = JSON.stringify({ skill: "db-migrate", positive: [], negative: [] });
        const result = parseCaseFile("other.json", raw);
        assert.equal(result.cases, null);
        assert.match(result.errors.join("\n"), /other\.json/);
    });
    it("reports missing or wrongly typed fields", () => {
        const cases = [
            ["skill", { positive: [], negative: [] }],
            ["positive", { skill: "x", negative: [] }],
            ["negative", { skill: "x", positive: [] }],
            ["prompt", { skill: "x", positive: [{ prompt: "  " }], negative: [] }],
            ["top_k", { skill: "x", positive: [{ prompt: "p", top_k: 0 }], negative: [] }],
            ["top_k", { skill: "x", positive: [{ prompt: "p", top_k: 1.5 }], negative: [] }],
            ["owner", { skill: "x", positive: [], negative: [{ prompt: "p" }] }],
        ];
        for (const [field, value] of cases) {
            const result = parseCaseFile("x.json", JSON.stringify(value));
            assert.equal(result.cases, null, `expected a rejection for ${JSON.stringify(value)}`);
            assert.match(result.errors.join("\n"), new RegExp(field));
        }
    });
});
describe("skill-routing-cases: checkCaseStructure", () => {
    const names = FIXTURE.map((s) => s.name);
    const full = (skill, owner, tag) => ({
        skill,
        positive: [{ prompt: `${tag} one` }, { prompt: `${tag} two` }, { prompt: `${tag} three` }],
        negative: [
            { prompt: `${tag} four`, owner },
            { prompt: `${tag} five`, owner },
        ],
    });
    it("finds nothing wrong with a complete set", () => {
        const problems = checkCaseStructure(names, [
            parsed(full("db-migrate", "deploy-check", "a")),
            parsed(full("deploy-check", "test-first", "b")),
            parsed(full("test-first", "db-migrate", "c")),
        ]);
        assert.deepEqual(problems, []);
    });
    it("reports a skill with no case file", () => {
        const problems = checkCaseStructure(names, [
            parsed(full("db-migrate", "deploy-check", "a")),
            parsed(full("deploy-check", "test-first", "b")),
        ]);
        assert.deepEqual(problems.map((p) => [p.kind, p.skill]), [["missing-case-file", "test-first"]]);
    });
    it("reports a case file for a skill that does not exist", () => {
        const problems = checkCaseStructure(names, [
            parsed(full("db-migrate", "deploy-check", "a")),
            parsed(full("deploy-check", "test-first", "b")),
            parsed(full("test-first", "db-migrate", "c")),
            parsed(full("ghost", "db-migrate", "d")),
        ]);
        assert.deepEqual(problems.map((p) => [p.kind, p.skill]), [["unknown-skill", "ghost"]]);
    });
    it("reports a file that did not parse, and does not also call its skill missing", () => {
        const problems = checkCaseStructure(names, [
            parsed(full("db-migrate", "deploy-check", "a")),
            parsed(full("deploy-check", "test-first", "b")),
            { file: "test-first.json", cases: null, errors: ["invalid JSON: unexpected token"] },
        ]);
        assert.deepEqual(problems.map((p) => [p.kind, p.skill]), [["invalid-file", "test-first"]]);
        assert.match(problems[0].detail, /unexpected token/);
    });
    it("reports too few positive and too few negative prompts", () => {
        const thin = {
            skill: "test-first",
            positive: [{ prompt: "c one" }, { prompt: "c two" }],
            negative: [{ prompt: "c four", owner: "db-migrate" }],
        };
        const problems = checkCaseStructure(names, [
            parsed(full("db-migrate", "deploy-check", "a")),
            parsed(full("deploy-check", "test-first", "b")),
            parsed(thin),
        ]);
        assert.deepEqual(problems.map((p) => [p.kind, p.skill]).sort(), [
            ["too-few-negative", "test-first"],
            ["too-few-positive", "test-first"],
        ]);
        assert.equal(MIN_POSITIVE_PROMPTS, 3);
        assert.equal(MIN_NEGATIVE_PROMPTS, 2);
    });
    it("reports a prompt used twice, ignoring case and spacing", () => {
        const a = full("db-migrate", "deploy-check", "a");
        const b = full("deploy-check", "test-first", "b");
        b.negative[0] = { prompt: "  A   ONE ", owner: "test-first" };
        const problems = checkCaseStructure(names, [
            parsed(a),
            parsed(b),
            parsed(full("test-first", "db-migrate", "c")),
        ]);
        assert.equal(problems.length, 1);
        assert.equal(problems[0].kind, "duplicate-prompt");
        assert.match(problems[0].detail, /db-migrate/);
        assert.match(problems[0].detail, /deploy-check/);
    });
    it("reports an owner that is the skill itself or not a skill", () => {
        const a = full("db-migrate", "db-migrate", "a");
        const b = full("deploy-check", "nobody", "b");
        const problems = checkCaseStructure(names, [
            parsed(a),
            parsed(b),
            parsed(full("test-first", "db-migrate", "c")),
        ]);
        assert.deepEqual(problems.map((p) => [p.kind, p.skill]), [
            ["bad-owner", "db-migrate"],
            ["bad-owner", "db-migrate"],
            ["bad-owner", "deploy-check"],
            ["bad-owner", "deploy-check"],
        ]);
    });
});
describe("skill-routing-cases: evaluateCases", () => {
    const corpus = buildCorpus(FIXTURE);
    const cross = "deploy healthcheck production test";
    it("passes a positive that ranks inside its top_k and counts rank 1", () => {
        const evaluation = evaluateCases(corpus, [
            { skill: "db-migrate", positive: [{ prompt: "roll back the last migration" }], negative: [] },
        ]);
        const result = evaluation.skills[0].positives[0];
        assert.equal(result.pass, true);
        assert.equal(result.rank, 1);
        assert.equal(result.topK, DEFAULT_TOP_K);
        assert.equal(result.top[0].name, "db-migrate");
        assert.equal(evaluation.skills[0].rank1, 1);
        assert.equal(evaluation.failed, 0);
    });
    it("fails a positive that ranks below its top_k and passes it when top_k allows", () => {
        const evaluation = evaluateCases(corpus, [
            {
                skill: "test-first",
                positive: [
                    { prompt: cross, top_k: 1 },
                    { prompt: cross, top_k: 2 },
                ],
                negative: [],
            },
        ]);
        const [strict, loose] = evaluation.skills[0].positives;
        assert.equal(strict.rank, 2);
        assert.ok(strict.score > 0);
        assert.equal(strict.pass, false);
        assert.equal(loose.pass, true);
        assert.equal(strict.top[0].name, "deploy-check");
        assert.equal(evaluation.failed, 1);
        assert.equal(evaluation.skills[0].positivesPassed, 1);
        assert.equal(evaluation.skills[0].rank1, 0);
    });
    it("fails a positive whose score is zero even when the name order puts it first", () => {
        const evaluation = evaluateCases(corpus, [
            { skill: "db-migrate", positive: [{ prompt: "xyzzy plugh" }], negative: [] },
        ]);
        const result = evaluation.skills[0].positives[0];
        assert.equal(result.score, 0);
        assert.equal(result.pass, false);
        assert.equal(evaluation.skills[0].rank1, 0);
    });
    it("holds a negative when the owner outranks the skill", () => {
        const evaluation = evaluateCases(corpus, [
            {
                skill: "test-first",
                positive: [],
                negative: [{ prompt: "roll back the last migration", owner: "db-migrate" }],
            },
        ]);
        const result = evaluation.skills[0].negatives[0];
        assert.equal(result.pass, true);
        assert.equal(result.ownerRank, 1);
        assert.equal(evaluation.skills[0].negativesPassed, 1);
    });
    it("fails a negative when the skill ranks first", () => {
        const evaluation = evaluateCases(corpus, [
            {
                skill: "db-migrate",
                positive: [],
                negative: [{ prompt: "roll back the last migration", owner: "deploy-check" }],
            },
        ]);
        const result = evaluation.skills[0].negatives[0];
        assert.equal(result.skillRank, 1);
        assert.equal(result.pass, false);
        assert.equal(evaluation.failed, 1);
    });
    it("fails a negative when the owner does not outrank the skill", () => {
        const evaluation = evaluateCases(corpus, [
            { skill: "test-first", positive: [], negative: [{ prompt: cross, owner: "db-migrate" }] },
        ]);
        const result = evaluation.skills[0].negatives[0];
        assert.equal(result.skillRank, 2);
        assert.equal(result.ownerScore, 0);
        assert.equal(result.pass, false);
    });
    it("fails a negative when neither skill scores", () => {
        const evaluation = evaluateCases(corpus, [
            {
                skill: "test-first",
                positive: [],
                negative: [{ prompt: "xyzzy plugh", owner: "db-migrate" }],
            },
        ]);
        assert.equal(evaluation.skills[0].negatives[0].pass, false);
    });
    it("reports the share of positive prompts that rank first", () => {
        const evaluation = evaluateCases(corpus, [
            { skill: "db-migrate", positive: [{ prompt: "roll back the last migration" }], negative: [] },
            { skill: "test-first", positive: [{ prompt: cross }], negative: [] },
        ]);
        assert.equal(evaluation.positiveTotal, 2);
        assert.equal(evaluation.rank1Total, 1);
        assert.equal(evaluation.rank1RatePct, 50);
    });
    it("reports a rate of 0 when there are no positive prompts", () => {
        assert.equal(evaluateCases(corpus, []).rank1RatePct, 0);
    });
});
// A three-skill repository on disk, for the loader and the command line.
const SYNTHETIC_SKILLS = {
    "db-migrate": FIXTURE[0].description,
    "deploy-check": FIXTURE[1].description,
};
const SYNTHETIC_CORE = "Reflects on the session and saves a lesson.";
function syntheticCases() {
    return {
        "continuous-improvement": {
            skill: "continuous-improvement",
            positive: [
                { prompt: "reflect on this session" },
                { prompt: "save a lesson from today" },
                { prompt: "what lesson did the session teach" },
            ],
            negative: [
                { prompt: "roll back the last migration", owner: "db-migrate" },
                { prompt: "did the deploy reach production", owner: "deploy-check" },
            ],
        },
        "db-migrate": {
            skill: "db-migrate",
            positive: [
                { prompt: "run the schema migrations" },
                { prompt: "roll the database back" },
                { prompt: "apply the pending migration" },
            ],
            negative: [
                { prompt: "is the healthcheck passing after the deploy", owner: "deploy-check" },
                { prompt: "write down a lesson from this session", owner: "continuous-improvement" },
            ],
        },
        "deploy-check": {
            skill: "deploy-check",
            positive: [
                { prompt: "confirm production got the deploy" },
                { prompt: "check the healthcheck passes" },
                { prompt: "did my deploy land" },
            ],
            negative: [
                { prompt: "migrate the database schema", owner: "db-migrate" },
                { prompt: "reflect and save what the session taught", owner: "continuous-improvement" },
            ],
        },
    };
}
function skillFile(name, description) {
    return ["---", `name: ${name}`, `description: ${description}`, "---", "", `# ${name}`, ""].join("\n");
}
function writeRepo(cases) {
    const root = mkdtempSync(join(tmpdir(), "skill-routing-test-"));
    mkdirSync(join(root, "skills"), { recursive: true });
    mkdirSync(join(root, "evals", "cases"), { recursive: true });
    writeFileSync(join(root, "SKILL.md"), skillFile("continuous-improvement", SYNTHETIC_CORE));
    writeFileSync(join(root, "skills", "README.md"), "# Skills\n");
    for (const [name, description] of Object.entries(SYNTHETIC_SKILLS)) {
        writeFileSync(join(root, "skills", `${name}.md`), skillFile(name, description));
    }
    for (const [name, value] of Object.entries(cases)) {
        writeFileSync(join(root, "evals", "cases", `${name}.json`), `${JSON.stringify(value, null, 2)}\n`);
    }
    return root;
}
function runCli(args) {
    const result = spawnSync("node", [CLI, ...args], { encoding: "utf8" });
    return { status: result.status, out: `${result.stdout}${result.stderr}` };
}
describe("eval-routing: loader", () => {
    it("reads the root skill and skills/*.md, and skips the README", () => {
        const root = writeRepo(syntheticCases());
        try {
            const docs = loadSkillDocs(root);
            assert.deepEqual(docs.map((d) => d.name), ["continuous-improvement", "db-migrate", "deploy-check"]);
            assert.equal(docs[0].description, SYNTHETIC_CORE);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("evaluates a clean repository with no problems and no failures", () => {
        const root = writeRepo(syntheticCases());
        try {
            const report = runRoutingEval(root);
            assert.deepEqual(report.problems, []);
            assert.equal(report.evaluation.failed, 0);
            assert.equal(report.evaluation.positiveTotal, 9);
            assert.equal(report.evaluation.negativeTotal, 6);
            assert.equal(report.similarPairs.length, 3);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("reports a case file that is not valid JSON", () => {
        const root = writeRepo(syntheticCases());
        try {
            writeFileSync(join(root, "evals", "cases", "db-migrate.json"), "{ nope");
            const report = runRoutingEval(root);
            assert.deepEqual(report.problems.map((p) => [p.kind, p.skill]), [["invalid-file", "db-migrate"]]);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
describe("eval-routing: command line", () => {
    it("exits 0 and prints one line for each skill, the rank-1 rate and the similar pairs", () => {
        const root = writeRepo(syntheticCases());
        try {
            const { status, out } = runCli([root]);
            assert.equal(status, 0, out);
            assert.match(out, /^continuous-improvement\s+3\/3\s+2\/2\s+\d\/3$/m);
            assert.match(out, /^db-migrate\s+3\/3\s+2\/2\s+\d\/3$/m);
            assert.match(out, /^deploy-check\s+3\/3\s+2\/2\s+\d\/3$/m);
            assert.match(out, /Rank-1 rate: \d+\.\d% \(\d of 9 positive prompts\)/);
            assert.match(out, /Most similar descriptions/);
            assert.match(out, /\d\.\d{3}\s+\S+ and \S+/);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("exits 1 and prints the failing prompt with the top three skills and scores", () => {
        const cases = syntheticCases();
        cases["deploy-check"].positive.push({ prompt: "undo the schema migrations please" });
        const root = writeRepo(cases);
        try {
            const { status, out } = runCli([root]);
            assert.equal(status, 1, out);
            assert.match(out, /FAIL positive deploy-check/);
            assert.match(out, /undo the schema migrations please/);
            assert.match(out, /top 3: db-migrate \d\.\d{3}, \S+ \d\.\d{3}, \S+ \d\.\d{3}/);
            assert.match(out, /^deploy-check\s+3\/4\s+2\/2/m);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("exits 1 when a skill has no case file", () => {
        const cases = syntheticCases();
        delete cases["db-migrate"];
        const root = writeRepo(cases);
        try {
            const { status, out } = runCli([root]);
            assert.equal(status, 1, out);
            assert.match(out, /missing-case-file\s+db-migrate/);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("--skill shows one skill in detail and judges only that skill", () => {
        const cases = syntheticCases();
        cases["deploy-check"].positive.push({ prompt: "undo the schema migrations please" });
        const root = writeRepo(cases);
        try {
            const good = runCli([root, "--skill", "db-migrate"]);
            assert.equal(good.status, 0, good.out);
            assert.match(good.out, /roll the database back/);
            assert.match(good.out, /top 3: db-migrate/);
            assert.doesNotMatch(good.out, /did my deploy land/);
            const bad = runCli(["--skill", "deploy-check", root]);
            assert.equal(bad.status, 1, bad.out);
            assert.match(bad.out, /FAIL.*undo the schema migrations please/);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("--skill rejects a name that is not a bundled skill", () => {
        const root = writeRepo(syntheticCases());
        try {
            const { status, out } = runCli([root, "--skill", "ghost"]);
            assert.equal(status, 1, out);
            assert.match(out, /ghost/);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("--min-rank1 exits 1 when the rank-1 rate is below the floor", () => {
        const root = writeRepo(syntheticCases());
        try {
            const above = runCli([root, "--min-rank1", "0"]);
            assert.equal(above.status, 0, above.out);
            const below = runCli([root, "--min-rank1", "101"]);
            assert.equal(below.status, 1, below.out);
            assert.match(below.out, /below the floor of 101%/);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("rejects a --min-rank1 value that is not a number", () => {
        const root = writeRepo(syntheticCases());
        try {
            const { status, out } = runCli([root, "--min-rank1", "lots"]);
            assert.equal(status, 1, out);
            assert.match(out, /--min-rank1/);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
// A prompt can pass, with its skill inside top_k, and still not be first. When
// only the floor fails, no prompt is a failing prompt, so the report has to
// say which prompts are not first and which skill took each.
describe("eval-routing: a rank-1 rate below the floor", () => {
    const TAKEN = "roll the schema migrations back before production";
    const withTakenPrompt = () => {
        const cases = syntheticCases();
        cases["deploy-check"].positive.push({ prompt: TAKEN });
        return cases;
    };
    const notFirstLines = (text) => text.split("\n").filter((line) => /^ {4}\S+ rank \d+, first is \S+: "/.test(line));
    it("lists every positive prompt whose skill is not first, with the skill that is, and says how many the floor needs", () => {
        const root = writeRepo(withTakenPrompt());
        try {
            const report = runRoutingEval(root);
            const { evaluation } = report;
            assert.equal(evaluation.failed, 0, "every prompt of the fixture passes");
            const notFirst = evaluation.skills.flatMap((skill) => skill.positives).filter((p) => p.rank !== 1);
            const taken = notFirst.find((p) => p.prompt === TAKEN);
            assert.ok(taken?.pass && taken.rank === 2 && taken.top[0]?.name === "db-migrate", JSON.stringify(taken));
            const { text, ok } = formatReport(report, 100);
            assert.equal(ok, false);
            assert.match(text, /^FAIL routing: 0 failing prompt\(s\), 0 case file problem\(s\), 0 description pair\(s\) too similar, rank-1 rate below the floor\.$/m);
            const total = evaluation.positiveTotal;
            assert.ok(text.includes(`  The floor needs ${total} of the ${total} positive prompts to rank their skill first, and ${evaluation.rank1Total} do.`), text);
            assert.ok(text.includes(`    deploy-check rank 2, first is db-migrate: "${TAKEN}"`), text);
            assert.equal(notFirstLines(text).length, notFirst.length, text);
            assert.ok(text.includes(`  The ${notFirst.length} positive prompt(s) whose skill is not first, each with the skill that is:`), text);
            const cli = runCli([root, "--min-rank1", "100"]);
            assert.equal(cli.status, 1, cli.out);
            assert.ok(cli.out.includes(`    deploy-check rank 2, first is db-migrate: "${TAKEN}"`), cli.out);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("prints no such list at or above the floor, and rounds the number the floor needs up", () => {
        const root = writeRepo(withTakenPrompt());
        try {
            const report = runRoutingEval(root);
            const passing = formatReport(report, 0);
            assert.equal(passing.ok, true, passing.text);
            assert.deepEqual(notFirstLines(passing.text), []);
            assert.doesNotMatch(passing.text, /The floor needs/);
            // 10 positive prompts and a floor of 95%: nine and a half prompts is ten.
            assert.equal(report.evaluation.positiveTotal, 10);
            const below = formatReport(report, 95);
            assert.equal(below.ok, false);
            assert.ok(below.text.includes("  The floor needs 10 of the 10 positive prompts to rank their skill first"), below.text);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
describe("skill routing: this repository", () => {
    const report = runRoutingEval(REPO_ROOT);
    const skillNames = report.skills.map((s) => s.name);
    const of = (kind) => report.problems.filter((p) => p.kind === kind).map((p) => `${p.skill}: ${p.detail}`);
    it("every bundled skill has a case file", () => {
        assert.ok(skillNames.length > 0, "no bundled skills were found");
        assert.deepEqual(of("missing-case-file"), []);
    });
    it("every case file parses and is named after its skill", () => {
        assert.deepEqual(of("invalid-file"), []);
    });
    it("no case file names a skill that does not exist", () => {
        assert.deepEqual(of("unknown-skill"), []);
    });
    it("every case file has at least 3 positive and 2 negative prompts", () => {
        assert.deepEqual([...of("too-few-positive"), ...of("too-few-negative")], []);
    });
    it("no prompt is repeated across case files", () => {
        assert.deepEqual(of("duplicate-prompt"), []);
    });
    it("every negative names an existing owner that is not the skill itself", () => {
        assert.deepEqual(of("bad-owner"), []);
    });
    it("every positive prompt ranks its skill inside top_k with a score above zero", () => {
        const failing = report.evaluation.skills.flatMap((s) => s.positives
            .filter((p) => !p.pass)
            .map((p) => `${p.skill} rank ${p.rank} of top_k ${p.topK}: "${p.prompt}" went to ${p.top
            .map((t) => `${t.name} ${t.score.toFixed(3)}`)
            .join(", ")}`));
        assert.deepEqual(failing, []);
    });
    it("every negative prompt goes to its owner ahead of the skill", () => {
        const failing = report.evaluation.skills.flatMap((s) => s.negatives
            .filter((n) => !n.pass)
            .map((n) => `${n.skill} rank ${n.skillRank}, owner ${n.owner} rank ${n.ownerRank}: "${n.prompt}"`));
        assert.deepEqual(failing, []);
    });
    it("no two descriptions are 0.75 or more similar", () => {
        assert.equal(MAX_DESCRIPTION_SIMILARITY, 0.75);
        const tooClose = report.similarPairs
            .filter((p) => p.score >= MAX_DESCRIPTION_SIMILARITY)
            .map((p) => `${p.a} and ${p.b}: ${p.score.toFixed(3)}`);
        assert.deepEqual(tooClose, []);
    });
    it("the rank-1 rate is at or above the floor", () => {
        assert.ok(report.evaluation.rank1RatePct >= RANK1_RATE_FLOOR_PCT, `rank-1 rate ${report.evaluation.rank1RatePct.toFixed(1)}% is below the floor of ${RANK1_RATE_FLOOR_PCT}%`);
    });
});
