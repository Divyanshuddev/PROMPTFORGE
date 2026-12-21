"""Shared test fixtures with isolated SQLite database and mocked AI providers."""

import io
from collections.abc import Generator

import pytest
from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy.orm import Session, sessionmaker

from app.api.deps import get_vision_provider
from app.core.config import Settings, get_settings
from app.core.rate_limit import rate_limiter
from app.database.base import Base
from app.database.session import build_engine, get_db
from app.main import create_app
from app.providers.base import (
    OptimizedPlatformPromptResult,
    RefinedPromptResult,
    SubjectTransformationResult,
    VisionAnalysisResult,
    VisionProvider,
)
from app.providers.openai_provider import OpenAIVisionProvider
from app.schemas.analysis import PromptAction, StructuredVisualAnalysis
from app.schemas.prompt import TargetPlatform
from app.schemas.transform import (
    StyleStrength,
    SubjectSummary,
    TransformationCustomizations,
    TransformationMode,
)


class MockVisionProvider(VisionProvider):
    """Deterministic test double implementing VisionProvider without network calls."""

    provider_name = "mock-openai"

    def is_configured(self) -> bool:
        return True

    async def analyze_image(
        self,
        image_data_url: str,
        *,
        model_override: str | None = None,
    ) -> VisionAnalysisResult:
        assert image_data_url.startswith("data:image/")
        analysis = StructuredVisualAnalysis(
            main_subject="A ceramic espresso cup on a dark slate surface",
            subject_appearance="Matte charcoal ceramic glaze with subtle rim wear",
            pose_and_positioning="Centered slightly left of frame, angled three-quarters",
            clothing_and_accessories="None",
            background="Softly blurred dark studio wall",
            environment="Minimalist tabletop studio",
            composition="Rule-of-thirds placement with generous negative space on right",
            camera_angle="35-degree elevated macro angle",
            lighting="Directional warm side key light from camera left",
            color_palette="Deep slate charcoal, warm amber highlights, subtle cream crema",
            shadows="Soft elongated shadow extending to the right",
            textures="Fine stone grain, satin ceramic glaze, micro-bubbles in crema",
            artistic_style="Editorial commercial still life",
            photography_style="85mm f/2.8 shallow depth-of-field product photography",
            mood="Calm, tactile, moody",
            visual_details="Rising faint steam catchlight along the rim",
            visible_facts=["Charcoal ceramic cup", "Dark slate tabletop", "Directional left key light"],
            uncertain_elements=["Exact cup volume capacity"],
            artistic_interpretation="Conveys quiet artisanal studio atmosphere.",
        )
        return VisionAnalysisResult(
            analysis=analysis,
            generated_prompt=(
                "Editorial still-life photograph of a matte charcoal ceramic espresso cup resting on "
                "textured dark slate, illuminated by a warm directional side key light from the left, "
                "casting soft elongated shadows across the stone grain, 85mm f/2.8 shallow depth of field."
            ),
            provider=self.provider_name,
            model=model_override or "nvidia/nemotron-3.5-super-vl-120b-a12b",
        )

    async def transform_subject(
        self,
        *,
        reference_image_data_url: str,
        subject_image_data_url: str,
        mode: TransformationMode,
        style_strength: StyleStrength,
        customizations: TransformationCustomizations,
        model_override: str | None = None,
    ) -> SubjectTransformationResult:
        assert reference_image_data_url.startswith("data:image/")
        assert subject_image_data_url.startswith("data:image/")
        ref_analysis = StructuredVisualAnalysis(
            main_subject="Studio portrait subject",
            lighting="Dramatic amber rim light with cool cyan fill",
            color_palette="Deep indigo shadows and warm amber highlights",
            camera_angle="Eye-level medium close-up",
            mood="Cinematic and atmospheric",
            visible_facts=["Amber rim light", "Cool cyan fill", "Dark studio backdrop"],
            uncertain_elements=[],
            artistic_interpretation="Cinematic neon-noir portrait style.",
        )
        subj_analysis = SubjectSummary(
            subject_type="Uploaded product/person subject",
            defining_features="Distinctive silhouette and primary surface geometry from Image B",
            appearance_details="Preserved subject proportions and recognizable markings",
            clothing_or_surface="Original surface finish from Image B",
            visible_facts=["Primary subject silhouette visible"],
            uncertain_elements=[],
        )
        aspect_note = f" Aspect ratio {customizations.aspect_ratio}." if customizations.aspect_ratio else ""
        return SubjectTransformationResult(
            reference_analysis=ref_analysis,
            subject_analysis=subj_analysis,
            generated_prompt=(
                f"[{mode.value} | {style_strength.value}] Place the exact recognizable subject from "
                "the Subject Image into a dark studio scene featuring dramatic amber rim lighting, cool "
                f"cyan fill light, and deep indigo shadows matching the Reference Image.{aspect_note}"
            ),
            identity_preservation_guidance=(
                "Text prompts alone cannot deterministically reproduce exact facial features or logos. "
                "Provide Image B (Subject Image) as an image/character reference in your generator."
            ),
            provider=self.provider_name,
            model=model_override or "nvidia/nemotron-3.5-super-vl-120b-a12b",
        )

    async def refine_prompt(
        self,
        *,
        prompt: str,
        action: PromptAction,
        analysis: StructuredVisualAnalysis | None = None,
        instructions: str | None = None,
        model_override: str | None = None,
    ) -> RefinedPromptResult:
        return RefinedPromptResult(
            prompt=f"[{action.value}] {prompt.strip()}",
            provider=self.provider_name,
            model=model_override or "nvidia/nemotron-3.5-super-vl-120b-a12b",
        )

    async def optimize_for_platform(
        self,
        *,
        prompt: str,
        target_platform: TargetPlatform,
        aspect_ratio: str | None = None,
        additional_guidance: str | None = None,
        model_override: str | None = None,
    ) -> OptimizedPlatformPromptResult:
        suffix = f" --ar {aspect_ratio}" if target_platform == TargetPlatform.MIDJOURNEY and aspect_ratio else ""
        neg = "blurry, deformed" if target_platform == TargetPlatform.STABLE_DIFFUSION else None
        return OptimizedPlatformPromptResult(
            optimized_prompt=f"{prompt.strip()}{suffix}",
            negative_prompt=neg,
            provider=self.provider_name,
            model=model_override or "nvidia/nemotron-3.5-super-vl-120b-a12b",
        )


