"""Optional live checks; requires a dedicated Supabase test project and admin session."""

import os

import httpx
import pytest

BASE_URL = os.getenv("PHASE0_BASE_URL", "http://127.0.0.1:8000")
ADMIN_TOKEN = os.getenv("PHASE0_ADMIN_ACCESS_TOKEN", "")


@pytest.mark.integration
@pytest.mark.skipif(
    not ADMIN_TOKEN,
    reason="Set PHASE0_ADMIN_ACCESS_TOKEN for live Supabase checks",
)
def test_live_auth_and_rls_probe() -> None:
    response = httpx.get(
        f"{BASE_URL}/api/supabase/check",
        headers={"Authorization": f"Bearer {ADMIN_TOKEN}"},
        timeout=15,
    )
    assert response.status_code == 200
    assert response.json()["ok"] is True
