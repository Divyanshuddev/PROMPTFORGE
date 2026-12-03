"""Service handling prompt refinement, platform optimization, and library CRUD."""

from sqlalchemy.orm import Session

from app.providers.base import VisionProvider
from app.providers.platform_adapters import get_platform_spec, list_platforms
from app.repositories.prompt_repository import PromptRepository
from app.schemas.analysis import RefinePromptRequest, RefinePromptResponse
from app.schemas.prompt import (
    OptimizePromptRequest,
    OptimizePromptResponse,
    PlatformInfo,
    PromptCreate,
    PromptListResponse,
    PromptResponse,
    PromptUpdate,
)


class PromptService:
    """Handles AI prompt refinement, platform optimization, and Prompt Library operations."""

    def __init__(self, *, vision_provider: VisionProvider, db: Session) -> None:
        self.vision_provider = vision_provider
        self.repo = PromptRepository(db)

    async def refine(self, payload: RefinePromptRequest) -> RefinePromptResponse:
        result = await self.vision_provider.refine_prompt(
            prompt=payload.prompt,
            action=payload.action,
            analysis=payload.analysis,
            instructions=payload.instructions,
            model_override=payload.model,
        )
        return RefinePromptResponse(
            prompt=result.prompt,
            action=payload.action,
            provider=result.provider,
            model=result.model,
        )

    async def optimize(self, payload: OptimizePromptRequest) -> OptimizePromptResponse:
        spec = get_platform_spec(payload.target_platform)

        if self.vision_provider.is_configured():
            ai_res = await self.vision_provider.optimize_for_platform(
                prompt=payload.prompt,
                target_platform=payload.target_platform,
                aspect_ratio=payload.aspect_ratio,
                additional_guidance=payload.additional_guidance,
                model_override=payload.model,
            )
            optimized_text = ai_res.optimized_prompt
            negative = ai_res.negative_prompt
            if payload.include_subject_reference_note:
                optimized_text = (
                    f"{optimized_text}\n\n[Subject Reference Note: "
                    f"{spec.info.reference_image_guidance}]"
                )
            return OptimizePromptResponse(
                target_platform=payload.target_platform,
                platform_name=spec.info.name,
                optimized_prompt=optimized_text,
                negative_prompt=negative if spec.info.supports_negative_prompt else None,
                platform_instructions=spec.info.instructions,
                reference_image_guidance=spec.info.reference_image_guidance,
                used_ai_optimization=True,
                provider=ai_res.provider,
                model=ai_res.model,
            )

        # Deterministic formatting fallback when no AI key is configured (no fake AI claim!)
        formatted_prompt, formatted_negative = spec.format_deterministically(
            prompt=payload.prompt,
            aspect_ratio=payload.aspect_ratio,
            include_subject_reference_note=payload.include_subject_reference_note,
        )
        return OptimizePromptResponse(
            target_platform=payload.target_platform,
            platform_name=spec.info.name,
            optimized_prompt=formatted_prompt,
            negative_prompt=formatted_negative,
            platform_instructions=spec.info.instructions,
            reference_image_guidance=spec.info.reference_image_guidance,
            used_ai_optimization=False,
            provider=None,
            model=None,
        )

    def get_platforms(self) -> list[PlatformInfo]:
        return list_platforms()

    def create_prompt(self, payload: PromptCreate) -> PromptResponse:
        return PromptResponse.model_validate(self.repo.create(payload))

    def list_prompts(
        self,
        *,
        page: int = 1,
        page_size: int = 20,
        search: str | None = None,
        category: str | None = None,
        tag: str | None = None,
    ) -> PromptListResponse:
        items, total, categories = self.repo.list_paginated(
            page=page,
            page_size=page_size,
            search=search,
            category=category,
            tag=tag,
        )
        return PromptListResponse(
            items=[PromptResponse.model_validate(item) for item in items],
            total=total,
            page=page,
            page_size=page_size,
            categories=categories,
        )

    def update_prompt(self, prompt_id: str, payload: PromptUpdate) -> PromptResponse:
        return PromptResponse.model_validate(self.repo.update(prompt_id, payload))

    def delete_prompt(self, prompt_id: str) -> None:
        self.repo.delete(prompt_id)
