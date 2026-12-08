import json
import re
import tomllib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def test_vercel_manifest_declares_all_runtime_dependencies() -> None:
    project = tomllib.loads((ROOT / "pyproject.toml").read_text(encoding="utf-8"))
    requirements = [
        line.strip()
        for line in (ROOT / "requirements.txt").read_text(encoding="utf-8").splitlines()
        if line.strip() and not line.startswith("#")
    ]
    assert set(project["project"]["dependencies"]) == set(requirements)


def test_vercel_and_python_runtime_configs_are_consistent() -> None:
    vercel = json.loads((ROOT / "vercel.json").read_text(encoding="utf-8"))
    project = tomllib.loads((ROOT / "pyproject.toml").read_text(encoding="utf-8"))

    assert vercel["functions"]["server.py"]["maxDuration"] <= 60
    assert project["tool"]["vercel"]["entrypoint"] == "server:app"
    assert project["tool"]["vercel"]["scripts"]["build"] == "python build.py"
    assert (ROOT / ".python-version").read_text(encoding="utf-8").strip() == "3.14"


def test_security_headers_and_environment_example_do_not_publish_server_secrets() -> None:
    vercel = json.loads((ROOT / "vercel.json").read_text(encoding="utf-8"))
    header_pairs = {
        header["key"].lower(): header["value"] for header in vercel["headers"][0]["headers"]
    }
    assert header_pairs["x-content-type-options"] == "nosniff"
    assert "frame-ancestors 'none'" in header_pairs["content-security-policy"]
    example = (ROOT / ".env.example").read_text(encoding="utf-8")
    assert "VITE_SUPABASE_PUBLISHABLE_KEY=" in example
    assert "SUPABASE_SERVICE_ROLE_KEY=" not in example
    assert re.search(r"(?m)^SUPABASE_PUBLISHABLE_KEY=sb_publishable_REPLACE_ME$", example)


def test_ci_runs_frontend_and_python_dependency_audits() -> None:
    workflow = (ROOT / ".github" / "workflows" / "ci.yml").read_text(encoding="utf-8")
    development_requirements = (ROOT / "requirements-dev.txt").read_text(encoding="utf-8")

    assert "npm audit --audit-level=high" in workflow
    assert "pip-audit" in workflow
    assert "pip-audit>=2.10,<3.0" in development_requirements


def test_ci_runs_the_vercel_packaging_build_script() -> None:
    workflow = (ROOT / ".github" / "workflows" / "ci.yml").read_text(encoding="utf-8")

    assert "run: python build.py" in workflow
