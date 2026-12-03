"""ORM model for user-saved prompts in the Prompt Library."""

import uuid
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import JSON, DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base


def _utcnow() -> datetime:
    return datetime.now(UTC)


class SavedPrompt(Base):
    """Stores curated, editable, tagged prompts in the Prompt Library."""

    __tablename__ = "saved_prompts"

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False, index=True)
    prompt_text: Mapped[str] = mapped_column(Text, nullable=False)
    negative_prompt: Mapped[str | None] = mapped_column(Text, nullable=True)
    category: Mapped[str] = mapped_column(String(80), nullable=False, default="General", index=True)
    tags: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    target_platform: Mapped[str] = mapped_column(String(64), nullable=False, default="universal")
    analysis_data: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)
    image_metadata: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)
    history_id: Mapped[str | None] = mapped_column(
        String(36),
        ForeignKey("analysis_history.id", ondelete="SET NULL"),
        nullable=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, index=True, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False
    )
