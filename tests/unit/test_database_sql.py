import re
from pathlib import Path
from xml.etree import ElementTree as ET

from pglast import parse_sql

ROOT = Path(__file__).resolve().parents[2]


def test_all_migrations_and_seed_parse_as_postgresql() -> None:
    sql_files = [*sorted((ROOT / "supabase" / "migrations").glob("*.sql"))]
    sql_files.extend(sorted((ROOT / "supabase").glob("seed.sql")))
    sql_files.extend(sorted((ROOT / "supabase" / "tests").glob("*.sql")))
    assert sql_files
    for sql_file in sql_files:
        statements = parse_sql(sql_file.read_text(encoding="utf-8"))
        assert statements, f"No statements parsed from {sql_file.name}"


def test_schema_keeps_cross_service_constraints_and_interview_versioning() -> None:
    sql = (ROOT / "supabase" / "migrations" / "202612070002_domain_schema.sql").read_text(
        encoding="utf-8"
    )
    assert "current_plan_matches_service_fk" in sql
    assert "requested_plan_matches_service_fk" in sql
    assert "answer_feature_catalog_service_fk" in sql
    assert "interview_service_id_service_unique" in sql
    assert "version = version + 1" in sql
    assert "raise exception 'Interview changed on another device'" in sql
    assert "create trigger answer_features_touch_parent" in sql
    assert "create_employee_with_interview" in sql


def test_phase0_admin_allowlist_is_single_manager() -> None:
    sql = (ROOT / "supabase" / "migrations" / "202612070001_phase0_admin_settings.sql").read_text(
        encoding="utf-8"
    )
    assert "singleton boolean not null default true unique check (singleton)" in sql


def test_seed_covers_approved_services_and_example_plan_names() -> None:
    seed = (ROOT / "supabase" / "seed.sql").read_text(encoding="utf-8")
    service_values = seed.split("from (values", 1)[1].split(") as seed", 1)[0]
    expected_services = {
        "chatgpt", "claude", "gemini", "grok", "deepseek", "microsoft-copilot", "meta-ai",
        "mistral-le-chat", "qwen", "poe", "github-copilot", "cursor", "windsurf", "replit",
        "v0", "lovable", "bolt", "amazon-q-developer", "perplexity", "notebooklm", "notion-ai",
        "gamma", "midjourney", "adobe-firefly", "canva-ai", "leonardo-ai", "ideogram",
        "freepik-ai", "runway", "kling-ai", "heygen", "synthesia", "elevenlabs", "suno", "udio",
    }
    assert len(expected_services) == 35
    assert all(f"('{slug}'," in service_values for slug in expected_services)
    for service, feature in (("chatgpt", "Work"), ("chatgpt", "Codex")):
        assert f"('{service}','{feature}'," in seed
    for service, plan in (
        ("chatgpt", "Go"),
        ("claude", "Ultra"),
        ("gemini", "Workspace"),
        ("github-copilot", "Max"),
        ("midjourney", "Mega"),
    ):
        assert f"('{service}','{plan}'," in seed


def test_seeded_local_logo_paths_have_matching_assets() -> None:
    seed = (ROOT / "supabase" / "seed.sql").read_text(encoding="utf-8")
    logo_seed = seed.split("update public.ai_services", 1)[1].split(
        "insert into public.usage_purposes", 1
    )[0]
    seeded_slugs = set(re.findall(r"'([a-z0-9-]+)'", logo_seed))
    logo_files = {path.stem for path in (ROOT / "frontend" / "public" / "logos").glob("*.svg")}

    assert len(seeded_slugs) == 29
    assert seeded_slugs == logo_files
    assert "logo_url = '/logos/' || slug || '.svg'" in logo_seed
    assert "and logo_url is null" in logo_seed
    for path in (ROOT / "frontend" / "public" / "logos").glob("*.svg"):
        ET.parse(path)
