// Routing case files: the prompts each bundled skill is judged on.
//
// One file per skill at evals/cases/<skill>.json:
//
//   {
//     "skill": "<name>",
//     "positive": [ { "prompt": "...", "top_k": 3 } ],
//     "negative": [ { "prompt": "...", "owner": "<other skill name>" } ]
//   }
//
// positive: something a user says that should reach this skill. The skill must
//   rank inside top_k (3 when left out) with a score above zero.
// negative: a prompt that belongs to the owner skill. The owner must score
//   higher than this skill, so this skill is never first for it.
//
// This module holds the rules and no file access: the caller reads the files
// (bin/eval-routing.mjs does) and passes the text in.
import { rank } from "./skill-routing.mjs";
export const DEFAULT_TOP_K = 3;
export const MIN_POSITIVE_PROMPTS = 3;
export const MIN_NEGATIVE_PROMPTS = 2;
/** Two descriptions at or above this cosine similarity are too alike to route between. */
export const MAX_DESCRIPTION_SIMILARITY = 0.75;
/**
 * The lowest acceptable rank-1 rate, in percent: the share of positive prompts
 * whose skill ranks first. The test suite and `npm run eval:routing` both read
 * it from here.
 *
 * Set from a measurement: 91 of 118 positive prompts ranked first (77.1%) when
 * every skill first had a case file, and the floor is that rate less five
 * points, rounded down. Raise it when the measured rate rises. Do not lower it
 * to let a change through: a drop this large means descriptions got worse.
 */
