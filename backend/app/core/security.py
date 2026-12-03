"""Security helpers for filename sanitization and safe HTTP headers."""

import re
from pathlib import Path

_SAFE_FILENAME_RE = re.compile(r"[^A-Za-z0-9._-]+")


def sanitize_filename(filename: str | None, fallback: str = "upload.png") -> str:
    """Strip path components and unsafe characters from an uploaded filename."""
    if not filename:
        return fallback
    name = Path(filename).name.strip()
    cleaned = _SAFE_FILENAME_RE.sub("_", name).strip("._")
    return cleaned[:120] or fallback
