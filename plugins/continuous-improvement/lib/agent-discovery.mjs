import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getToolDefinitions, PACKAGE_NAME, VERSION } from "./plugin-metadata.mjs";
// npm and native runtime copies contain package.json. Standalone marketplace
// bundles put their skills beside bin/ and lib/.
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const skillsDir = existsSync(join(root, "package.json"))
    ? join(root, "plugins", PACKAGE_NAME, "skills")
    : join(root, "skills");
let cachedSkills;
export function getBundledSkills() {
    if (!cachedSkills) {
        const index = JSON.parse(readFileSync(join(skillsDir, "catalog.json"), "utf8"));
        cachedSkills = index.map(({ name, description }) => ({ name, description, uri: `skill://${PACKAGE_NAME}/${name}` }));
    }
    return cachedSkills;
}
export function readBundledSkill(uri) {
    const skill = getBundledSkills().find((entry) => entry.uri === uri);
    return skill ? readFileSync(join(skillsDir, skill.name, "SKILL.md"), "utf8") : undefined;
}
export function describeCapabilities(mode) {
    return { schemaVersion: 1, name: PACKAGE_NAME, version: VERSION, mode, transport: "stdio", tools: getToolDefinitions(mode), skills: getBundledSkills() };
}