export const RANK1_RATE_FLOOR_PCT = 72;
/** How many ranked skills a result keeps for the report. */
const TOP_SHOWN = 3;
function isRecord(value) {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isText(value) {
    return typeof value === "string" && value.trim().length > 0;
}
function readPositive(value, index, errors) {
    const at = `positive[${index}]`;
    if (!isRecord(value) || !isText(value.prompt)) {
        errors.push(`${at}: "prompt" must be a non-empty string`);
        return null;
    }
    if (value.top_k === undefined)
        return { prompt: value.prompt };
    if (typeof value.top_k !== "number" || !Number.isInteger(value.top_k) || value.top_k < 1) {
        errors.push(`${at}: "top_k" must be a whole number of 1 or more`);
        return null;
    }
    return { prompt: value.prompt, top_k: value.top_k };
}
function readNegative(value, index, errors) {
    const at = `negative[${index}]`;
    if (!isRecord(value) || !isText(value.prompt)) {
        errors.push(`${at}: "prompt" must be a non-empty string`);
        return null;
    }
    if (!isText(value.owner)) {
        errors.push(`${at}: "owner" must name the skill the prompt belongs to`);
        return null;
    }
    return { prompt: value.prompt, owner: value.owner };
}
/** Check one case file's text against the schema. Any error rejects the whole file. */
export function parseCaseFile(file, raw) {
    let data;
    try {
        data = JSON.parse(raw);
    }
    catch (err) {
        return { file, cases: null, errors: [`invalid JSON: ${err.message}`] };
    }
    if (!isRecord(data)) {
        return { file, cases: null, errors: ["the file must hold one JSON object"] };
    }
    const errors = [];
    if (!isText(data.skill)) {
        errors.push('"skill" must be a non-empty string');
    }
    else if (file !== `${data.skill}.json`) {
        errors.push(`"skill" is "${data.skill}" but the file is ${file}: name it ${data.skill}.json`);
    }
    if (!Array.isArray(data.positive))
        errors.push('"positive" must be an array');
    if (!Array.isArray(data.negative))
        errors.push('"negative" must be an array');
    const positive = (Array.isArray(data.positive) ? data.positive : [])
        .map((entry, i) => readPositive(entry, i, errors))
        .filter((entry) => entry !== null);
    const negative = (Array.isArray(data.negative) ? data.negative : [])
        .map((entry, i) => readNegative(entry, i, errors))
        .filter((entry) => entry !== null);
    if (errors.length > 0 || !isText(data.skill))
        return { file, cases: null, errors };
    return { file, cases: { skill: data.skill, positive, negative }, errors: [] };
}
function normalizePrompt(prompt) {
    return prompt.trim().toLowerCase().replace(/\s+/g, " ");
}
/**
 * Everything that can be wrong with the set of case files before any prompt is
 * ranked: a skill with no file, a file for no skill, too few prompts, a prompt
 * used twice, and a negative whose owner is missing or is the skill itself.
 */
export function checkCaseStructure(skillNames, parsed) {
    const problems = [];
    const known = new Set(skillNames);
    const covered = new Set(parsed.map((p) => p.file.replace(/\.json$/, "")));
    for (const name of skillNames) {
        if (!covered.has(name)) {
            problems.push({
                kind: "missing-case-file",
                skill: name,
                detail: `no evals/cases/${name}.json`,
            });
        }
    }
    const firstUse = new Map();
    for (const entry of parsed) {
        if (entry.cases === null) {
            problems.push({
                kind: "invalid-file",
                skill: entry.file.replace(/\.json$/, ""),
                detail: entry.errors.join("; "),
            });
            continue;
        }
        const { skill, positive, negative } = entry.cases;
        if (!known.has(skill)) {
            problems.push({ kind: "unknown-skill", skill, detail: `${entry.file} names no bundled skill` });
        }
        if (positive.length < MIN_POSITIVE_PROMPTS) {
            problems.push({
                kind: "too-few-positive",
                skill,
                detail: `${positive.length} positive prompt(s), needs ${MIN_POSITIVE_PROMPTS}`,
            });
        }
        if (negative.length < MIN_NEGATIVE_PROMPTS) {
            problems.push({
                kind: "too-few-negative",
                skill,
                detail: `${negative.length} negative prompt(s), needs ${MIN_NEGATIVE_PROMPTS}`,
            });
        }
        for (const { prompt } of [...positive, ...negative]) {
            const key = normalizePrompt(prompt);
            const earlier = firstUse.get(key);
            if (earlier === undefined) {
                firstUse.set(key, skill);
                continue;
            }
            problems.push({
                kind: "duplicate-prompt",
                skill,
                detail: `"${prompt.trim()}" is used in ${earlier} and ${skill}`,
            });
        }
        for (const { prompt, owner } of negative) {
            if (owner === skill) {
                problems.push({
                    kind: "bad-owner",
                    skill,
                    detail: `"${prompt}" names ${skill} as its own owner`,
                });
            }
            else if (!known.has(owner)) {
                problems.push({
                    kind: "bad-owner",
                    skill,
                    detail: `"${prompt}" names owner ${owner}, which is no bundled skill`,
                });
            }
        }
    }
    return problems;
}
function place(ranked, name) {
    const index = ranked.findIndex((r) => r.name === name);
    return index === -1 ? { rank: 0, score: 0 } : { rank: index + 1, score: ranked[index].score };
}
function evaluateSkill(corpus, cases) {
    const positives = cases.positive.map((entry) => {
        const ranked = rank(corpus, entry.prompt);
        const own = place(ranked, cases.skill);
        const topK = entry.top_k ?? DEFAULT_TOP_K;
        return {
            skill: cases.skill,
            prompt: entry.prompt,
            topK,
            rank: own.rank,
            score: own.score,
            pass: own.rank >= 1 && own.rank <= topK && own.score > 0,
            top: ranked.slice(0, TOP_SHOWN),
        };
    });
    const negatives = cases.negative.map((entry) => {
        const ranked = rank(corpus, entry.prompt);
        const own = place(ranked, cases.skill);
        const owner = place(ranked, entry.owner);
        return {
            skill: cases.skill,
            prompt: entry.prompt,
            owner: entry.owner,
            skillRank: own.rank,
            skillScore: own.score,
            ownerRank: owner.rank,
            ownerScore: owner.score,
            pass: own.rank !== 1 && owner.rank >= 1 && owner.score > own.score,
            top: ranked.slice(0, TOP_SHOWN),
        };
    });
    return {
        skill: cases.skill,
        positives,
        negatives,
        positivesPassed: positives.filter((p) => p.pass).length,
        negativesPassed: negatives.filter((n) => n.pass).length,
        rank1: positives.filter((p) => p.rank === 1 && p.score > 0).length,
    };
}
/** Rank every prompt in every case file and say which hold. */
export function evaluateCases(corpus, caseFiles) {
    const skills = caseFiles.map((cases) => evaluateSkill(corpus, cases));
    const count = (pick) => skills.reduce((sum, s) => sum + pick(s), 0);
    const positiveTotal = count((s) => s.positives.length);
    const negativeTotal = count((s) => s.negatives.length);
    const passed = count((s) => s.positivesPassed + s.negativesPassed);
    const rank1Total = count((s) => s.rank1);
    return {
        skills,
        positiveTotal,
        negativeTotal,
        failed: positiveTotal + negativeTotal - passed,
        rank1Total,
        rank1RatePct: positiveTotal === 0 ? 0 : (rank1Total / positiveTotal) * 100,
    };
}
