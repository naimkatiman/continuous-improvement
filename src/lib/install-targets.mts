/**
 * Multi-platform install targets for the 7-Laws skill.
 *
 * Pure planning layer — no filesystem access. The installer
 * (src/bin/install.mts) feeds in the SKILL.md text plus a reader callback and
 * executes the returned write plan against the project root. Keeping this
 * pure lets the per-target contracts be unit-tested without temp dirs.
 *
 * v1 contract (docs/plans/2026-06-11-multi-platform-installer.md):
 * - Without --hooks, a target receives the skill text only, and every plan
 *   says so: for an agent with a hook this package can use, the note names
 *   `--target <id> --hooks`, which installs the guard; for Zed and Aider it
 *   says they run no such hook (docs/AGENT-SUPPORT.md).
 * - Shared files (GEMINI.md, AGENTS.md, .rules, CONVENTIONS.md,
 *   copilot-instructions.md) are merged through a managed block so existing
 *   user content is never clobbered and reinstalls are idempotent.
 * - Own-file targets (cursor, windsurf) are written whole.
 */

export const MANAGED_BEGIN = "<!-- continuous-improvement:begin (managed block — reinstall via `npx continuous-improvement install --target <name>`; edits inside are overwritten) -->";
export const MANAGED_END = "<!-- continuous-improvement:end -->";

export interface TargetWrite {
  content: string;
  relPath: string;
  /** Whole rules only: contents observed before any target was installed. */
  previousRule?: string | null;
}

export interface TargetPlan {
  notes: string[];
  writes: TargetWrite[];
}

interface TargetSpec {
  label: string;
  /** "managed" merges into a shared file; "whole" owns its file outright. */
  mode: "managed" | "whole";
  relPath: string;
  /** `--target <id> --hooks` installs the guard for this agent. */
  hooks: boolean;
}

const TARGET_SPECS: Record<string, TargetSpec> = {
  gemini: { label: "Gemini CLI", mode: "managed", relPath: "GEMINI.md", hooks: true },
  codex: { label: "Codex CLI (agents.md standard)", mode: "managed", relPath: "AGENTS.md", hooks: true },
  cursor: { label: "Cursor", mode: "whole", relPath: ".cursor/rules/continuous-improvement.mdc", hooks: true },
  windsurf: { label: "Windsurf", mode: "whole", relPath: ".windsurf/rules/continuous-improvement.md", hooks: true },
  zed: { label: "Zed", mode: "managed", relPath: ".rules", hooks: false },
  aider: { label: "Aider", mode: "managed", relPath: "CONVENTIONS.md", hooks: false },
  copilot: { label: "GitHub Copilot", mode: "managed", relPath: ".github/copilot-instructions.md", hooks: true },
};

export const TARGET_IDS: readonly string[] = ["claude", ...Object.keys(TARGET_SPECS)];

/** The project file `--target <id>` writes its rules to, or null for claude and unknown names. */
export function targetRulesPath(id: string): string | null {
  return Object.hasOwn(TARGET_SPECS, id) ? TARGET_SPECS[id]!.relPath : null;
}

export function resolveTargets(csv: string): { targets: string[]; unknown: string[] } {
  const targets: string[] = [];
  const unknown: string[] = [];
  for (const raw of csv.split(",")) {
    const name = raw.trim().toLowerCase();
    if (name === "") continue;
    if (!TARGET_IDS.includes(name)) {
      if (!unknown.includes(name)) unknown.push(name);
      continue;
    }
    if (!targets.includes(name)) targets.push(name);
  }
  return { targets, unknown };
}

export function stripFrontmatter(skillMd: string): string {
  if (!skillMd.startsWith("---\n") && !skillMd.startsWith("---\r\n")) return skillMd;
  const close = skillMd.indexOf("\n---", 3);
  if (close === -1) return skillMd;
  const afterClose = skillMd.indexOf("\n", close + 1);
  if (afterClose === -1) return "";
  return skillMd.slice(afterClose + 1).replace(/^\s*\n/, "");
}

const count = (text: string, part: string): number => text.split(part).length - 1;

