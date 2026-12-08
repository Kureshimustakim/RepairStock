"""The one error type for broken business rules, and how it is sent to the app."""
from fastapi import FastAPI
from fastapi.responses import JSONResponse


class BusinessError(Exception):
    """A rule was broken (not enough stock, unknown retailer...). Shown to the
    owner as a 400 with this message."""

    def __init__(self, message: str, status_code: int = 400, code: str = None):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.code = code  # for the app to tell errors apart, e.g. "already_saved"


def register_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(BusinessError)
    async def business_error_handler(request, exc: BusinessError):
        content = {"detail": exc.message}
        if exc.code:
            content["code"] = exc.code
        return JSONResponse(status_code=exc.status_code, content=content)
