"""Analysis & Transformation History and Dashboard statistics endpoints."""

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_vision_provider
from app.core.config import Settings, get_settings
from app.database.session import get_db
from app.providers.base import VisionProvider
from app.repositories.history_repository import HistoryRepository
from app.repositories.prompt_repository import PromptRepository
from app.schemas.history import DashboardStatsResponse, HistoryItemResponse, HistoryListResponse

router = APIRouter(prefix="/history", tags=["History"])


@router.get("/stats", response_model=DashboardStatsResponse)
def get_dashboard_stats(
    settings: Settings = Depends(get_settings),
    vision_provider: VisionProvider = Depends(get_vision_provider),
    db: Session = Depends(get_db),
) -> DashboardStatsResponse:
    """Return aggregate counts and AI availability for the Dashboard."""
    history_repo = HistoryRepository(db)
    prompt_repo = PromptRepository(db)
    counts = history_repo.counts_by_type()
    return DashboardStatsResponse(
        total_analyses=counts["total"],
        image_to_prompt_count=counts["image_to_prompt"],
        transformation_count=counts["subject_transformation"],
        saved_prompts_count=prompt_repo.count_all(),
        openai_configured=vision_provider.is_configured(),
        active_vision_model=settings.resolved_vision_model,
        max_upload_size_mb=settings.max_upload_size_mb,
    )


@router.get("", response_model=HistoryListResponse)
def list_history(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=50),
    analysis_type: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> HistoryListResponse:
    """List paginated analysis and subject transformation history."""
    repo = HistoryRepository(db)
    items, total = repo.list_paginated(
        page=page,
        page_size=page_size,
        analysis_type=analysis_type,
    )
    return HistoryListResponse(
        items=[HistoryItemResponse.model_validate(item) for item in items],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/{history_id}", response_model=HistoryItemResponse)
def get_history_item(
    history_id: str,
    db: Session = Depends(get_db),
) -> HistoryItemResponse:
    """Fetch a single history item by ID."""
    repo = HistoryRepository(db)
    return HistoryItemResponse.model_validate(repo.get(history_id))


@router.delete("/{history_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_history_item(
    history_id: str,
    db: Session = Depends(get_db),
) -> Response:
    """Delete a single history item by ID."""
    repo = HistoryRepository(db)
    repo.delete(history_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
