"""Prompt Library CRUD, Universal Prompt Optimization, and direct generation adapter routes."""

from fastapi import APIRouter, Depends, Query, Response, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_direct_generation_provider, get_vision_provider
from app.core.exceptions import PromptForgeError
from app.core.rate_limit import enforce_ai_rate_limit
from app.database.session import get_db
from app.providers.base import DirectGenerationProvider, VisionProvider
from app.schemas.prompt import (
    OptimizePromptRequest,
    OptimizePromptResponse,
    PlatformInfo,
    PromptCreate,
    PromptListResponse,
    PromptResponse,
    PromptUpdate,
    TargetPlatform,
)
from app.services.prompt_service import PromptService

router = APIRouter(prefix="/prompts", tags=["Prompts"])


class DirectGenerateRequest(BaseModel):
    """Payload for optional direct image generation on supported platforms."""

    prompt: str = Field(..., min_length=5, max_length=4000)
    platform: TargetPlatform = TargetPlatform.OPENAI
    size: str = Field(default="1024x1024", pattern=r"^(1024x1024|1536x1024|1024x1536)$")


class DirectGenerateResponse(BaseModel):
    """Generated image preview returned by a configured direct adapter."""

    image_base64: str
    mime_type: str
    revised_prompt: str | None = None
    provider: str
    model: str


@router.get("/platforms", response_model=list[PlatformInfo])
def get_supported_platforms(
    vision_provider: VisionProvider = Depends(get_vision_provider),
    db: Session = Depends(get_db),
) -> list[PlatformInfo]:
    """List supported target image-generation platforms and their capabilities."""
    service = PromptService(vision_provider=vision_provider, db=db)
    return service.get_platforms()


@router.post("/optimize", response_model=OptimizePromptResponse)
async def optimize_prompt(
    payload: OptimizePromptRequest,
    vision_provider: VisionProvider = Depends(get_vision_provider),
    db: Session = Depends(get_db),
) -> OptimizePromptResponse:
    """Optimize an existing prompt for a selected target platform."""
    service = PromptService(vision_provider=vision_provider, db=db)
    return await service.optimize(payload)


@router.post(
    "/generate-preview",
    response_model=DirectGenerateResponse,
    dependencies=[Depends(enforce_ai_rate_limit)],
)
async def generate_direct_preview(
    payload: DirectGenerateRequest,
    generation_provider: DirectGenerationProvider = Depends(get_direct_generation_provider),
) -> DirectGenerateResponse:
    """Directly generate an image when the selected platform has a configured backend adapter."""
    if payload.platform != TargetPlatform.OPENAI:
        raise PromptForgeError(
            message=(
                f"Direct API generation is not supported for '{payload.platform.value}'. "
                "Copy the optimized prompt and paste it into that platform's interface."
            ),
            code="DIRECT_GENERATION_UNSUPPORTED",
            status_code=status.HTTP_400_BAD_REQUEST,
        )
    result = await generation_provider.generate_image(prompt=payload.prompt, size=payload.size)
    return DirectGenerateResponse(
        image_base64=result.image_base64,
        mime_type=result.mime_type,
        revised_prompt=result.revised_prompt,
        provider=result.provider,
        model=result.model,
    )


@router.get("", response_model=PromptListResponse)
def list_prompts(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None),
    category: str | None = Query(default=None),
    tag: str | None = Query(default=None),
    vision_provider: VisionProvider = Depends(get_vision_provider),
    db: Session = Depends(get_db),
) -> PromptListResponse:
    """List saved prompts with search, category, tag, and pagination support."""
    service = PromptService(vision_provider=vision_provider, db=db)
    return service.list_prompts(
        page=page,
        page_size=page_size,
        search=search,
        category=category,
        tag=tag,
    )


@router.post("", response_model=PromptResponse, status_code=status.HTTP_201_CREATED)
def create_prompt(
    payload: PromptCreate,
    vision_provider: VisionProvider = Depends(get_vision_provider),
    db: Session = Depends(get_db),
) -> PromptResponse:
    """Save a prompt to the Prompt Library."""
    service = PromptService(vision_provider=vision_provider, db=db)
    return service.create_prompt(payload)


@router.put("/{prompt_id}", response_model=PromptResponse)
def update_prompt(
    prompt_id: str,
    payload: PromptUpdate,
    vision_provider: VisionProvider = Depends(get_vision_provider),
    db: Session = Depends(get_db),
) -> PromptResponse:
    """Update a saved prompt in the Prompt Library."""
    service = PromptService(vision_provider=vision_provider, db=db)
    return service.update_prompt(prompt_id, payload)


@router.delete("/{prompt_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_prompt(
    prompt_id: str,
    vision_provider: VisionProvider = Depends(get_vision_provider),
    db: Session = Depends(get_db),
) -> Response:
    """Delete a saved prompt from the Prompt Library."""
    service = PromptService(vision_provider=vision_provider, db=db)
    service.delete_prompt(prompt_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
