from __future__ import annotations

from fastapi import FastAPI

from backend.app.api.domain_routes import router as domain_router
from backend.app.api.reports_routes import router as reports_router
from backend.app.api.routes import router

app = FastAPI(
    title="سامانه نیازسنجی هوش مصنوعی",
    description="API مدیریتی فارسی برای نیازسنجی سرویس‌های هوش مصنوعی کارکنان",
    version="0.1.0",
    docs_url="/api/docs",
    redoc_url=None,
)

app.include_router(router)
app.include_router(domain_router)
app.include_router(reports_router)

try:
    app.frontend("/", directory="frontend/dist", fallback="index.html")
except AttributeError:
    # Local test environments can still import the API if using an older FastAPI.
    # Vercel build will validate the frontend integration against the pinned runtime.
    pass
