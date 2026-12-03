"""Database repository for the Prompt Library."""

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.exceptions import ResourceNotFoundError
from app.models.prompt import SavedPrompt
from app.schemas.prompt import PromptCreate, PromptUpdate


class PromptRepository:
    """Encapsulates CRUD, search, and tag/category filtering for SavedPrompt."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def create(self, payload: PromptCreate) -> SavedPrompt:
        cleaned_tags = list(dict.fromkeys(tag.strip() for tag in payload.tags if tag.strip()))
        record = SavedPrompt(
            title=payload.title.strip(),
            prompt_text=payload.prompt_text.strip(),
            negative_prompt=payload.negative_prompt.strip() if payload.negative_prompt else None,
            category=payload.category.strip() or "General",
            tags=cleaned_tags,
            target_platform=payload.target_platform.value,
            analysis_data=payload.analysis_data,
            image_metadata=payload.image_metadata,
            history_id=payload.history_id,
        )
        self.db.add(record)
        self.db.commit()
        self.db.refresh(record)
        return record

    def get(self, prompt_id: str) -> SavedPrompt:
        record = self.db.get(SavedPrompt, prompt_id)
        if record is None:
            raise ResourceNotFoundError("Prompt", prompt_id)
        return record

    def list_paginated(
        self,
        *,
        page: int = 1,
        page_size: int = 20,
        search: str | None = None,
        category: str | None = None,
        tag: str | None = None,
    ) -> tuple[list[SavedPrompt], int, list[str]]:
        stmt = select(SavedPrompt)

        if search and search.strip():
            term = f"%{search.strip()}%"
            stmt = stmt.where(
                or_(
                    SavedPrompt.title.ilike(term),
                    SavedPrompt.prompt_text.ilike(term),
                    SavedPrompt.category.ilike(term),
                )
            )
        if category and category.strip() and category.lower() != "all":
            stmt = stmt.where(SavedPrompt.category == category.strip())

        all_matching = list(
            self.db.scalars(stmt.order_by(SavedPrompt.updated_at.desc())).all()
        )
        if tag and tag.strip():
            needle = tag.strip().lower()
            all_matching = [
                item for item in all_matching if any(t.lower() == needle for t in (item.tags or []))
            ]

        total = len(all_matching)
        offset = (page - 1) * page_size
        paged = all_matching[offset : offset + page_size]

        cat_rows = self.db.scalars(
            select(SavedPrompt.category).distinct().order_by(SavedPrompt.category.asc())
        ).all()
        categories = [c for c in cat_rows if c]

        return paged, total, categories

    def update(self, prompt_id: str, payload: PromptUpdate) -> SavedPrompt:
        record = self.get(prompt_id)
        if payload.title is not None:
            record.title = payload.title.strip()
        if payload.prompt_text is not None:
            record.prompt_text = payload.prompt_text.strip()
        if payload.negative_prompt is not None:
            record.negative_prompt = payload.negative_prompt.strip() or None
        if payload.category is not None:
            record.category = payload.category.strip() or "General"
        if payload.tags is not None:
            record.tags = list(dict.fromkeys(t.strip() for t in payload.tags if t.strip()))
        if payload.target_platform is not None:
            record.target_platform = payload.target_platform.value

        self.db.commit()
        self.db.refresh(record)
        return record

    def delete(self, prompt_id: str) -> None:
        record = self.get(prompt_id)
        self.db.delete(record)
        self.db.commit()

    def count_all(self) -> int:
        return int(self.db.scalar(select(func.count(SavedPrompt.id))) or 0)
