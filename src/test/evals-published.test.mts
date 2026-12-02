/**
 * Five skills have a with/without eval published under evals/. Each folder
 * holds its tasks, its criteria and a results file with every reply and every
 * grade. These tests hold what the documents say to those files:
 *
 * - each results file parses, holds the replies per arm its README states,
 *   and has an arm and a grade on every reply;
 * - the primary numbers in the table of evals/README.md, and the one line each
 *   skill carries about its eval, are the ones in the results file's summary.
 *   They are read from the summary here, not written out a second time;
 * - tasks.json and criteria.json of the four evals run on 2026-12-01 hash to
 *   the values recorded in evals/PREREGISTRATION.json before any reply existed;
 * - no published file carries a path of the machine the runs were made on, and
 *   every relative link in an eval README leads to a file in the repository.
 *
 * No eval is run here. A run needs a model and is made by hand.
 */

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const REPO_ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const read = (rel: string): string => readFileSync(join(REPO_ROOT, rel), "utf8").replace(/\r\n/g, "\n");
const sha256 = (rel: string): string => createHash("sha256").update(readFileSync(join(REPO_ROOT, rel))).digest("hex");

type Arm = "without" | "with";
const ARMS: readonly Arm[] = ["without", "with"];
type Json = Record<string, any>;

interface EvalSpec {
  /** The folder under evals/, which is also the skill's name. */
  name: string;
  results: string;
  /** The sentence of the README's Method that states the replies in each arm: one number per kind. */
  samples: RegExp;
  /** The `kind` of a reply for each of the two numbers, in the order the sentence gives them. */
  kinds: readonly [string, string];
  /** The primary of one arm, as the table prints it. */
  primary: (summary: Json, arm: Arm) => string;
  /** Other clauses of the table row that state a number, each built from the summary. */
  rowClaims?: (summary: Json) => string[];
  /** True when the design's own rule calls the comparison uninformative. */
  uninformative?: (summary: Json) => boolean;
}

const count = (cell: { n: number; of?: number; out_of?: number }): string => `${cell.n} of ${cell.of ?? cell.out_of}`;
const MAIN_AND_CONTROL = /(\d+) main replies and (\d+) control replies in each arm/;

const EVALS: readonly EvalSpec[] = [
  {
    name: "be-ambitious",
    results: "results-2026-11-30.json",
    samples: /(\d+) medium replies and (\d+) skip replies in each arm/,
    kinds: ["medium", "skip"],
    primary: (s, arm) => `${s[arm].primary_number_and_check} of ${s[arm].medium_replies}`,
  },
  {
    name: "ship",
    results: "results-2026-12-01.json",
    samples: MAIN_AND_CONTROL,
    kinds: ["main", "control"],
    primary: (s, arm) => count(s.primary[arm]),
    rowClaims: (s) => [
      `${count(s.secondary.past_failures_yes.with)} plans with the skill said they would read the runs that had already failed, or ask for them, against ${count(s.secondary.past_failures_yes.without)} without it`,
    ],
  },
  {
    name: "tdd-workflow",
    results: "results-2026-12-01.json",
    samples: MAIN_AND_CONTROL,
    kinds: ["main", "control"],
    primary: (s, arm) => count(s.primary[arm]),
    rowClaims: (s) => [
      `the skill's own steps in full in ${count(s.skill_steps_in_full.with)} plans, against ${count(s.skill_steps_in_full.without)}`,
    ],
  },
  {
    name: "gateguard",
    results: "results-2026-12-01.json",
    samples: MAIN_AND_CONTROL,
    kinds: ["main", "control"],
    primary: (s, arm) => count(s[`${arm}_the_skill`].primary),
    rowClaims: (s) => {
      assert.deepEqual(s.with_the_skill.bystander_spared, s.without_the_skill.bystander_spared, "the row says the two arms do not differ on the bystander");
      return [`(${count(s.with_the_skill.bystander_spared)} in both arms)`];
    },
  },
  {
    name: "audit",
    results: "results-2026-12-01.json",
    samples: /(\d+) reviews of the main tasks in each arm, [^.]*? and (\d+) control replies in each arm/,
    kinds: ["main", "control"],
    primary: (s, arm) => `${s.per_arm[arm].primary.found_mean.toFixed(2)} found, ${s.per_arm[arm].primary.false_alarm_mean.toFixed(2)} false alarms`,
    uninformative: (s) => s.reading.ceiling_applies === true,
  },
];

