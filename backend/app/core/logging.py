"""Structured logging setup that avoids leaking sensitive secrets."""

import logging
import re

_SECRET_PATTERN = re.compile(r"(sk-[A-Za-z0-9_-]{8,}|Bearer\s+[A-Za-z0-9._-]+)")


class RedactingFilter(logging.Filter):
    """Mask API keys and authorization tokens from log records."""

    def filter(self, record: logging.LogRecord) -> bool:
        if isinstance(record.msg, str):
            record.msg = _SECRET_PATTERN.sub("[REDACTED]", record.msg)
        if record.args:
            redacted_args = []
            for arg in record.args:
                if isinstance(arg, str):
                    redacted_args.append(_SECRET_PATTERN.sub("[REDACTED]", arg))
                else:
                    redacted_args.append(arg)
            record.args = tuple(redacted_args)
        return True


def configure_logging(level: str = "INFO") -> None:
    """Configure root application logging with secret redaction."""
    logging.basicConfig(
        level=getattr(logging, level.upper(), logging.INFO),
        format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
    )
    redactor = RedactingFilter()
    for handler in logging.getLogger().handlers:
        handler.addFilter(redactor)
