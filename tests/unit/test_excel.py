from io import BytesIO
from types import SimpleNamespace

import httpx
import pytest
from openpyxl import load_workbook

from backend.app.api import routes
from backend.app.main import app


@pytest.mark.asyncio
async def test_phase0_excel_download_is_styled_and_only_contains_synthetic_data(
    monkeypatch,
) -> None:
    monkeypatch.setattr(
        routes, "settings", SimpleNamespace(is_production=False, enable_phase0_routes=True)
    )
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app), base_url="http://test"
    ) as client:
        response = await client.get("/api/phase0/sample.xlsx")

    assert response.status_code == 200
    assert 'attachment; filename="phase0-sample-' in response.headers["content-disposition"]
    workbook = load_workbook(BytesIO(response.content), data_only=False)
    sheet = workbook["آزمون"]
    assert sheet.sheet_view.rightToLeft is True
    assert sheet.freeze_panes == "A4"
    assert sheet.auto_filter.ref == "A3:B5"
    assert "داده فرضی" in str(sheet[4][1].value)
    assert sheet[5][1].data_type != "f"


@pytest.mark.asyncio
async def test_phase0_export_is_disabled_in_production(monkeypatch) -> None:
    monkeypatch.setattr(
        routes, "settings", SimpleNamespace(is_production=True, enable_phase0_routes=True)
    )
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app), base_url="http://test"
    ) as client:
        response = await client.get("/api/phase0/sample.xlsx")
    assert response.status_code == 404
