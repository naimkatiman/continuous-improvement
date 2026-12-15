"""Review-only SkillClaw adapter. No daemon, storage, sync or publication."""
import argparse
import asyncio
import difflib
import json
import re
import subprocess
import sys
from pathlib import Path

from evolve_server.pipeline.execution import evolve_skill_from_sessions

ROOT = Path(__file__).resolve().parents[2]
SKILL = "skills/reconcile.md"


class ReviewClient:
    """Use the operator's coding agent for the model turn, offline by default."""

    def __init__(self, response):
        self.response = response

    async def chat(self, messages, **kwargs):
        if self.response is None:
            print(json.dumps(messages, indent=2))
            return '{"action":"skip"}'
        reply = json.loads(self.response.read_text(encoding="utf-8"))
        if not isinstance(reply, dict) or reply.get("action") not in ("skip", "improve_skill"):
            raise ValueError("Expected skip or improve_skill")
        if reply["action"] == "improve_skill":
            skill = reply.get("skill")
            if not isinstance(skill, dict) or skill.get("name") != "reconcile":
                raise ValueError("Only reconcile can be proposed")
        # Upstream removes Markdown fences before parsing the outer JSON.
        return json.dumps(reply).replace(chr(96), r"\u0060")


async def propose(observations, response):
    with observations.open("rb") as source:
        evidence = subprocess.check_output(
            ["node", Path(__file__).with_name("reconcile-evidence.mjs")], stdin=source
        )
    sessions = [
        {"session_id": str(i), "_trajectory": " -> ".join(steps),
         "_summary": "Final verification passed. Git outcomes marked unknown lack exit data."}
        for i, steps in enumerate(json.loads(evidence), 1)
    ]
    if len(sessions) < 2:
        raise ValueError("Need at least two distinct verified reconcile sessions")
    original = (ROOT / SKILL).read_text(encoding="utf-8")
    header, body = original.split("\n---\n", 1)
    description = next(line for line in header.splitlines() if line.startswith("description:"))
    current = {"name": "reconcile", "description": description.split(":", 1)[1].strip(),
               "content": body}
    names = sorted(path.stem for path in (ROOT / "skills").glob("*.md"))
    result = await evolve_skill_from_sessions(ReviewClient(response), "reconcile", sessions, current, names)
    if not result:
        raise ValueError("SkillClaw could not parse the proposal")
    if result["action"] == "skip":
        return
    content = result["skill"].get("content")
    if not isinstance(content, str) or not content.strip().startswith("# Reconcile"):
        raise ValueError("Expected the complete reconcile body without frontmatter")
    if re.search(r"[\x00-\x08\x0b-\x1f\x7f]", content):
        raise ValueError("Unexpected control characters")
    candidate = header + "\n---\n\n" + content.strip() + "\n"
    sys.stdout.writelines(difflib.unified_diff(
        original.splitlines(True), candidate.splitlines(True), "a/" + SKILL, "b/" + SKILL
    ))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("observations", type=Path)
    parser.add_argument("--response", type=Path, help="Reviewed agent JSON reply")
    args = parser.parse_args()
    try:
        asyncio.run(propose(args.observations, args.response))
    except (ValueError, OSError, subprocess.CalledProcessError) as error:
        parser.error(str(error))
