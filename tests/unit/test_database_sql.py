from pathlib import Path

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
