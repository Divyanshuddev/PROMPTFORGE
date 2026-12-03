"""Service orchestrating two-image Subject Transformation."""

from fastapi import UploadFile
from sqlalchemy.orm import Session

from app.models.history import AnalysisHistory
from app.providers.base import VisionProvider
from app.repositories.history_repository import HistoryRepository
from app.schemas.transform import (
    StyleStrength,
    TransformationCustomizations,
    TransformationMode,
    TransformResponse,
)
from app.services.image_service import ImageService


class TransformationService:
    """Combines Reference Image + Subject Image + user controls into an adapted prompt."""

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

    async def transform(
        self,
        *,
        reference_upload: UploadFile,
        subject_upload: UploadFile,
        mode: TransformationMode,
        style_strength: StyleStrength,
        customizations: TransformationCustomizations,
        save_thumbnails: bool = False,
        model_override: str | None = None,
    ) -> TransformResponse:
        ref_img = await self.image_service.process_upload(
            reference_upload,
            include_thumbnail=save_thumbnails,
        )
        subj_img = await self.image_service.process_upload(
            subject_upload,
            include_thumbnail=save_thumbnails,
        )

        result = await self.vision_provider.transform_subject(
            reference_image_data_url=ref_img.vision_data_url,
            subject_image_data_url=subj_img.vision_data_url,
            mode=mode,
            style_strength=style_strength,
            customizations=customizations,
            model_override=model_override,
        )

        combined_analysis = {
            "reference_analysis": result.reference_analysis.model_dump(),
            "subject_analysis": result.subject_analysis.model_dump(),
            "identity_preservation_guidance": result.identity_preservation_guidance,
        }

        record = AnalysisHistory(
            analysis_type="subject_transformation",
            original_filename=ref_img.metadata.filename,
            secondary_filename=subj_img.metadata.filename,
            image_format=ref_img.metadata.format,
            image_width=ref_img.metadata.width,
            image_height=ref_img.metadata.height,
            file_size_bytes=ref_img.metadata.file_size_bytes + subj_img.metadata.file_size_bytes,
            thumbnail_base64=ref_img.thumbnail_data_url if save_thumbnails else None,
            secondary_thumbnail_base64=subj_img.thumbnail_data_url if save_thumbnails else None,
            transformation_mode=mode.value,
            style_strength=style_strength.value,
            structured_analysis=combined_analysis,
            generated_prompt=result.generated_prompt,
            user_customizations=customizations.model_dump(exclude_none=True),
            provider=result.provider,
            model=result.model,
        )
        saved = self.history_repo.create(record)

        return TransformResponse(
            history_id=saved.id,
            provider=result.provider,
            model=result.model,
            mode=mode,
            style_strength=style_strength,
            reference_image=ref_img.metadata,
            subject_image=subj_img.metadata,
            reference_analysis=result.reference_analysis,
            subject_analysis=result.subject_analysis,
            generated_prompt=result.generated_prompt,
            identity_preservation_guidance=result.identity_preservation_guidance,
            requires_subject_image_reference=True,
        )
