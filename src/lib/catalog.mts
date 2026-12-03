/**
 * Skill and command catalog entries
 *
 * One record per bundled skill, read from the skill file's own frontmatter
 * (the root SKILL.md and skills/<name>.md). The skill tables in the docs print
 * three hand-written texts per skill, and each skill file carries them:
 *
 *   summary    the short-table cell in docs/skills.md, at most 160 characters
 *   does       what the skill tells the agent to do: the full-table cell in
 *              docs/skills.md and the row in skills/README.md
 *   backed-by  the script, hook or MCP tool behind the skill, and whether it
 *              is off by default. A skill with no code behind it leaves the
 *              key out.
 *
 * One record per slash command, read from commands/<name>.md. The command
 * list of docs/commands.md and the Law Coverage Matrix of CONTRIBUTING.md are
 * written from four keys of that file's frontmatter:
 *
 *   summary  the text of the command's line in the list, at most 62 characters
 *   group    the heading the line goes under: memory, git, planning,
 *            orchestration or reference
 *   needs    optional. `mcp` prints [MCP]: the command calls a tool of the MCP
 *            server. `clone` prints [clone]: the command runs a bin script
 *            that the plugin bundle does not ship
 *   law      optional. The Laws the command is listed under in the matrix,
 *            for a command whose description carries no Law tag: "5", or
 *            "5 + 7" for two
 *
 * validateSkills and validateCommands check the rules those keys must keep so
 * a doc can print them as they are. Both hold `name` to the file name, in the
 * characters the installer takes: the installer refuses a package with any
 * other name in it, and the README's recorded dry run is a run of that
 * installer. validateCommands asks for a `description` for the same reason:
 * the installer refuses a command without one. A skill without one already
 * fails, on the "Use when" sentence. Both also report a key that is a near miss
 * of a key this module or an agent reads (`backed_by`, `Needs`, `sumary`):
 * nothing reads such a key, so the docs would print the file as if the key
 * were absent. A key that is no near miss is left alone, because other
 * agents' loaders read keys of their own. bin/check-generated-docs.mjs runs
 * both inside `npm run verify:skill-count-prose`.
 *
 * deriveCatalogCounts counts what the docs state in a sentence: how many
 * skills, commands, names and files there are. The same check pins each of
 * those sentences to it.
 *
 * This module imports lawsOf from skill-catalog.mjs. skill-catalog.mjs must
 * not import this module.
 */

import { existsSync, readFileSync, readdirSync, statSync, type Dirent } from "node:fs";
import { join } from "node:path";

import { discoverSkillSources } from "../bin/check-skill-tiers.mjs";
import { lawsOf } from "./skill-catalog.mjs";
import { SKILL_NAME_MAX_CHARS, frontmatterDescriptionOf, frontmatterNameOf, isSkillName } from "./skill-export.mjs";
import { normalizeTier, parseFrontmatterFields, type SkillTier } from "./skill-tiers.mjs";

/** The longest `summary` the short table in docs/skills.md takes. */
export const SUMMARY_MAX_CHARS = 160;

const CORE_SKILL_FILE = "SKILL.md";

export interface SkillEntry {
  name: string;
  /** Path from the repository root, with forward slashes: "SKILL.md" or "skills/<name>.md". */
  file: string;
  tier: SkillTier;
  description: string;
  /** The short-table cell. "" when the key is missing. */
  summary: string;
  /** What the skill tells the agent to do. "" when the key is missing. */
  does: string;
  /** The code behind the skill. Undefined when no code backs it: the tables then print "Prose". */
  backedBy?: string;
  /** Law tags from the description: digits, or ["all"], or ["activator"]. See lawsOf. */
  laws: string[];
  /** `disable-model-invocation: true`: only the user can invoke the skill. */
  userOnly: boolean;
  /** `user-invocable: false`: only the model can invoke the skill. */
  modelOnly: boolean;
}

