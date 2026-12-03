"""Two-image Subject Transformation endpoint."""

from fastapi import APIRouter, Depends, File, Form, UploadFile
from sqlalchemy.orm import Session

from app.api.deps import get_image_service, get_vision_provider
from app.core.rate_limit import enforce_ai_rate_limit
from app.database.session import get_db
from app.providers.base import VisionProvider
from app.schemas.transform import (
    StyleStrength,
    TransformationCustomizations,
    TransformationMode,
    TransformResponse,
)
from app.services.image_service import ImageService
from app.services.transformation_service import TransformationService

router = APIRouter(tags=["Subject Transformation"])


@router.post(
    "/transform",
    response_model=TransformResponse,
    dependencies=[Depends(enforce_ai_rate_limit)],
)
async def transform_subject(
    reference_image: UploadFile = File(..., description="Image A: Style / Reference Image"),
    subject_image: UploadFile = File(..., description="Image B: Subject Image"),
    mode: TransformationMode = Form(default=TransformationMode.PRESERVE_SUBJECT_TRANSFER_STYLE),
    style_strength: StyleStrength = Form(default=StyleStrength.BALANCED),
    subject_description: str | None = Form(default=None),
    background_changes: str | None = Form(default=None),
    lighting_preferences: str | None = Form(default=None),
    color_preferences: str | None = Form(default=None),
    camera_angle: str | None = Form(default=None),
    aspect_ratio: str | None = Form(default=None),
    additional_instructions: str | None = Form(default=None),
    save_thumbnails: bool = Form(default=False),
    model: str | None = Form(default=None),
    image_service: ImageService = Depends(get_image_service),
    vision_provider: VisionProvider = Depends(get_vision_provider),
    db: Session = Depends(get_db),
) -> TransformResponse:
    """Analyze Reference Image + Subject Image and synthesize an adapted generation prompt."""
    customizations = TransformationCustomizations(
        subject_description=subject_description.strip() if subject_description else None,
        background_changes=background_changes.strip() if background_changes else None,
        lighting_preferences=lighting_preferences.strip() if lighting_preferences else None,
        color_preferences=color_preferences.strip() if color_preferences else None,
        camera_angle=camera_angle.strip() if camera_angle else None,
        aspect_ratio=aspect_ratio.strip() if aspect_ratio else None,
        additional_instructions=additional_instructions.strip() if additional_instructions else None,
    )
    service = TransformationService(
        image_service=image_service,
        vision_provider=vision_provider,
        db=db,
    )
    return await service.transform(
        reference_upload=reference_image,
        subject_upload=subject_image,
        mode=mode,
        style_strength=style_strength,
        customizations=customizations,
        save_thumbnails=save_thumbnails,
        model_override=model.strip() if model and model.strip() else None,
    )
