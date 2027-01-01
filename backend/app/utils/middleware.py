"""In-memory per-IP rate limiting middleware."""
import collections
import time


class RateLimit:
    def __init__(self, app):
        self.app = app
        self.hits = collections.defaultdict(list)

    async def __call__(self, scope, receive, send):
        path = scope.get("path", "")
        is_auth = path.startswith((
            "/api/auth/google", "/api/auth/facebook",
            "/api/auth/neon/", "/api/auth/session", "/api/auth/admin/",
        ))
        is_analytics = path == "/api/analytics/collect"
        if scope.get("type") == "http" and (
            path.startswith(("/api/ask", "/api/recruitment")) or is_auth or is_analytics
        ):
            ip = (scope.get("client") or ("?", 0))[0]
            now = time.time()
            lst = [t for t in self.hits[(ip, path)] if now - t < 60]
            lst.append(now)
            self.hits[(ip, path)] = lst
            limit = 10 if is_auth else 120 if is_analytics else 30
            if len(lst) > limit:
                async def send_limited(body, send):
                    await send({
                        "type": "http.response.start",
                        "status": 429,
                        "headers": [[b"content-type", b"application/json"]],
                    })
                    await send({
                        "type": "http.response.body",
                        "body": b'{"detail":"Rate limit exceeded. Please wait a moment."}',
                    })
                await send_limited(b"", send)
                return
        await self.app(scope, receive, send)
