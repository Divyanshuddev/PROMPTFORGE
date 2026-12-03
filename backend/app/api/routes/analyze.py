"""Image-to-Prompt analysis and prompt refinement endpoints."""

from fastapi import APIRouter, Depends, File, Form, UploadFile
from sqlalchemy.orm import Session

from app.api.deps import get_image_service, get_vision_provider
from app.core.rate_limit import enforce_ai_rate_limit
from app.database.session import get_db
from app.providers.base import VisionProvider
from app.schemas.analysis import AnalyzeResponse, RefinePromptRequest, RefinePromptResponse
from app.services.image_service import ImageService
from app.services.prompt_service import PromptService
from app.services.vision_service import VisionAnalysisService

router = APIRouter(tags=["Image Analysis"])


@router.post(
    "/analyze",
    response_model=AnalyzeResponse,
    dependencies=[Depends(enforce_ai_rate_limit)],
)
async def analyze_image(
    image: UploadFile = File(..., description="Reference image (JPG, JPEG, PNG, WebP)"),
    save_thumbnail: bool = Form(default=False),
    model: str | None = Form(default=None),
    image_service: ImageService = Depends(get_image_service),
    vision_provider: VisionProvider = Depends(get_vision_provider),
    db: Session = Depends(get_db),
) -> AnalyzeResponse:
    """Analyze an uploaded reference image and return structured details + generated prompt."""
    service = VisionAnalysisService(
        image_service=image_service,
        vision_provider=vision_provider,
        db=db,
    )
    return await service.analyze(
        upload=image,
        save_thumbnail=save_thumbnail,
        model_override=model.strip() if model and model.strip() else None,
    )


@router.post(
    "/analyze/refine",
    response_model=RefinePromptResponse,
    dependencies=[Depends(enforce_ai_rate_limit)],
)
async def refine_prompt(
    payload: RefinePromptRequest,
    vision_provider: VisionProvider = Depends(get_vision_provider),
    db: Session = Depends(get_db),
) -> RefinePromptResponse:
    """Regenerate, improve, shorten, or expand an existing prompt."""
    service = PromptService(vision_provider=vision_provider, db=db)
    return await service.refine(payload)
