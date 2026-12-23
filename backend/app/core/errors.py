"""How errors are sent to the app. Every error answer is JSON with a
`detail` (a message the owner can read) and, where useful, a `code`:

- BusinessError: a broken business rule (not enough stock...), 400 by default.
- HTTPException: FastAPI's own (404, 401...), unchanged.
- Request validation: FastAPI's list of field problems (422), unchanged;
  the app turns it into plain words (frontend shared/lib/errors.js).
- Anything else: logged with the full traceback, answered with a polite 500
  that never shows internals.
"""
import logging

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

logger = logging.getLogger("repairstock.errors")


class BusinessError(Exception):
    """A rule was broken (not enough stock, unknown retailer...). Shown to the
    owner as a 400 with this message."""

    def __init__(self, message: str, status_code: int = 400, code: str = None):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.code = code  # for the app to tell errors apart, e.g. "already_saved"


def error_body(message: str, code: str = None) -> dict:
    body = {"detail": message}
    if code:
        body["code"] = code
    return body


def register_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(BusinessError)
    async def business_error_handler(request: Request, exc: BusinessError):
        return JSONResponse(status_code=exc.status_code, content=error_body(exc.message, exc.code))

    @app.exception_handler(Exception)
    async def unexpected_error_handler(request: Request, exc: Exception):
        logger.exception("Unexpected error on %s %s", request.method, request.url.path)
        return JSONResponse(
            status_code=500,
            content=error_body("Something went wrong on the server. Please try again.", "server_error"),
        )
