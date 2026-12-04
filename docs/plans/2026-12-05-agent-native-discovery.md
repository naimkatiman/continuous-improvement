# Agent-native discovery

An agent starting with this repository or npm package should be able to find its capabilities, open a skill and use a tool without scraping terminal output or configuring a global installer.

1. Expose the existing stdio MCP server from the primary package CLI. Add a read-only JSON description based on the existing mode and tool definitions.
2. List bundled skills as MCP resources and serve the exact shipped instructions. Preserve project and global instinct resources. Reject unknown URIs. Verify repository, npm, marketplace and installed runtime layouts.
3. Point repository contributors to the existing verification resolver and track its project-specific manifest. Keep the repository guides in sync.

Test discovery in both modes, read a listed skill, call a listed read-only tool, and verify that discovery creates no project or user files. Run the full suite and repository invariants, then repeat the workflow using a fresh packed npm installation.
