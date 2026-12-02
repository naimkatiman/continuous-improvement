/**
 * Skill and command renderers
 *
 * The blocks the docs print, as Markdown, from the skill and command entries
 * of lib/catalog.mjs. bin/check-generated-docs.mjs splices each between a
 * marker pair and fails when a doc differs from what these functions return.
 *
 *   renderSkillsByTier  the short table of docs/skills.md
 *   renderSkillsFull    the full table of docs/skills.md
 *   renderTierTable     one table per tier in skills/README.md
 *   renderCommandList   the fenced command list of docs/commands.md
 *   renderLawMatrix     the Law Coverage Matrix of CONTRIBUTING.md
 *   renderRoutingStats  the numbers of the routing eval in evals/README.md
 *   renderSpineUnplaced, renderUseCasesUnplaced
 *                       the rows docs/skill-use-cases.md prints for a skill
 *                       that has no hand-written row there yet
 *
 * Pure: the functions read no file and change no list they are given. Every
 * table lists the tiers in TIER_ORDER and the skills of a tier by name.
 */

import type { RoutingReport } from "../bin/eval-routing.mjs";
import {
  COMMAND_GROUP_IDS,
  COMMAND_SUMMARY_MAX_CHARS,
  SPINE_TIERS,
  notForOf,
  useWhenOf,
  type CommandEntry,
  type CommandGroup,
  type SkillEntry,
} from "./catalog.mjs";
import { LOOP_STAGES } from "./loop-stages.mjs";
import { lawTag } from "./skill-catalog.mjs";
import { TIER_ORDER, groupSkillsByTier, type SkillTier } from "./skill-tiers.mjs";

/** What the code column prints for a skill that no code backs. */
const NO_CODE = "Prose";
const CORE_LAW = "all 7 (the spec)";
const FEATURED_MARK = " ⭐";

/** Law number to the title of its heading in SKILL.md, from the loop table. */
const LAW_TITLES: ReadonlyMap<string, string> = new Map(
  LOOP_STAGES.map((stage) => [String(stage.law), stage.lawTitle]),
);

/** A text as one table cell: a line break becomes a space and a pipe is escaped. */
function cell(text: string): string {
  return text.replace(/\s*\r?\n\s*/g, " ").replace(/\\?\|/g, "\\|");
}

function row(cells: readonly string[]): string {
  return `| ${cells.join(" | ")} |`;
}

function inTierOrder(skills: readonly SkillEntry[]): SkillEntry[] {
  const groups = groupSkillsByTier(skills);
  return TIER_ORDER.flatMap((tier) => groups[tier]);
}

function star(skill: SkillEntry): string {
  return skill.tier === "featured" ? FEATURED_MARK : "";
}

/**
 * The short table of docs/skills.md: tier, name, summary and the code behind
 * the skill. (U) marks a skill only the user can invoke, (M) one only the
 * model can.
 */
export function renderSkillsByTier(skills: readonly SkillEntry[]): string {
  const lines = ["| Tier | Skill | What it describes | Backed by |", "|---|---|---|---|"];
  for (const skill of inTierOrder(skills)) {
    const invoker = skill.userOnly ? " (U)" : skill.modelOnly ? " (M)" : "";
    lines.push(row([skill.tier, `\`${skill.name}\`${invoker}`, cell(skill.summary), cell(skill.backedBy ?? NO_CODE)]));
  }
  return lines.join("\n");
}

/**
 * The full table of docs/skills.md: a running number, a link to the skill
 * file from docs/, tier, Law tag, what the skill tells the agent to do and
 * the code behind it. The core skill carries no Law tag and is the spec for
 * all seven.
 */
export function renderSkillsFull(skills: readonly SkillEntry[]): string {
  const lines = [
    "| # | Skill | Tier | Law | What it tells the agent to do | Code behind it |",
    "|---|-------|------|-----|-------------------------------|----------------|",
  ];
  inTierOrder(skills).forEach((skill, index) => {
    const target = skill.tier === "core" ? "../SKILL.md" : `../skills/${skill.name}.md`;
    lines.push(
      row([
        String(index + 1),
        `[\`${skill.name}\`](${target})${star(skill)}`,
        skill.tier,
        skill.tier === "core" ? CORE_LAW : lawTag(skill.laws) ?? "",
        cell(skill.does),
        cell(skill.backedBy ?? NO_CODE),
      ]),
    );
  });
  return lines.join("\n");
}

/** "Use when a plan looks timid." as a cell: "A plan looks timid". */
function useItWhen(description: string): string {
  const situation = useWhenOf(description).replace(/^Use when\s+/, "").replace(/\.$/, "");
  return situation.charAt(0).toUpperCase() + situation.slice(1);
}