/** Every bundled skill, sorted by name, read from the files under repoRoot. */
export function loadSkills(repoRoot: string): SkillEntry[] {
  const corePath = join(repoRoot, CORE_SKILL_FILE);
  return discoverSkillSources(repoRoot).map((source) => {
    const fields = parseFrontmatterFields(readFileSync(source.path, "utf8"));
    const description = fields.description ?? "";
    const entry: SkillEntry = {
      name: source.name,
      file: source.path === corePath ? CORE_SKILL_FILE : `skills/${source.name}.md`,
      tier: normalizeTier(fields.tier),
      description,
      summary: fields.summary ?? "",
      does: fields.does ?? "",
      laws: lawsOf(description),
      userOnly: fields["disable-model-invocation"] === "true",
      modelOnly: fields["user-invocable"] === "false",
    };
    const backedBy = fields["backed-by"];
    if (backedBy) entry.backedBy = backedBy;
    return entry;
  });
}

/** The longest `summary` a line of the command list in docs/commands.md takes. */
export const COMMAND_SUMMARY_MAX_CHARS = 62;

/** The values of a command's `group` key, in the order docs/commands.md prints the groups. */
export const COMMAND_GROUP_IDS = ["memory", "git", "planning", "orchestration", "reference"] as const;
export type CommandGroup = (typeof COMMAND_GROUP_IDS)[number];

export interface CommandEntry {
  name: string;
  /** Path from the repository root, with forward slashes: "commands/<name>.md". */
  file: string;
  description: string;
  /** The text of the command's line in docs/commands.md. "" when the key is missing. */
  summary: string;
  /** The `group` key as written. "" when the key is missing. */
  group: string;
  /** The `needs` key as written: "mcp" or "clone". Undefined when the key is missing. */
  needs?: string;
  /** The Laws of the `law` key when there is one, otherwise the Law tags of the description. See lawsOf. */
  laws: string[];
  /** The text below the frontmatter. */
  body: string;
}

const COMMANDS_DIR = "commands";
const COMMANDS_README = "README.md";
/** The frontmatter and the line break after it. What follows is the body. */
const FRONTMATTER_BLOCK_RE = /^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/;

/**
 * Every slash command, sorted by name, read from commands/<name>.md under
 * repoRoot. The README of that folder is not a command. A repository with no
 * commands folder has no command.
 */
export function loadCommands(repoRoot: string): CommandEntry[] {
  let files: string[];
  try {
    files = readdirSync(join(repoRoot, COMMANDS_DIR));
  } catch {
    return [];
  }
  return files
    .filter((file) => file.endsWith(".md") && file !== COMMANDS_README)
    .map((file) => file.slice(0, -".md".length))
    .sort()
    .map((name) => {
      const text = readFileSync(join(repoRoot, COMMANDS_DIR, `${name}.md`), "utf8");
      const fields = parseFrontmatterFields(text);
      const description = fields.description ?? "";
      const entry: CommandEntry = {
        name,
        file: `${COMMANDS_DIR}/${name}.md`,
        description,
        summary: fields.summary ?? "",
        group: fields.group ?? "",
        laws: fields.law === undefined ? lawsOf(description) : fields.law.split(" + "),
        body: text.replace(FRONTMATTER_BLOCK_RE, ""),
      };
      if (fields.needs !== undefined) entry.needs = fields.needs;
      return entry;
    });
}

/** What the generated doc blocks are rendered from. */
export interface Catalog {
  skills: readonly SkillEntry[];
  commands: readonly CommandEntry[];
}

export function loadCatalog(repoRoot: string): Catalog {
  return { skills: loadSkills(repoRoot), commands: loadCommands(repoRoot) };
}

const USE_WHEN_RE = /\bUse when\b[\s\S]*?(?:\.(?=\s|$)|$)/;

/**
 * The sentence of a description that starts with "Use when", up to and
 * including its first full stop that a space or the end follows. A full stop
 * inside a file name (task_plan.md) does not end it. "" when there is none.
 */
export function useWhenOf(description: string | undefined): string {
  if (!description) return "";
  return USE_WHEN_RE.exec(description)?.[0] ?? "";
}

const NOT_FOR_RE = /\bNot for\b[\s\S]*?(?:\.(?=\s|$)|$)/;

