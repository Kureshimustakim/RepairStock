"""Plain ASGI middleware (not BaseHTTPMiddleware, which can deadlock when a
request is abandoned)."""
from app.db.session import request_context

DOCS_CSP = (
    "default-src 'self'; "
    "script-src 'self' 'unsafe-inline' cdn.jsdelivr.net; "
    "style-src 'self' 'unsafe-inline' cdn.jsdelivr.net; "
    "img-src 'self' data: fastapi.tiangolo.com;"
)
DEFAULT_CSP = "default-src 'self'"

SECURITY_HEADERS = [
    (b"x-content-type-options", b"nosniff"),
    (b"x-frame-options", b"DENY"),
    (b"x-xss-protection", b"1; mode=block"),
    (b"strict-transport-security", b"max-age=31536000; includeSubDomains"),
    (b"referrer-policy", b"strict-origin-when-cross-origin"),
    (b"permissions-policy", b"geolocation=(), microphone=(), camera=()"),
]


class RequestIdMiddleware:
    """Makes the app's X-Request-Id available to transaction() (see
    db/session.py), so a retried save is not saved twice."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        rid = dict(scope.get("headers") or []).get(b"x-request-id", b"").decode("latin-1").strip()[:100]
        token = request_context.set({"id": rid or None, "claimed": False})
        try:
            await self.app(scope, receive, send)
        finally:
            request_context.reset(token)


class SecurityHeadersMiddleware:
    """Adds the standard security headers to every response."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        csp = DOCS_CSP if scope["path"] in ("/docs", "/redoc") else DEFAULT_CSP

        async def send_with_headers(message):
            if message["type"] == "http.response.start":
                headers = message.setdefault("headers", [])
                headers.extend(SECURITY_HEADERS)
                headers.append((b"content-security-policy", csp.encode()))
            await send(message)

        await self.app(scope, receive, send_with_headers)