/** The Laws of a skill with their titles: "Law 4 (Verify Before Reporting)". */
function lawsWithTitles(skill: SkillEntry): string {
  if (skill.tier === "core") return "All 7 Laws (the spec)";
  if (skill.laws[0] === "all") return "All 7 Laws";
  if (skill.laws[0] === "activator") return "Activator";
  return skill.laws
    .map((law) => {
      const title = LAW_TITLES.get(law);
      return title === undefined ? `Law ${law}` : `Law ${law} (${title})`;
    })
    .join(", ");
}

/**
 * One tier's table in skills/README.md: a link to the skill file beside the
 * README, what the skill tells the agent to do, the situation from the
 * description's "Use when" sentence, and the Laws with their titles. It
 * prints no code column: docs/skills.md has that.
 */
export function renderTierTable(skills: readonly SkillEntry[], tier: SkillTier): string {
  const lines = [
    "| Skill | What it tells the agent to do | Use it when | Law |",
    "|-------|-------------------------------|-------------|-----|",
  ];
  for (const skill of groupSkillsByTier(skills)[tier]) {
    const target = skill.tier === "core" ? "../SKILL.md" : `${skill.name}.md`;
    lines.push(
      row([
        `[\`${skill.name}\`](${target})${star(skill)}`,
        cell(skill.does),
        cell(useItWhen(skill.description)),
        lawsWithTitles(skill),
      ]),
    );
  }
  return lines.join("\n");
}

const GROUP_HEADINGS: Record<CommandGroup, string> = {
  memory: "Memory and lessons",
  git: "Git, review and shipping",
  planning: "Planning and alignment",
  orchestration: "Orchestration",
  reference: "Reference and setup",
};

/** The groups of the command list, in the order it prints them, each with its heading. */
export const COMMAND_GROUPS: readonly { id: CommandGroup; heading: string }[] = COMMAND_GROUP_IDS.map((id) => ({
  id,
  heading: GROUP_HEADINGS[id],
}));

const FENCE = "```";
/** The spaces between the longest `/name` and its summary. */
const NAME_GAP = 2;
/** The width a summary is padded to before a flag: the longest summary and two spaces. */
const SUMMARY_WIDTH = COMMAND_SUMMARY_MAX_CHARS + 2;
/** What a line of the command list ends with for each value of the `needs` key. */
const NEEDS_FLAG: Readonly<Record<string, string>> = { mcp: "[MCP]", clone: "[clone]" };

function byName<T extends { name: string }>(a: T, b: T): number {
  return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
}

/**
 * The command list of docs/commands.md, with its two fence lines: a heading
 * per group in the order of COMMAND_GROUPS, then one line per command of the
 * group, by name. A line is `/name` at column 0, the summary at the column
 * the longest name gives, and [MCP] or [clone] after the summary column when
 * the command has a `needs` key. A group with no command prints nothing, and
 * so does a command whose group is not one of COMMAND_GROUPS, which
 * validateCommands reports.
 */
export function renderCommandList(commands: readonly CommandEntry[]): string {
  const nameWidth = Math.max(0, ...commands.map((entry) => entry.name.length + 1)) + NAME_GAP;
  const sections: string[] = [];
  for (const group of COMMAND_GROUPS) {
    const members = commands.filter((entry) => entry.group === group.id).sort(byName);
    if (members.length === 0) continue;
    const lines = members.map((entry) => {
      const flag = entry.needs === undefined ? undefined : NEEDS_FLAG[entry.needs];
      const summary = flag === undefined ? entry.summary : `${entry.summary.padEnd(SUMMARY_WIDTH)}${flag}`;
      return `${`/${entry.name}`.padEnd(nameWidth)}${summary}`.trimEnd();
    });
    sections.push([group.heading, ...lines].join("\n"));
  }
  return [FENCE, ...(sections.length > 0 ? [sections.join("\n\n")] : []), FENCE].join("\n");
}

/**
 * The "Code that runs" cell of each row of the Law Coverage Matrix: what a
 * hook does for that Law, and whether it is on by default. Hand-written, and
 * kept here because no skill or command file owns a Law. src/lib/loop-stages.mts
 * holds the user-facing version of the same facts; when the two disagree,
 * that file is right.
 */