/**
 * The sentence of a description that starts with "Not for", cut where
 * useWhenOf cuts. "" when there is none: a description may leave it out.
 */
export function notForOf(description: string | undefined): string {
  if (!description) return "";
  return NOT_FOR_RE.exec(description)?.[0] ?? "";
}

/** The tiers of the must-use set that docs/skill-use-cases.md calls the spine. */
export const SPINE_TIERS: readonly SkillTier[] = ["core", "featured", "1"];

/** The numbers the docs state about the skills and commands, each counted from the files. */
export interface CatalogCounts {
  skills: number;
  commands: number;
  /** Skill names and command names, a name both have counted once. */
  names: number;
  /** Commands with a skill of the same name. */
  shared: number;
  /** Commands with no skill of the same name. */
  commandOnly: number;
  /** Skill files plus command files. */
  files: number;
  /** Skills in a tier of SPINE_TIERS. */
  spine: number;
  /** agents/<name>.md files. The README of that folder is not an agent. */
  agents: number;
  /** Characters of the `name` and `description` values in the frontmatter of the skill and command files. */
  listingChars: number;
}

const AGENTS_DIR = "agents";

/**
 * Count what the docs state. The entries give every number but two: the
 * agents are listed from repoRoot, and the characters are read again from
 * each entry's file, because an entry does not keep the `name` its
 * frontmatter writes. A file that cannot be read counts no character.
 */
export function deriveCatalogCounts(
  skills: readonly SkillEntry[],
  commands: readonly CommandEntry[],
  repoRoot: string,
): CatalogCounts {
  const skillNames = new Set(skills.map((entry) => entry.name));
  const shared = commands.filter((entry) => skillNames.has(entry.name)).length;

  let agents = 0;
  try {
    agents = readdirSync(join(repoRoot, AGENTS_DIR)).filter((file) => file.endsWith(".md") && file !== "README.md").length;
  } catch {
    // No agents folder: no agent.
  }

  let listingChars = 0;
  for (const entry of [...skills, ...commands]) {
    try {
      const fields = parseFrontmatterFields(readFileSync(join(repoRoot, entry.file), "utf8"));
      listingChars += (fields.name ?? "").length + (fields.description ?? "").length;
    } catch {
      // validateSkills and validateCommands report a file that cannot be read.
    }
  }

  return {
    skills: skills.length,
    commands: commands.length,
    names: new Set([...skillNames, ...commands.map((entry) => entry.name)]).size,
    shared,
    commandOnly: commands.length - shared,
    files: skills.length + commands.length,
    spine: skills.filter((entry) => SPINE_TIERS.includes(entry.tier)).length,
    agents,
    listingChars,
  };
}

/** An abbreviation whose full stop never ends a sentence. */
const ENDS_ON_ABBREVIATION = /\b(?:e\.g|i\.e)\.$/i;

function count(text: string, char: string): number {
  return text.split(char).length - 1;
}

/**
 * True when the sentence useWhenOf returns is visibly not the whole sentence:
 * it ends on "e.g." or "i.e.", it leaves a round bracket or a backtick open,
 * or the description goes on in lower case after it. A table would print the
 * cut text, so validateSkills reports it.
 */
function useWhenIsCut(description: string): boolean {
  const match = USE_WHEN_RE.exec(description);
  if (!match) return false;
  const sentence = match[0];
  const rest = description.slice(match.index + sentence.length);
  return (
    ENDS_ON_ABBREVIATION.test(sentence) ||
    count(sentence, "(") !== count(sentence, ")") ||
    count(sentence, "`") % 2 === 1 ||
    /^\s+[a-z]/.test(rest)
  );
}

