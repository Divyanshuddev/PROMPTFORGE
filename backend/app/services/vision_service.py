"""Service orchestrating single-image reverse prompt analysis."""

from fastapi import UploadFile
from sqlalchemy.orm import Session

from app.models.history import AnalysisHistory
from app.providers.base import VisionProvider
from app.repositories.history_repository import HistoryRepository
from app.schemas.analysis import AnalyzeResponse
from app.services.image_service import ImageService


class VisionAnalysisService:
    """Coordinates image validation, Vision AI analysis, and history persistence."""

    def __init__(
        self,
        *,
        image_service: ImageService,
        vision_provider: VisionProvider,
        db: Session,
    ) -> None:
        self.image_service = image_service
        self.vision_provider = vision_provider
        self.history_repo = HistoryRepository(db)

    async def analyze(
        self,
        *,
        upload: UploadFile,
        save_thumbnail: bool = False,
        model_override: str | None = None,
    ) -> AnalyzeResponse:
        processed = await self.image_service.process_upload(
            upload,
            include_thumbnail=save_thumbnail,
        )
        ai_result = await self.vision_provider.analyze_image(
            processed.vision_data_url,
            model_override=model_override,
        )

        record = AnalysisHistory(
            analysis_type="image_to_prompt",
            original_filename=processed.metadata.filename,
            image_format=processed.metadata.format,
            image_width=processed.metadata.width,
            image_height=processed.metadata.height,
            file_size_bytes=processed.metadata.file_size_bytes,
            thumbnail_base64=processed.thumbnail_data_url if save_thumbnail else None,
            structured_analysis=ai_result.analysis.model_dump(),
            generated_prompt=ai_result.generated_prompt,
            provider=ai_result.provider,
            model=ai_result.model,
        )
        saved = self.history_repo.create(record)

        return AnalyzeResponse(
            history_id=saved.id,
            provider=ai_result.provider,
            model=ai_result.model,
            image=processed.metadata,
            analysis=ai_result.analysis,
            generated_prompt=ai_result.generated_prompt,
        )