def make_test_image_bytes(fmt: str = "PNG", size: tuple[int, int] = (64, 64)) -> bytes:
    """Generate real in-memory image bytes using Pillow."""
    img = Image.new("RGB", size, color=(30, 80, 140))
    buf = io.BytesIO()
    img.save(buf, format=fmt)
    return buf.getvalue()


@pytest.fixture
def db_session(tmp_path) -> Generator[Session, None, None]:
    db_file = tmp_path / "test_promptforge.db"
    engine = build_engine(f"sqlite:///{db_file}")
    Base.metadata.create_all(bind=engine)
    TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)
    session = TestingSession()
    try:
        yield session
    finally:
        session.close()
        engine.dispose()


@pytest.fixture
def client(db_session: Session) -> Generator[TestClient, None, None]:
    rate_limiter.reset()
    test_settings = Settings(
        _env_file=None,
        nvidia_api_key="",
        openai_api_key="sk-test-placeholder",
        database_url="sqlite:///:memory:",
        max_upload_size_mb=1,
        rate_limit_requests_per_minute=100,
    )
    app = create_app()
    app.dependency_overrides[get_db] = lambda: db_session
    app.dependency_overrides[get_settings] = lambda: test_settings
    app.dependency_overrides[get_vision_provider] = lambda: MockVisionProvider()

    with TestClient(app) as c:
        yield c


@pytest.fixture
def unconfigured_client(db_session: Session) -> Generator[TestClient, None, None]:
    """Client with missing API keys to verify real configuration error handling."""
    rate_limiter.reset()
    test_settings = Settings(
        _env_file=None,
        nvidia_api_key="",
        openai_api_key="",
        database_url="sqlite:///:memory:",
        max_upload_size_mb=1,
        rate_limit_requests_per_minute=100,
    )
    app = create_app()
    app.dependency_overrides[get_db] = lambda: db_session
    app.dependency_overrides[get_settings] = lambda: test_settings
    app.dependency_overrides[get_vision_provider] = lambda: OpenAIVisionProvider(test_settings)

    with TestClient(app) as c:
        yield c