const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---/;
const TEXT_KEYS = ["summary", "does", "backed-by"] as const;
const SECOND_PERSON = /\byou(?:r|rs|rself)?\b/i;
const RELATIVE_LINK = /\]\((?!https?:\/\/)/;
/**
 * A path under one of the four code folders, with nothing but path characters
 * and the two wildcards of a glob. A word with any other character (a
 * variable, a brace, a colon) is not read as a path.
 */
const CODE_PATH = /^(?:hooks|scripts|bin|lib)\/[A-Za-z0-9._/*?-]*$/;
const GLOB_CHARS = /[*?]/;

/**
 * The paths a backticked text names: each word of it that is a path under a
 * code folder. So `hooks/x.mjs` gives one, and `node bin/x.mjs --write` gives
 * bin/x.mjs. Quotes around a word and a leading ./ are dropped.
 */
function codePathsIn(token: string): string[] {
  return token
    .split(/\s+/)
    .map((word) => word.replace(/^["']|["']$/g, "").replace(/^\.\//, ""))
    .filter((word) => CODE_PATH.test(word));
}

/** One path segment of a glob as a pattern: * is any run of characters, ? is one. */
function segmentPattern(segment: string): RegExp {
  const source = segment.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".");
  return new RegExp(`^${source}$`);
}

function listDir(dir: string): Dirent[] {
  try {
    return readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
}

/**
 * True when at least one file under `dir` matches the glob segments, or one
 * directory when wantsDirectory. A segment of two stars stands for any number
 * of folders, none included.
 */
function globMatches(dir: string, segments: readonly string[], wantsDirectory: boolean): boolean {
  const [segment, ...rest] = segments;
  if (segment === undefined) return false;
  if (segment === "**") {
    // With nothing after it, two stars match everything below: the same as one star at any depth.
    if (globMatches(dir, rest.length > 0 ? rest : ["*"], wantsDirectory)) return true;
    return listDir(dir).some((entry) => entry.isDirectory() && globMatches(join(dir, entry.name), segments, wantsDirectory));
  }
  const pattern = segmentPattern(segment);
  return listDir(dir).some((entry) => {
    if (!pattern.test(entry.name)) return false;
    if (rest.length === 0) return wantsDirectory ? entry.isDirectory() : entry.isFile();
    return entry.isDirectory() && globMatches(join(dir, entry.name), rest, wantsDirectory);
  });
}

function pathProblem(repoRoot: string, token: string): string | null {
  const wantsDirectory = token.endsWith("/");
  const kind = wantsDirectory ? "directory" : "file";
  const path = wantsDirectory ? token.slice(0, -1) : token;
  if (GLOB_CHARS.test(path)) {
    if (globMatches(repoRoot, path.split("/"), wantsDirectory)) return null;
    return `names \`${token}\`, which matches no ${kind} in this repository.`;
  }
  try {
    const stat = statSync(join(repoRoot, path));
    if (wantsDirectory ? stat.isDirectory() : stat.isFile()) return null;
  } catch {
    // Not there: reported below.
  }
  return `names \`${token}\`, which is not a ${kind} in this repository.`;
}

/**
 * The frontmatter keys of a skill file that something reads: this module, the
 * tier and Law lints, or an agent's skill loader. A key outside the list is
 * left alone unless it is a near miss of one in it.
 */
export const SKILL_KEYS: readonly string[] = [
  "name",
  "tier",
  "description",
  "summary",
  "does",
  "backed-by",
  "origin",
  "argument-hint",
  "user-invocable",
  "disable-model-invocation",
];

/** The frontmatter keys of a command file that something reads. See SKILL_KEYS. */
export const COMMAND_KEYS: readonly string[] = ["name", "description", "summary", "group", "needs", "law", "argument-hint"];

const TOP_LEVEL_KEY = /^([A-Za-z][A-Za-z0-9_-]*):/;

/** True when one inserted, dropped or changed character, or two neighbours swapped, turns `a` into `b`. */
function oneSlipApart(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }
  const restA = a.slice(start, endA);
  const restB = b.slice(start, endB);
  if (restA.length + restB.length === 1) return true;
  if (restA.length === 1 && restB.length === 1) return true;
  return restA.length === 2 && restB.length === 2 && restA[0] === restB[1] && restA[1] === restB[0];
}

/**
 * The known key that `key` is a near miss of, or null. A near miss differs
 * from the known key in letter case, in an underscore where the key has a
 * hyphen, or by one slip of the hand: `Needs`, `backed_by`, `sumary`,
 * `backed-bye`, `dose`. A known key is no near miss of another.
 */
export function nearMissOf(key: string, known: readonly string[]): string | null {
  if (known.includes(key)) return null;
  const folded = key.toLowerCase().replace(/_/g, "-");
  return known.find((candidate) => candidate === folded) ?? known.find((candidate) => oneSlipApart(folded, candidate)) ?? null;
}

/** One problem line per top-level key of the frontmatter that is a near miss of a known key. */
function nearMissProblems(file: string, front: string, known: readonly string[]): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const line of front.split(/\r?\n/)) {
    const key = TOP_LEVEL_KEY.exec(line)?.[1];
    if (key === undefined || seen.has(key)) continue;
    seen.add(key);
    const meant = nearMissOf(key, known);
    if (meant === null) continue;
    problems.push(
      `${file}: \`${key}\` is probably a misspelt \`${meant}\`. Nothing reads \`${key}\`, so the docs are written as if the file had no \`${meant}\`. Write \`${meant}\`. If \`${key}\` is a key of its own, add it to the known keys in src/lib/catalog.mts.`,
    );
  }
  return problems;
}

/**
 * One problem line per way the `name` of a skill or command file would stop
 * the installer. `install --target <agent> --hooks` reads every bundled skill
 * and command through parseSkillSource (lib/skill-export.mjs) and refuses the
 * whole package when one name is not the name the bundle ships the file
 * under, or is not lowercase letters, digits and single hyphens. The README's
 * recorded dry run is a run of that installer, so `npm run fix:counts` could
 * not record it for such a file. `expected` is that name: the file name
 * without `.md`, and the package name for the root SKILL.md. The name is read
 * the way the installer reads it.
 */
function nameProblems(file: string, expected: string, text: string): string[] {
  const problems: string[] = [];
  if (!isSkillName(expected)) {
    problems.push(
      `${file}: \`name\` cannot be "${expected}". A skill or command name is lowercase letters, digits and single hyphens, at most ${SKILL_NAME_MAX_CHARS} characters. Rename the file, and write the new name in the key. The installer refuses to copy a file with any other name.`,
    );
    return problems;
  }
  const name = frontmatterNameOf(text);
  if (name === expected) return problems;
  const why = `The bundle ships this file as \`${expected}\`, and the installer refuses to copy a file whose \`name\` says anything else.`;
  problems.push(
    name === null || name === ""
      ? `${file}: \`name\` is missing. Write \`name: ${expected}\` on a line of its own in the frontmatter. ${why}`
      : `${file}: \`name\` is "${name}". Write \`name: ${expected}\`. ${why}`,
  );
  return problems;
}

/**
 * The rules the name, the three table texts and the description must keep,
 * and the near-miss rule for every key of the frontmatter. Returns one line
 * per problem, each starting with the skill file and naming the key in
 * backticks. An empty list means every rule holds.
 *
 * `name` must be the file name without `.md` (`continuous-improvement` for
 * the root SKILL.md), in lowercase letters, digits and single hyphens. See
 * nameProblems. Two files cannot both carry one name, so no skill is listed
 * twice.
 *
 * Every path `backed-by` names in backticks under hooks/, scripts/, bin/ or
 * lib/ must be there, also when it is one word of a command: a file, a
 * directory when it ends in a slash, and at least one match when it holds a
 * wildcard.
 */
export function validateSkills(entries: readonly SkillEntry[], repoRoot: string): string[] {
  const problems: string[] = [];
  for (const entry of entries) {
    const say = (key: string, text: string): void => {
      problems.push(`${entry.file}: \`${key}\` ${text}`);
    };

    let text: string;
    try {
      text = readFileSync(join(repoRoot, entry.file), "utf8");
    } catch {
      problems.push(`${entry.file}: the file cannot be read.`);
      continue;
    }
    const front = FRONTMATTER_RE.exec(text)?.[1] ?? "";
    problems.push(...nameProblems(entry.file, entry.name, text));
    problems.push(...nearMissProblems(entry.file, front, SKILL_KEYS));

    const values: Record<(typeof TEXT_KEYS)[number], string> = {
      summary: entry.summary,
      does: entry.does,
      "backed-by": entry.backedBy ?? "",
    };

    for (const key of TEXT_KEYS) {
      const value = values[key];
      if (value === "") {
        if (key !== "backed-by") {
          say(key, "is missing or empty. Add it to the frontmatter as a `>-` block.");
        } else if (new RegExp(`^${key}:`, "m").test(front)) {
          say(key, "is empty. Leave the key out when no code backs the skill.");
        }
        continue;
      }
      if (!new RegExp(`^${key}:[ \\t]*>-[ \\t]*$`, "m").test(front)) {
        say(key, `is not written as a \`>-\` block. Write \`${key}: >-\` and put the text on the next line, indented two spaces.`);
      }
      if (key === "summary" && value.length > SUMMARY_MAX_CHARS) {
        say(key, `is ${value.length} characters. The limit is ${SUMMARY_MAX_CHARS}.`);
      }
      if (value.includes("|")) {
        say(key, "contains `|`, which ends a table cell. Reword it.");
      }
      if (SECOND_PERSON.test(value)) {
        say(key, 'speaks to the reader in the second person. The agent reads this file, so write "the user".');
      }
      if (RELATIVE_LINK.test(value)) {
        say(key, "contains a relative Markdown link. The text is printed in files in different folders. Name the path in backticks, or link to an https address.");
      }
      if (key === "does" && value.includes("scripts/")) {
        say(key, "names a path under `scripts/`. Name the script in `backed-by`, because `does` is printed in skills/README.md and verify:scripts-citation-drift reads that file as a skill.");
      }
      if (key === "backed-by") {
        const seen = new Set<string>();
        for (const match of value.matchAll(/`([^`]+)`/g)) {
          for (const path of codePathsIn(match[1]!)) {
            if (seen.has(path)) continue;
            seen.add(path);
            const problem = pathProblem(repoRoot, path);
            if (problem) say(key, problem);
          }
        }
      }
    }

    const useWhen = useWhenOf(entry.description);
    if (useWhen === "") {
      say("description", 'has no sentence that starts with "Use when".');
    } else if (useWhenIsCut(entry.description)) {
      say(
        "description",
        `has a "Use when" sentence that is cut short: "${useWhen}" skills/README.md prints that sentence up to its first full stop that a space follows. Write an abbreviation out ("for example") or reword, so that full stop ends the sentence.`,
      );
    }
  }
  return problems;
}

const COMMAND_NEEDS: readonly string[] = ["mcp", "clone"];
const LAW_KEY = /^[1-7](?: \+ [1-7])*$/;
/**
 * `node bin/<script>.mjs`, or node with a path that ends in bin/<script>.mjs,
 * as a command body runs it. Flags may stand between node and the path:
 * `node --no-warnings bin/<script>.mjs`.
 */
const RUNS_BIN_SCRIPT = /\bnode\s+(?:-[^\s"'`]+\s+)*["']?(?:[^\s"'`]*\/)?bin\/([A-Za-z0-9._-]+\.mjs)/g;
/** The name of a tool of the MCP server, as a command body writes it: `ci_recall`. */
const MCP_TOOL = /(?<![A-Za-z0-9])ci_[a-z]/;
/** Where the plugin bundle keeps the bin scripts it ships. */
const BUNDLE_BIN = ["plugins", "continuous-improvement", "bin"] as const;

/**
 * The rules the keys of a command file must keep so the command list of
 * docs/commands.md and the Law Coverage Matrix can be written from them.
 * Returns one line per problem, each starting with the command file and
 * naming the key in backticks. An empty list means every rule holds.
 *
 *   name     the file name without `.md`, in lowercase letters, digits and
 *            single hyphens. See nameProblems
 *   description  present, with text on the key's own line. The installer
 *            refuses the whole package for a command without one, and the
 *            line is read the way the installer reads it
 *   summary  present, a `>-` block, at most COMMAND_SUMMARY_MAX_CHARS
 *            characters, no `|`, no second person
 *   group    one of COMMAND_GROUP_IDS
 *   needs    optional: `mcp` or `clone`. `clone` exactly when the body runs a
 *            bin script that the plugin bundle does not ship. `mcp` only when
 *            the body names a `ci_` tool
 *   law      optional: one digit from 1 to 7, or several joined by " + ",
 *            each Law once
 *
 * A key that is a near miss of one in COMMAND_KEYS is reported too.
 */
export function validateCommands(entries: readonly CommandEntry[], repoRoot: string): string[] {
  const problems: string[] = [];
  for (const entry of entries) {
    const say = (key: string, text: string): void => {
      problems.push(`${entry.file}: \`${key}\` ${text}`);
    };

    let text: string;
    try {
      text = readFileSync(join(repoRoot, entry.file), "utf8");
    } catch {
      problems.push(`${entry.file}: the file cannot be read.`);
      continue;
    }
    const front = FRONTMATTER_RE.exec(text)?.[1] ?? "";
    problems.push(...nameProblems(entry.file, entry.name, text));
    problems.push(...nearMissProblems(entry.file, front, COMMAND_KEYS));

    if (!frontmatterDescriptionOf(text)) {
      say(
        "description",
        'is missing or empty. Write it on the key\'s own line: `description: "<what the command does>"`. The installer reads that line, and refuses to copy any skill or command when one file has no description there.',
      );
    }

    if (entry.summary === "") {
      say("summary", "is missing or empty. Add it to the frontmatter as a `>-` block.");
    } else {
      if (!/^summary:[ \t]*>-[ \t]*$/m.test(front)) {
        say("summary", "is not written as a `>-` block. Write `summary: >-` and put the text on the next line, indented two spaces.");
      }
      if (entry.summary.length > COMMAND_SUMMARY_MAX_CHARS) {
        say("summary", `is ${entry.summary.length} characters. The limit is ${COMMAND_SUMMARY_MAX_CHARS}, the width of the command list in docs/commands.md.`);
      }
      if (entry.summary.includes("|")) {
        say("summary", "contains `|`. Reword it.");
      }
      if (SECOND_PERSON.test(entry.summary)) {
        say("summary", 'speaks to the reader in the second person. The agent reads this file, so write "the user".');
      }
    }

    const groups = COMMAND_GROUP_IDS.join(", ");
    if (entry.group === "") {
      say("group", `is missing or empty. Write one of: ${groups}.`);
    } else if (!(COMMAND_GROUP_IDS as readonly string[]).includes(entry.group)) {
      say("group", `is "${entry.group}". Write one of: ${groups}.`);
    }

    if (entry.needs !== undefined && !COMMAND_NEEDS.includes(entry.needs)) {
      say("needs", `is "${entry.needs}". Write mcp or clone, or leave the key out.`);
    }
    const unbundled = [...new Set([...entry.body.matchAll(RUNS_BIN_SCRIPT)].map((match) => match[1]!))].filter(
      (script) => !existsSync(join(repoRoot, ...BUNDLE_BIN, script)),
    );
    if (unbundled.length > 0 && entry.needs !== "clone") {
      say(
        "needs",
        `must be clone: the body runs ${unbundled.map((script) => `\`node bin/${script}\``).join(" and ")}, which the plugin bundle does not ship.`,
      );
    }
    if (unbundled.length === 0 && entry.needs === "clone") {
      say("needs", "is clone, and the body runs no `node bin/<script>.mjs` that the plugin bundle lacks. Leave the key out.");
    }
    if (entry.needs === "mcp" && !MCP_TOOL.test(entry.body)) {
      say("needs", "is mcp, and the body names no `ci_` tool of the MCP server. Leave the key out.");
    }

    // entry.laws holds the Laws of the description when there is no key, so the key is read again here.
    const law = parseFrontmatterFields(text).law;
    if (law !== undefined && !LAW_KEY.test(law)) {
      say("law", `is "${law}". Write one digit from 1 to 7, or several joined by " + ", in quotes: \`law: "5 + 7"\`.`);
    } else if (law !== undefined) {
      const digits = law.split(" + ");
      const twice = digits.find((digit, index) => digits.indexOf(digit) !== index);
      if (twice !== undefined) {
        say("law", `is "${law}", which names Law ${twice} twice. Write each Law once.`);
      }
    }
  }
  return problems;
}
