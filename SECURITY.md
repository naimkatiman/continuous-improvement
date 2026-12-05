# Security Policy

## Supported Versions

| Version | Supported |
|---------|-----------|
| 3.x     | Yes       |
| 2.x     | Security fixes only |
| 1.x     | No        |

## Security Model

The observer records tool activity on your machine. By default it saves up to 500 characters of input and 200 characters of output per observed call in `~/.claude/instincts/<project-hash>/observations.jsonl`. It redacts recognized secret formats before writing. Custom formats and older records can still contain credentials. Set `CI_OBSERVATION_DETAIL=paths` before launching the agent to keep command bodies and output out of future rows. Review existing logs and their rotated archives before sharing them. Rotate any exposed credential.

The built-in checks run locally. If you set `CI_PROJECT_CHECK`, the turn-end hook launches your command in the project directory. If you enable `CI_TYPECHECK_GATE=block` without a project check, the hook can run the project's npm `typecheck` script or its local TypeScript compiler. These programs inherit the agent process's permissions and can read or change files and use the network. Review the project scripts and their dependencies before enabling either option.

Saved lessons are text suggestions. The project hash identifies the project's local records. Lessons explicitly marked global can appear in other projects.

## What We Consider Vulnerabilities

- Hook injection (malicious tool_input causing shell execution)
- Path traversal in observation writing
- MCP server accepting malicious JSON-RPC payloads
- Instinct import leading to file writes outside `~/.claude/instincts/`

## Reporting a Vulnerability

Send the affected version, impact and steps to reproduce through GitHub's private reporting form. Sign in with a GitHub account to submit the report. Keep vulnerability details and credentials out of public issues. [Report a vulnerability privately](https://github.com/naimkatiman/continuous-improvement/security/advisories/new)

We will respond within 72 hours and aim to release a fix within 7 days for critical issues.

## Best Practices for Users

- Review imported instinct packs before loading (`ci_import`)
- Don't share `observations.jsonl` files — they may contain file paths and project structure
- Keep your `~/.claude/instincts/` directory permissions restricted (`chmod 700`)
