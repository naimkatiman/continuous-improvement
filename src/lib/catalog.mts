/**
 * Skill catalog entries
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
 * validateSkills checks the rules those texts must keep so a table can print
 * them as they are. bin/check-generated-docs.mjs runs it inside
 * `npm run verify:skill-count-prose`.
 *
 * This module imports lawsOf from skill-catalog.mjs. skill-catalog.mjs must
 * not import this module.
 */

import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { discoverSkillSources } from "../bin/check-skill-tiers.mjs";
import { lawsOf } from "./skill-catalog.mjs";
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

/** What the generated doc blocks are rendered from. */
export interface Catalog {
  skills: readonly SkillEntry[];
}

export function loadCatalog(repoRoot: string): Catalog {
  return { skills: loadSkills(repoRoot) };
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
/** A backticked path under one of the four code folders, with nothing but path characters. */
const CODE_PATH = /^(?:hooks|scripts|bin|lib)\/[A-Za-z0-9._/-]*$/;

function pathProblem(repoRoot: string, token: string): string | null {
  const wantsDirectory = token.endsWith("/");
  const kind = wantsDirectory ? "directory" : "file";
  try {
    const stat = statSync(join(repoRoot, wantsDirectory ? token.slice(0, -1) : token));
    if (wantsDirectory ? stat.isDirectory() : stat.isFile()) return null;
  } catch {
    // Not there: reported below.
  }
  return `names \`${token}\`, which is not a ${kind} in this repository.`;
}

/**
 * The rules the three table texts and the description must keep. Returns one
 * line per problem, each starting with the skill file and naming the key in
 * backticks. An empty list means every rule holds.
 */
export function validateSkills(entries: readonly SkillEntry[], repoRoot: string): string[] {
  const problems: string[] = [];
  for (const entry of entries) {
    const say = (key: string, text: string): void => {
      problems.push(`${entry.file}: \`${key}\` ${text}`);
    };

    let front: string;
    try {
      front = FRONTMATTER_RE.exec(readFileSync(join(repoRoot, entry.file), "utf8"))?.[1] ?? "";
    } catch {
      problems.push(`${entry.file}: the file cannot be read.`);
      continue;
    }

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
          const token = match[1]!;
          if (!CODE_PATH.test(token) || seen.has(token)) continue;
          seen.add(token);
          const problem = pathProblem(repoRoot, token);
          if (problem) say(key, problem);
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