const LAW_CODE: Readonly<Record<string, string>> = {
  "1": "`hooks/gateguard.mjs` denies an edit of an existing file the session has not read. On by default; `CI_GATEGUARD_FILE_GATE=off` turns it off",
  "2": "`hooks/goal-drift-stop.mjs` scores recent calls against the `## Goal` in `task_plan.md` and writes a debug-log line. It sends a drifted wrap-up back only with `CI_GOAL_DRIFT_GATE=block`, shown to work on Claude Code only. No hook requires a plan",
  "3": 'None checks "one thing at a time". `hooks/gateguard.mjs` denies destructive commands on every call. `hooks/hook-pack.mjs` denies a push to a protected branch and a commit staging more than 15 files, only with `CI_HOOKPACK_GATE=block`',
  "4": "`hooks/typecheck-stop.mjs` holds a turn open on a failing typecheck, only with `CI_TYPECHECK_GATE=block` and only for TypeScript. No hook runs tests, lint or a build",
  "5": "None",
  "6": "None",
  "7": "`bin/observe.mjs` logs each tool call that runs. `hooks/session.mjs` prints up to 10 saved lessons at session start. Neither can refuse a call, and nothing saves or applies a lesson for you",
  all: "None",
  activator:
    "`hooks/companion-preference.mjs` logs a `Skill` call that names one of four skills, two of which (`context-budget` and `ralph`) this plugin does not ship. It denies only when the settings key `continuous_improvement.companion_preference` is `strict-companions`",
};

const NOTHING = "None";

/** What the guidance cell of a row prints when no skill and no command is tagged with it. */
const EMPTY_GUIDANCE: Readonly<Record<string, string>> = {
  "6": "The Law 6 section of the core skill, [SKILL.md](SKILL.md). No other skill carries a Law 6 tag since `ralph` was retired",
};

/** The rows of the Law Coverage Matrix: the tag a skill or command carries, and the label of its row. */
const MATRIX_ROWS: readonly { tag: string; label: string }[] = [
  ...["1", "2", "3", "4", "5", "6", "7"].map((law) => {
    const title = LAW_TITLES.get(law);
    return { tag: law, label: title === undefined ? `Law ${law}` : `Law ${law}, ${title}` };
  }),
  { tag: "all", label: "All 7" },
  { tag: "activator", label: "Activator (routes to Law-aligned skills)" },
];

