import json
import re
import tomllib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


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
