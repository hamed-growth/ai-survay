from __future__ import annotations

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from backend.app.core.errors import SupabaseNotConfigured, SupabaseRequestError
from backend.app.services.supabase_gateway import SupabaseGateway

bearer_scheme = HTTPBearer(auto_error=False)
gateway = SupabaseGateway()


async def get_admin_context(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),  # noqa: B008
) -> dict[str, str]:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="ورود مدیر لازم است")
    try:
        admin = await gateway.verify_admin(credentials.credentials)
        return {**admin, "access_token": credentials.credentials}
    except SupabaseNotConfigured as error:
        raise HTTPException(status_code=503, detail="تنظیم اتصال Supabase کامل نیست") from error
    except SupabaseRequestError as error:
        if error.status_code in {401, 403}:
            message = "نشست معتبر نیست" if error.status_code == 401 else "این حساب مدیر مجاز نیست"
            raise HTTPException(status_code=error.status_code, detail=message) from error
        raise HTTPException(status_code=502, detail="بررسی Supabase انجام نشد") from error


async def require_admin(
    context: dict[str, str] = Depends(get_admin_context),  # noqa: B008
) -> dict[str, str]:
    return {"user_id": context["user_id"], "email": context["email"]}


def get_access_token(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),  # noqa: B008
) -> str:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="ورود مدیر لازم است")
    return credentials.credentials
