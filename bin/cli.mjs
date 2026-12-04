#!/usr/bin/env node
import { isPluginMode } from "../lib/plugin-metadata.mjs";
function agentMode(command, args) {
    let mode;
    let json = false;
    for (let index = 0; index < args.length; index++) {
        const arg = args[index];
        if (command === "describe" && arg === "--json" && !json) {
            json = true;
        }
        else if (arg === "--mode" && mode === undefined) {
            const value = args[++index];
            if (!isPluginMode(value))
                throw new Error("--mode requires beginner or expert.");
            mode = value;
        }
        else {
            throw new Error(`Unsupported or repeated argument: ${arg}`);
        }
    }
    return mode ?? "beginner";
}
const [command, ...args] = process.argv.slice(2);
if (command === "describe" || command === "mcp") {
    const usage = `Usage: continuous-improvement ${command}${command === "describe" ? " [--json]" : ""} [--mode beginner|expert]`;
    if (args.length === 1 && (args[0] === "--help" || args[0] === "-h")) {
        console.log(usage);
    }
    else {
        try {
            const mode = agentMode(command, args);
            if (command === "describe") {
                const { describeCapabilities } = await import("../lib/agent-discovery.mjs");
                console.log(JSON.stringify(describeCapabilities(mode)));
            }
            else {
                // The stdio server reads the validated --mode directly from argv. Stay
                // in this process so client disconnects, signals and stdout framing
                // behave exactly as they do when the server is launched by its path.
                await import("./mcp-server.mjs");
            }
        }
        catch (error) {
            console.error(error instanceof Error ? error.message : String(error));
            console.error(usage);
            process.exitCode = 1;
        }
    }
}
else {
    await import("./install.mjs");
}
