"""Offline integration checks against a real SkillClaw checkout on PYTHONPATH."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[2]


class ReconcilePilot(unittest.TestCase):
    def test_review_only(self):
        with tempfile.TemporaryDirectory() as tmp:
            observations = Path(tmp) / "observations.jsonl"
            response = Path(tmp) / "response.json"
            command = [sys.executable, "evals/skillclaw/reconcile.py", observations]

            def run(*args):
                return subprocess.run(command + list(args), cwd=ROOT, capture_output=True, text=True)

            rows = []
            for index, tool in enumerate(["Bash", "Bash", "exec_command"]):
                for step in ["git status", "git diff private-marker", "git fetch", "npm test"]:
                    code = 1 if index == 1 and step == "npm test" else 0
                    rows.append(json.dumps(dict(project_id="private-marker-project",
                                                session=f"private-marker-{index}", tool=tool,
                                                input_summary=step, output_summary="private-marker",
                                                exit_code=code, event="tool_complete")))
                observations.write_text("\n".join(rows), encoding="utf-8")
                if index == 1:
                    self.assertNotEqual(run().returncode, 0)
            prompt = run()
            self.assertEqual(prompt.returncode, 0, prompt.stderr)
            self.assertNotIn("private-marker", prompt.stdout)
            self.assertIn("Session evidence (2 sessions)", prompt.stdout)
            self.assertIn("git diff (ok)", prompt.stdout)

            source = ROOT / "skills/reconcile.md"
            original = source.read_bytes()
            body = original.decode().split("\n---\n", 1)[1]
            skill = {"name": "reconcile", "content": body + "\nReview the current branch again.\n"}
            for action in ["create_skill", "skip", "improve_skill"]:
                response.write_text(json.dumps(dict(action=action, skill=skill)), encoding="utf-8")
                result = run("--response", response)
                if action == "create_skill":
                    self.assertNotEqual(result.returncode, 0)
                elif action == "skip":
                    self.assertEqual(result.returncode, 0)
                    self.assertEqual(result.stdout, "")
                else:
                    self.assertEqual(result.returncode, 0, result.stderr)
                    self.assertIn("+Review the current branch again.", result.stdout)
                    self.assertEqual(result.stdout.count("\n+"), 3)
                    subprocess.run(["git", "apply", "--check", "-"], input=result.stdout,
                                   cwd=ROOT, text=True, check=True)
            self.assertEqual(source.read_bytes(), original)

            for project in ["goldtradersapp", "Roboforex", "goldtraders-world"]:
                selection = "\n".join(rows).replace("private-marker-project", project)
                observations.write_text(selection, encoding="utf-8")
                self.assertEqual(run().stdout, prompt.stdout)
            for extra in [dict(project_id="another-project"), {}]:
                extra["session"] = "outside"
                observations.write_text(selection + "\n" + json.dumps(extra), encoding="utf-8")
                rejected = run()
                self.assertNotEqual(rejected.returncode, 0)
                self.assertEqual(rejected.stdout, "")

    def test_powershell_and_chained_git_evidence(self):
        with tempfile.TemporaryDirectory() as tmp:
            observations = Path(tmp) / "observations.jsonl"
            rows = [
                json.dumps(dict(project_id="p1", session="s1", tool="PowerShell",
                                input_summary=json.dumps({"command": "cd D:/private-marker; git status"}),
                                output_summary="private-marker", event="tool_complete")),
                json.dumps(dict(project_id="p1", session="s1", tool="PowerShell",
                                input_summary=json.dumps({"command": "git -C D:/private-marker diff && git fetch"}),
                                output_summary="private-marker", event="tool_complete")),
                json.dumps(dict(project_id="p1", session="s1", tool="PowerShell",
                                input_summary=json.dumps({"command": "node --test test/a.test.mjs"}),
                                output_summary=json.dumps({"stdout": "ℹ tests 5\nℹ pass 5\nℹ fail 0\n", "stderr": "", "interrupted": False}),
                                event="tool_complete")),
                json.dumps(dict(project_id="p1", session="s1", tool="PowerShell",
                                input_summary=json.dumps({"command": "git branch -v"}),
                                output_summary="private-marker", event="tool_complete")),
                json.dumps(dict(project_id="p1", session="s2", tool="Bash",
                                input_summary="cd /d/private-marker && git status && git diff",
                                output_summary="private-marker", event="tool_complete")),
                json.dumps(dict(project_id="p1", session="s2", tool="Bash",
                                input_summary="cd /d/private-marker && npm run typecheck",
                                output_summary=json.dumps({"stdout": "0 errors, ok", "stderr": "", "interrupted": False}),
                                event="tool_complete")),
                json.dumps(dict(project_id="p1", session="s2", tool="Bash",
                                input_summary="git rev-parse HEAD",
                                output_summary="private-marker", event="tool_complete")),
                json.dumps(dict(project_id="p1", session="s2", tool="Bash",
                                input_summary="git ls-remote origin",
                                output_summary="private-marker", event="tool_complete")),
            ]
            observations.write_text("\n".join(rows), encoding="utf-8")
            result = subprocess.run(
                ["node", "evals/skillclaw/reconcile-evidence.mjs"],
                input="\n".join(rows),
                cwd=ROOT,
                capture_output=True,
                text=True,
                check=True,
            )
            self.assertNotIn("private-marker", result.stdout)
            evidence = json.loads(result.stdout)
            self.assertEqual(len(evidence), 2)
            self.assertEqual(evidence[0], ["git status (unknown)", "git diff (unknown)", "git fetch (unknown)", "git branch (unknown)"])
            self.assertEqual(evidence[1], ["git status (unknown)", "git diff (unknown)", "git rev-parse (unknown)", "git ls-remote (unknown)"])


if __name__ == "__main__":
    unittest.main()
