import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
const locks = {
    npm: ["package-lock.json", "npm-shrinkwrap.json"],
    pnpm: ["pnpm-lock.yaml"],
    yarn: ["yarn.lock"],
    bun: ["bun.lock", "bun.lockb"],
};
/** Suggest an existing local check. Setup never executes a project's scripts. */
export function starterCheck(root) {
    const has = (name) => existsSync(join(root, name));
    const manifests = ["package.json", "go.mod", "Cargo.toml"].filter(has);
    if (manifests.length !== 1)
        return undefined;
    try {
        const manifest = manifests[0];
        const file = join(root, manifest);
        if (!statSync(file).isFile())
            return undefined;
        const text = readFileSync(file, "utf8");
        const managers = Object.entries(locks).filter(([, names]) => names.some(has)).map(([name]) => name);
        if (managers.length > 1 || (manifest !== "package.json" && managers.length > 0))
            return undefined;
        if (manifest === "go.mod")
            return /^\s*module\s+\S+/m.test(text) ? "go test ./..." : undefined;
        if (manifest === "Cargo.toml")
            return /^\s*\[(?:package|workspace)\]\s*(?:#.*)?$/m.test(text) ? "cargo test" : undefined;
        const pkg = JSON.parse(text);
        if (!pkg || typeof pkg.scripts !== "object" || !pkg.scripts || Array.isArray(pkg.scripts))
            return undefined;
        let manager = managers[0] ?? "npm";
        if (pkg.packageManager !== undefined) {
            const declared = typeof pkg.packageManager === "string" &&
                /^(npm|pnpm|yarn|bun)@\d+\.\d+\.\d+(?:[-+][\w.+-]+)?$/.exec(pkg.packageManager);
            if (!declared || (managers.length && managers[0] !== declared[1]))
                return undefined;
            manager = declared[1];
        }
        for (const name of ["test", "check", "typecheck", "lint"]) {
            const script = pkg.scripts[name];
            if (typeof script !== "string" || !script.trim())
                continue;
            if (/^echo\s+["']?Error: no test specified["']?\s*&&\s*exit\s+1\s*;?$/i.test(script.trim()))
                continue;
            return manager === "npm" && name === "test" ? "npm test" : `${manager} run ${name}`;
        }
    }
    catch {
        // Missing or invalid metadata leaves the agent free to use a local example.
    }
    return undefined;
}