/** "`/a`", "`/a` and `/b`", "`/a`, `/b` and `/c`". */
function listOf(items: readonly string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/**
 * The Law Coverage Matrix of CONTRIBUTING.md: a row per Law, then a row for
 * the skills tagged with all seven and a row for the activator. A row lists
 * the skills tagged with it, by tier then name, then the commands tagged with
 * it, by name. A command is left out of a row that already lists a skill of
 * the same name. The link in the Law 6 cell is relative to the repository
 * root, where CONTRIBUTING.md is.
 *
 * After the table comes one sentence that names the commands no row can
 * list: they carry no Law and have no skill of the same name. It is left out
 * when there is no such command.
 */
export function renderLawMatrix(skills: readonly SkillEntry[], commands: readonly CommandEntry[]): string {
  const lines = [
    "| Law | Guidance the agent reads (skills, `/commands`) | Code that runs |",
    "|-----|------------------------------------------------|----------------|",
  ];
  const ordered = inTierOrder(skills);
  for (const { tag, label } of MATRIX_ROWS) {
    const rowSkills = ordered.filter((skill) => skill.laws.includes(tag)).map((skill) => skill.name);
    const rowCommands = commands
      .filter((entry) => entry.laws.includes(tag) && !rowSkills.includes(entry.name))
      .map((entry) => entry.name)
      .sort();
    const names = [...rowSkills.map((name) => `\`${name}\``), ...rowCommands.map((name) => `\`/${name}\``)];
    const guidance = names.length > 0 ? names.join(", ") : EMPTY_GUIDANCE[tag] ?? NOTHING;
    lines.push(row([`**${label}**`, guidance, LAW_CODE[tag] ?? NOTHING]));
  }

  const skillNames = new Set(skills.map((skill) => skill.name));
  const unplaced = commands
    .filter((entry) => entry.laws.length === 0 && !skillNames.has(entry.name))
    .map((entry) => `\`/${entry.name}\``)
    .sort();
  if (unplaced.length === 1) {
    lines.push("", `This command carries no Law and has no skill of the same name, so no row lists it: ${unplaced[0]}.`);
  } else if (unplaced.length > 1) {
    lines.push("", `These commands carry no Law and have no skill of the same name, so no row lists them: ${listOf(unplaced)}.`);
  }
  return lines.join("\n");
}

/** "1 skill", "22 skills". */
function counted(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

/**
 * The numbers of the routing eval, as evals/README.md states them, on one
 * line: the skills, the case files that parsed, the prompts in them, whether
 * every prompt holds, the share of positive prompts whose skill ranks first,
 * and the two descriptions most alike. It says "every prompt passing" only
 * when no prompt fails and no case file has a problem. Otherwise it says how
 * many fail and how many problems there are.
 */
export function renderRoutingStats(report: RoutingReport): string {
  const { evaluation, problems, similarPairs } = report;
  const wrong: string[] = [];
  if (evaluation.failed > 0) wrong.push(`${counted(evaluation.failed, "prompt")} failing`);
  if (problems.length > 0) wrong.push(counted(problems.length, "case file problem"));
  const sentences = [
    `${counted(report.skills.length, "skill")}, ${counted(evaluation.skills.length, "case file")}, ` +
      `${evaluation.positiveTotal} positive and ${counted(evaluation.negativeTotal, "negative prompt")}, ` +
      `${wrong.length === 0 ? "every prompt passing" : wrong.join(" and ")}.`,
    `The rank-1 rate is ${evaluation.rank1RatePct.toFixed(1)}% (${evaluation.rank1Total} of ${evaluation.positiveTotal}).`,
  ];
  const closest = similarPairs[0];
  if (closest !== undefined) {
    sentences.push(
      `The most similar pair of descriptions is \`${closest.a}\` and \`${closest.b}\` at ${closest.score.toFixed(3)}.`,
    );
  }
  return sentences.join(" ");
}

/**
 * The skills a stretch of Markdown has a table row for: the backticked name
 * that opens a row at column 0, as in "| `recall` | 1 | ...". A name anywhere
 * else in a row or in prose is not a row for that skill.
 */
export function placedSkillNames(text: string): Set<string> {
  const names = new Set<string>();
  for (const match of text.matchAll(/^\|[ \t]*`([a-z0-9]+(?:-[a-z0-9]+)*)`/gm)) names.add(match[1]!);
  return names;
}

const UNPLACED_LEAD = "has a hand-written row above. These rows are written from the skill files until one is added:";

/** What the "Not for" cell prints for a description with no such sentence. */
const NO_BOUNDARY = "none stated";

/** "Not for small edits." as a cell: "Small edits". */
function notFor(description: string): string {
  const boundary = notForOf(description).replace(/^Not for\s+/, "").replace(/\.$/, "");
  return boundary === "" ? NO_BOUNDARY : boundary.charAt(0).toUpperCase() + boundary.slice(1);
}

/**
 * What docs/skill-use-cases.md prints below its hand-written spine table: one
 * sentence when every skill of SPINE_TIERS is in `placed`, otherwise a table
 * of its own with a row per missing skill, written from the skill file. A
 * comment line ends a Markdown table, so the rows cannot be added to the
 * hand-written one.
 */
export function renderSpineUnplaced(skills: readonly SkillEntry[], placed: ReadonlySet<string>): string {
  const missing = inTierOrder(skills).filter((skill) => SPINE_TIERS.includes(skill.tier) && !placed.has(skill.name));
  if (missing.length === 0) return "Every core, featured and tier-1 skill has a row above.";
  const lines = [
    `Not every core, featured and tier-1 skill ${UNPLACED_LEAD}`,
    "",
    "| Skill | Tier | Law | The one job it does | Reach for it when |",
    "|---|---|---|---|---|",
  ];
  for (const skill of missing) {
    lines.push(
      row([
        `\`${skill.name}\`${star(skill)}`,
        skill.tier,
        skill.tier === "core" ? "all 7" : lawTag(skill.laws) ?? "",
        cell(skill.summary),
        cell(useItWhen(skill.description)),
      ]),
    );
  }
  return lines.join("\n");
}

/**
 * What docs/skill-use-cases.md prints at the end of its section with a use
 * case for every skill: one sentence when every skill is in `placed`,
 * otherwise a table of its own with a row per missing skill. The row gives
 * the situation of the description's "Use when" sentence and the boundary of
 * its "Not for" sentence.
 */
export function renderUseCasesUnplaced(skills: readonly SkillEntry[], placed: ReadonlySet<string>): string {
  const missing = inTierOrder(skills).filter((skill) => !placed.has(skill.name));
  if (missing.length === 0) return "Every bundled skill has a row above.";
  const lines = [`Not every bundled skill ${UNPLACED_LEAD}`, "", "| Skill | Reach for it when | Not for |", "|---|---|---|"];
  for (const skill of missing) {
    lines.push(row([`\`${skill.name}\``, cell(useItWhen(skill.description)), cell(notFor(skill.description))]));
  }
  return lines.join("\n");
}