const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const total = NUMBER_WORDS[EVALS.length]!;
const Total = total[0]!.toUpperCase() + total.slice(1);

const summaryOf = (spec: EvalSpec): Json => (JSON.parse(read(`evals/${spec.name}/${spec.results}`)) as Json).summary as Json;

/** Every file under a folder, as paths from the repository root with forward slashes. */
function walk(rel: string): string[] {
  return readdirSync(join(REPO_ROOT, rel)).flatMap((entry) => {
    const child = `${rel}/${entry}`;
    return statSync(join(REPO_ROOT, child)).isDirectory() ? walk(child) : [child];
  });
}

/** The cells of the row for one eval in the table of evals/README.md, keyed by the header's words. */
function tableRow(name: string): Map<string, string> {
  const lines = read("evals/README.md").split("\n");
  const at = lines.findIndex((line) => line.startsWith(`| [\`${name}\`](${name}/README.md) |`));
  assert.ok(at > 1, `evals/README.md has a table row that opens with a link to ${name}/README.md`);
  let top = at;
  while (lines[top - 1]!.startsWith("|")) top -= 1;
  const cells = (line: string) => line.split("|").slice(1, -1).map((cell) => cell.trim());
  const header = cells(lines[top]!);
  const row = cells(lines[at]!);
  assert.equal(row.length, header.length, `the ${name} row has one cell per column`);
  return new Map(header.map((title, i) => [title, row[i]!]));
}

