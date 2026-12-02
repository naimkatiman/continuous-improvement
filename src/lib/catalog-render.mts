/**
 * Skill table renderers
 *
 * The three skill tables the docs print, as Markdown, from the skill entries
 * of lib/catalog.mjs. bin/check-generated-docs.mjs splices each between a
 * marker pair and fails when a doc differs from what these functions return.
 *
 *   renderSkillsByTier  the short table of docs/skills.md
 *   renderSkillsFull    the full table of docs/skills.md
 *   renderTierTable     one table per tier in skills/README.md
 *
 * Pure: the functions read no file and change no list they are given. Every
 * table lists the tiers in TIER_ORDER and the skills of a tier by name.
 */

import { useWhenOf, type SkillEntry } from "./catalog.mjs";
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