// A file with neither marker gets the block appended; one ordered pair is replaced
// in place. Anything else throws: with one marker gone, the old fallback appended a
// second block, and the next run cut the user's text between the two (audit CLI-02).
export function mergeManagedBlock(existing: string | null, block: string): string {
  if (existing === null || existing.trim() === "") {
    return `${block}\n`;
  }
  const begins = count(existing, MANAGED_BEGIN);
  const ends = count(existing, MANAGED_END);
  if (begins === 0 && ends === 0) return `${existing.trimEnd()}\n\n${block}\n`;
  const beginAt = existing.indexOf(MANAGED_BEGIN);
  const endAt = existing.indexOf(MANAGED_END);
  if (begins !== 1 || ends !== 1 || endAt < beginAt) {
    throw new Error("the continuous-improvement block markers are unpaired or repeated");
  }
  return `${existing.slice(0, beginAt)}${block}${existing.slice(endAt + MANAGED_END.length)}`;
}

function renderManagedBlock(skillMd: string): string {
  return `${MANAGED_BEGIN}\n${stripFrontmatter(skillMd).trim()}\n${MANAGED_END}`;
}

function renderCursorRule(skillMd: string): string {
  return [
    "---",
    "description: 7 Laws of AI Agent Discipline — continuous-improvement framework",
    "alwaysApply: true",
    "---",
    "",
    stripFrontmatter(skillMd).trim(),
    "",
  ].join("\n");
}

const AIDER_CONF_PATH = ".aider.conf.yml";
const AIDER_MINIMAL_CONF = [
  "# Written by `npx continuous-improvement install --target aider`.",
  "# Loads the 7 Laws conventions into every Aider session.",
  "read: [CONVENTIONS.md]",
  "",
].join("\n");

export function planTargetWrites(
  targetId: string,
  skillMd: string,
  readExisting: (relPath: string) => string | null,
  recordedRuleMatches?: (relPath: string, existing: string) => boolean | undefined,
): TargetPlan {
  if (targetId === "claude") {
    throw new Error("claude is handled by the standard installer flow, not planTargetWrites");
  }
  const spec = TARGET_SPECS[targetId];
  if (!spec) {
    throw new Error(`Unknown install target: ${targetId}. Valid: ${TARGET_IDS.join(", ")}`);
  }

  const writes: TargetWrite[] = [];
  const notes: string[] = [
    spec.hooks
      ? `${spec.label} gets the 7-Laws rules file only. --target ${targetId} --hooks also installs the guard hooks, the tool-call log and the MCP server step (docs/AGENT-SUPPORT.md).`
      : `${spec.label} gets the 7-Laws rules file only: it runs no hook this package can use, so nothing is blocked (docs/AGENT-SUPPORT.md).`,
  ];

  if (spec.mode === "whole") {
    const content = targetId === "cursor" ? renderCursorRule(skillMd) : `${stripFrontmatter(skillMd).trim()}\n`;
    const previousRule = readExisting(spec.relPath);
    if (previousRule !== null) {
      const recordedMatch = recordedRuleMatches?.(spec.relPath, previousRule);
      if (recordedMatch === false || (recordedMatch === undefined && previousRule !== content)) {
        throw new Error(`${spec.relPath} contains an existing rule this installer cannot replace. Move your rule to another filename before installing. Nothing was written.`);
      }
    }
    writes.push({ relPath: spec.relPath, content, previousRule });
  } else {
    const block = renderManagedBlock(skillMd);
    let content: string;
    try {
      content = mergeManagedBlock(readExisting(spec.relPath), block);
    } catch (error) {
      throw new Error(`${spec.relPath}: ${error instanceof Error ? error.message : String(error)}. Fix or remove them by hand, then rerun. Nothing was written.`);
    }
    writes.push({ relPath: spec.relPath, content });
  }

  if (targetId === "aider") {
    const existingConf = readExisting(AIDER_CONF_PATH);
    if (existingConf === null) {
      writes.push({ relPath: AIDER_CONF_PATH, content: AIDER_MINIMAL_CONF });
    } else {
      notes.push(
        `${AIDER_CONF_PATH} already exists — add CONVENTIONS.md to its \`read:\` list yourself (e.g. \`read: [CONVENTIONS.md]\`); the installer never rewrites an existing conf.`,
      );
    }
  }

  return { notes, writes };
}