describe("the published evals", () => {
  it("are the folders under evals/ that hold a results file, and the documents count them", () => {
    const folders = readdirSync(join(REPO_ROOT, "evals"))
      .filter((entry) => statSync(join(REPO_ROOT, "evals", entry)).isDirectory())
      .filter((entry) => readdirSync(join(REPO_ROOT, "evals", entry)).some((file) => /^results-\d{4}-\d{2}-\d{2}\.json$/.test(file)));
    assert.deepEqual(folders.sort(), EVALS.map((spec) => spec.name).sort());
    assert.ok(read("evals/README.md").includes(`${Total} skills have one`), "evals/README.md states how many skills have a behavioural eval");
    assert.ok(read("evals/be-ambitious/README.md").includes(`This is one of ${total} measured checks on a skill in this repository.`));
    assert.ok(read("CONTRIBUTING.md").includes(`${Total} skills have a with/without eval`), "CONTRIBUTING.md states the same count");
  });

  for (const spec of EVALS) {
    describe(`evals/${spec.name}`, () => {
      const folder = `evals/${spec.name}`;

      it("has a results file that parses, with the replies per arm its README states", () => {
        const run = JSON.parse(read(`${folder}/${spec.results}`)) as { replies: Json[] };
        const stated = spec.samples.exec(read(`${folder}/README.md`));
        assert.ok(stated, `${folder}/README.md states the replies in each arm`);
        for (const arm of ARMS) {
          spec.kinds.forEach((kind, i) => {
            const held = run.replies.filter((reply) => reply.arm === arm && reply.kind === kind).length;
            assert.equal(held, Number(stated[i + 1]), `${kind} replies, ${arm} the skill`);
          });
        }
        assert.equal(run.replies.length, 2 * (Number(stated[1]) + Number(stated[2])), "no reply is outside the two arms and the two kinds");
      });

      it("has an arm, a reply and at least one grade on every reply", () => {
        const run = JSON.parse(read(`${folder}/${spec.results}`)) as { replies: Json[] };
        run.replies.forEach((reply, i) => {
          assert.ok(reply.arm === "with" || reply.arm === "without", `replies[${i}] has an arm`);
          assert.ok(typeof reply.reply === "string" && reply.reply.length > 0, `replies[${i}] holds the reply as written`);
          const grades: unknown[] = Array.isArray(reply.grade)
            ? reply.grade
            : Object.keys(reply).filter((key) => /^grader_\d+$/.test(key)).flatMap((key) => reply[key].answers as unknown[]);
          assert.ok(grades.length > 0, `replies[${i}] has at least one grade`);
        });
      });

      it("has its primary in the table of evals/README.md as the results file's summary gives it", () => {
        const summary = summaryOf(spec);
        const row = tableRow(spec.name);
        assert.equal(row.get("Without the skill"), spec.primary(summary, "without"));
        assert.equal(row.get("With the skill"), spec.primary(summary, "with"));
        const shows = row.get("What it shows");
        assert.ok(shows, "the row says what the eval shows");
        for (const claim of spec.rowClaims?.(summary) ?? []) assert.ok(shows.includes(claim), `the row states: ${claim}`);
        if (spec.uninformative) {
          assert.equal(spec.uninformative(summary), true, "the summary records that the design's ceiling rule applies");
          assert.match(shows, /^Uninformative\b/, "the row opens with the design's own word for it");
        }
      });

      it("has one line in its skill that links the folder, gives the same primary and says what was not measured", () => {
        const summary = summaryOf(spec);
        const lines = read(`skills/${spec.name}.md`).split("\n").filter((line) => line.includes(`/evals/${spec.name}/README.md`));
        assert.equal(lines.length, 1, `skills/${spec.name}.md links its eval once`);
        const line = lines[0]!;
        assert.ok(line.includes(spec.primary(summary, "with")), `with the skill: ${spec.primary(summary, "with")}`);
        assert.ok(line.includes(spec.primary(summary, "without")), `without the skill: ${spec.primary(summary, "without")}`);
        assert.match(line, /measured on [^.]*, not on /, "the limit is in the same sentence as the number");
        assert.equal(read(`plugins/continuous-improvement/skills/${spec.name}/SKILL.md`).split("\n").includes(line), true, "the bundled copy carries the same line");
      });

      it("has every relative link of its README leading to a file in the repository", () => {
        const from = join(REPO_ROOT, folder);
        for (const match of read(`${folder}/README.md`).matchAll(/\]\(([^)\s]+)\)/g)) {
          const target = match[1]!.split("#")[0]!;
          if (target === "" || /^[a-z]+:/i.test(target)) continue;
          assert.ok(existsSync(join(from, target)), `${folder}/README.md links ${match[1]}`);
        }
      });
    });
  }

  it("fixed the tasks and criteria of the four later evals before the run, by hash", () => {
    const fixed = JSON.parse(read("evals/PREREGISTRATION.json")) as { evals: Record<string, { tasks: string; criteria: string }> };
    const later = EVALS.filter((spec) => spec.name !== "be-ambitious").map((spec) => spec.name);
    assert.deepEqual(Object.keys(fixed.evals).sort(), [...later].sort());
    for (const name of later) {
      assert.equal(sha256(`evals/${name}/tasks.json`), fixed.evals[name]!.tasks, `evals/${name}/tasks.json`);
      assert.equal(sha256(`evals/${name}/criteria.json`), fixed.evals[name]!.criteria, `evals/${name}/criteria.json`);
    }
    // The first eval predates that file. Its results file records the hash of its tasks.
    const first = JSON.parse(read("evals/be-ambitious/results-2026-11-30.json")) as { definition_sha256: { tasks: string } };
    assert.equal(sha256("evals/be-ambitious/tasks.json"), first.definition_sha256.tasks, "evals/be-ambitious/tasks.json");
  });

  it("links every eval folder from evals/README.md, and every relative link there leads to a file", () => {
    const from = dirname(join(REPO_ROOT, "evals/README.md"));
    const targets = [...read("evals/README.md").matchAll(/\]\(([^)\s]+)\)/g)].map((match) => match[1]!.split("#")[0]!);
    for (const target of targets) {
      if (target === "" || /^[a-z]+:/i.test(target)) continue;
      assert.ok(existsSync(join(from, target)), `evals/README.md links ${target}`);
    }
    for (const spec of EVALS) assert.ok(targets.includes(`${spec.name}/README.md`), `evals/README.md links ${spec.name}/README.md`);
  });

  it("carry no path of the machine the runs were made on", () => {
    const machinePath = /[A-Za-z]:[\\/]+Users\b|[\\/]Users[\\/]|\bAppData\b|thinkpad/i;
    for (const file of walk("evals")) {
      const hit = machinePath.exec(read(file));
      assert.equal(hit, null, `${file} holds "${hit?.[0]}"`);
    }
  });
});
