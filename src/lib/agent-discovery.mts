import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { getToolDefinitions, PACKAGE_NAME, VERSION, type PluginMode } from "./plugin-metadata.mjs";

// npm and native runtime copies contain package.json. Standalone marketplace
// bundles put their skills beside bin/ and lib/.
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const skillsDir = existsSync(join(root, "package.json"))
  ? join(root, "plugins", PACKAGE_NAME, "skills")
  : join(root, "skills");

interface SkillDescriptor {
  name: string;
  description: string;
  uri: string;
}

let cachedSkills: readonly SkillDescriptor[] | undefined;

export function getBundledSkills(): readonly SkillDescriptor[] {
  if (!cachedSkills) {
    const index = JSON.parse(readFileSync(join(skillsDir, "catalog.json"), "utf8")) as Array<{ name: string; description: string }>;
    cachedSkills = index.map(({ name, description }) => ({ name, description, uri: `skill://${PACKAGE_NAME}/${name}` }));
  }
  return cachedSkills;
}

export function readBundledSkill(uri: string): string | undefined {
  const skill = getBundledSkills().find((entry) => entry.uri === uri);
  return skill ? readFileSync(join(skillsDir, skill.name, "SKILL.md"), "utf8") : undefined;
}

export function describeCapabilities(mode: PluginMode) {
  return { schemaVersion: 1, name: PACKAGE_NAME, version: VERSION, mode, transport: "stdio", tools: getToolDefinitions(mode), skills: getBundledSkills() };
}
