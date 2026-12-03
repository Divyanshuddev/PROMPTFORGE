"""Abstract interfaces for vision understanding and image-generation providers."""

from abc import ABC, abstractmethod
from dataclasses import dataclass

from app.schemas.analysis import PromptAction, StructuredVisualAnalysis
from app.schemas.prompt import TargetPlatform
from app.schemas.transform import (
    StyleStrength,
    SubjectSummary,
    TransformationCustomizations,
    TransformationMode,
)


@dataclass
class VisionAnalysisResult:
    """Normalized output from analyzing a single reference image."""

    analysis: StructuredVisualAnalysis
    generated_prompt: str
    provider: str
    model: str


@dataclass
class SubjectTransformationResult:
    """Normalized output from two-image subject transformation."""

    reference_analysis: StructuredVisualAnalysis
    subject_analysis: SubjectSummary
    generated_prompt: str
    identity_preservation_guidance: str
    provider: str
    model: str


@dataclass
class RefinedPromptResult:
    """Normalized output from refining an existing prompt."""

    prompt: str
    provider: str
    model: str


@dataclass
class OptimizedPlatformPromptResult:
    """Normalized output from optimizing a prompt for a target platform."""

    optimized_prompt: str
    negative_prompt: str | None
    provider: str
    model: str


@dataclass
class GeneratedImageResult:
    """Normalized output from direct image generation (for configured adapters)."""

    image_base64: str
    mime_type: str
    revised_prompt: str | None
    provider: str
    model: str


class VisionProvider(ABC):
    """Provider contract for image understanding and prompt generation."""

    provider_name: str

    @abstractmethod
    def is_configured(self) -> bool:
        """Return True if required provider credentials are present."""

    @abstractmethod
    async def analyze_image(
        self,
        image_data_url: str,
        *,
        model_override: str | None = None,
    ) -> VisionAnalysisResult:
        """Analyze a single image and return structured attributes + prompt."""

    @abstractmethod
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
        """Analyze reference + subject images and synthesize an adapted prompt."""

    @abstractmethod
    async def refine_prompt(
        self,
        *,
        prompt: str,
        action: PromptAction,
        analysis: StructuredVisualAnalysis | None = None,
        instructions: str | None = None,
        model_override: str | None = None,
    ) -> RefinedPromptResult:
        """Regenerate, improve, shorten, or expand an existing prompt."""

    @abstractmethod
    async def optimize_for_platform(
        self,
        *,
        prompt: str,
        target_platform: TargetPlatform,
        aspect_ratio: str | None = None,
        additional_guidance: str | None = None,
        model_override: str | None = None,
    ) -> OptimizedPlatformPromptResult:
        """Adapt a prompt for a specific image-generation platform."""


class DirectGenerationProvider(ABC):
    """Optional adapter contract for platforms supporting direct API image generation."""

    provider_name: str

    @abstractmethod
    def is_configured(self) -> bool:
        """Return True when direct generation credentials are available."""

    @abstractmethod
    async def generate_image(
        self,
        *,
        prompt: str,
        size: str = "1024x1024",
    ) -> GeneratedImageResult:
        """Generate an image directly via the provider API."""
