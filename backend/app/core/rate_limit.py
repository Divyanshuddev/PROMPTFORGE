"""In-memory sliding window rate limiter for expensive AI endpoints."""

import time
from collections import defaultdict, deque
from threading import Lock

from fastapi import Depends, HTTPException, Request, status

from app.core.config import Settings, get_settings


class SlidingWindowRateLimiter:
    """Thread-safe per-client sliding window rate limiter."""

    def __init__(self) -> None:
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = Lock()

    def check(self, key: str, limit: int, window_seconds: int = 60) -> None:
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            bucket = self._hits[key]
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if len(bucket) >= limit:
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail={
                        "code": "RATE_LIMIT_EXCEEDED",
                        "message": (
                            f"Rate limit exceeded ({limit} requests per {window_seconds}s). "
                            "Please wait before trying again."
                        ),
                    },
                )
            bucket.append(now)

    def reset(self) -> None:
        """Reset limiter state (primarily for tests)."""
        with self._lock:
            self._hits.clear()


rate_limiter = SlidingWindowRateLimiter()


def enforce_ai_rate_limit(
    request: Request,
    settings: Settings = Depends(get_settings),
) -> None:
    """FastAPI dependency enforcing rate limiting on AI-backed endpoints."""
    client_host = request.client.host if request.client else "unknown"
    rate_limiter.check(
        key=f"ai:{client_host}",
        limit=settings.rate_limit_requests_per_minute,
        window_seconds=60,
    )
