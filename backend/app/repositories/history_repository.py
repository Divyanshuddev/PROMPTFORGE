"""Database repository for analysis and transformation history."""

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.exceptions import ResourceNotFoundError
from app.models.history import AnalysisHistory


class HistoryRepository:
    """Encapsulates CRUD and pagination queries for AnalysisHistory."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def create(self, record: AnalysisHistory) -> AnalysisHistory:
        self.db.add(record)
        self.db.commit()
        self.db.refresh(record)
        return record

    def get(self, history_id: str) -> AnalysisHistory:
        record = self.db.get(AnalysisHistory, history_id)
        if record is None:
            raise ResourceNotFoundError("History item", history_id)
        return record

    def list_paginated(
        self,
        *,
        page: int = 1,
        page_size: int = 12,
        analysis_type: str | None = None,
    ) -> tuple[list[AnalysisHistory], int]:
        stmt = select(AnalysisHistory)
        count_stmt = select(func.count(AnalysisHistory.id))

        if analysis_type:
            stmt = stmt.where(AnalysisHistory.analysis_type == analysis_type)
            count_stmt = count_stmt.where(AnalysisHistory.analysis_type == analysis_type)

        total = int(self.db.scalar(count_stmt) or 0)
        offset = (page - 1) * page_size
        items = list(
            self.db.scalars(
                stmt.order_by(AnalysisHistory.created_at.desc()).offset(offset).limit(page_size)
            ).all()
        )
        return items, total

    def delete(self, history_id: str) -> None:
        record = self.get(history_id)
        self.db.delete(record)
        self.db.commit()

    def counts_by_type(self) -> dict[str, int]:
        rows = self.db.execute(
            select(AnalysisHistory.analysis_type, func.count(AnalysisHistory.id)).group_by(
                AnalysisHistory.analysis_type
            )
        ).all()
        counts = {row[0]: int(row[1]) for row in rows}
        return {
            "total": sum(counts.values()),
            "image_to_prompt": counts.get("image_to_prompt", 0),
            "subject_transformation": counts.get("subject_transformation", 0),
        }
