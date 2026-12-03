"""ORM model for image analysis and subject transformation history."""

import uuid
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import JSON, DateTime, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base


def _utcnow() -> datetime:
    return datetime.now(UTC)


class AnalysisHistory(Base):
    """Stores completed image analyses and two-image subject transformations."""

    __tablename__ = "analysis_history"

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    analysis_type: Mapped[str] = mapped_column(String(40), index=True, nullable=False)
    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    secondary_filename: Mapped[str | None] = mapped_column(String(255), nullable=True)
    image_format: Mapped[str] = mapped_column(String(20), nullable=False)
    image_width: Mapped[int] = mapped_column(Integer, nullable=False)
    image_height: Mapped[int] = mapped_column(Integer, nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    thumbnail_base64: Mapped[str | None] = mapped_column(Text, nullable=True)
    secondary_thumbnail_base64: Mapped[str | None] = mapped_column(Text, nullable=True)
    transformation_mode: Mapped[str | None] = mapped_column(String(64), nullable=True)
    style_strength: Mapped[str | None] = mapped_column(String(32), nullable=True)
    structured_analysis: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    generated_prompt: Mapped[str] = mapped_column(Text, nullable=False)
    user_customizations: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)
    provider: Mapped[str] = mapped_column(String(64), nullable=False, default="openai")
    model: Mapped[str] = mapped_column(String(100), nullable=False, default="gpt-4o")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, index=True, nullable=False
    )
