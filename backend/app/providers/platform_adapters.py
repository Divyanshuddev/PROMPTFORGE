"""Modular target-platform adapters and honest capability registry."""

from dataclasses import dataclass

from app.schemas.prompt import PlatformInfo, TargetPlatform


@dataclass(frozen=True)
class PlatformAdapterSpec:
    """Declarative specification for an image-generation platform."""

    info: PlatformInfo
    default_negative_prompt: str | None = None

    def format_deterministically(
        self,
        *,
        prompt: str,
        aspect_ratio: str | None = None,
        include_subject_reference_note: bool = False,
    ) -> tuple[str, str | None]:
        """Apply safe, accurate deterministic formatting without inventing fake parameters."""
        text = " ".join(prompt.strip().split())

        if self.info.id == TargetPlatform.MIDJOURNEY:
            if aspect_ratio and "--ar" not in text:
                text = f"{text} --ar {aspect_ratio}"
            if include_subject_reference_note:
                text = (
                    f"{text}\n\n[Workflow note: Attach your Subject Image using Midjourney's "
                    "Character Reference (--cref <image_url>) or image prompt UI for identity retention.]"
                )
            return text, None

        if self.info.id == TargetPlatform.STABLE_DIFFUSION:
            if aspect_ratio:
                text = f"{text}, aspect ratio {aspect_ratio}"
            return text, self.default_negative_prompt

        if self.info.id == TargetPlatform.FLUX:
            if aspect_ratio:
                text = f"{text} Framed for a {aspect_ratio} aspect ratio."
            return text, None

        if self.info.id == TargetPlatform.OPENAI:
            if aspect_ratio:
                text = f"{text} Compose for a {aspect_ratio} aspect ratio."
            return text, None

        if aspect_ratio:
            text = f"{text} (Aspect ratio: {aspect_ratio})"
        return text, None


PLATFORM_REGISTRY: dict[TargetPlatform, PlatformAdapterSpec] = {
    TargetPlatform.UNIVERSAL: PlatformAdapterSpec(
        info=PlatformInfo(
            id=TargetPlatform.UNIVERSAL,
            name="Universal (Model-Agnostic)",
            supports_direct_api_generation=False,
            supports_reference_image=True,
            supports_negative_prompt=False,
            instructions=(
                "Clean natural-language prompt readable across modern vision-to-image generators. "
                "Copy and paste into your preferred tool, and configure resolution/seed in that tool's UI."
            ),
            reference_image_guidance=(
                "When preserving a specific person or product, attach your Subject Image as a reference "
                "image in tools that support image conditioning."
            ),
        )
    ),
    TargetPlatform.OPENAI: PlatformAdapterSpec(
        info=PlatformInfo(
            id=TargetPlatform.OPENAI,
            name="OpenAI Image Generation",
            supports_direct_api_generation=True,
            supports_reference_image=True,
            supports_negative_prompt=False,
            instructions=(
                "Uses cohesive natural-language descriptions. OpenAI image models work best with clear "
                "spatial relationships, lighting descriptions, and explicit framing rather than keyword tags. "
                "Copying does not submit automatically; use the optional Direct Generate button if configured."
            ),
            reference_image_guidance=(
                "For identity preservation with gpt-image-1, supply your Subject Image alongside the prompt "
                "using the Images Edit / reference-image input in OpenAI or ChatGPT."
            ),
        )
    ),
    TargetPlatform.MIDJOURNEY: PlatformAdapterSpec(
        info=PlatformInfo(
            id=TargetPlatform.MIDJOURNEY,
            name="Midjourney",
            supports_direct_api_generation=False,
            supports_reference_image=True,
            supports_negative_prompt=False,
            instructions=(
                "Paste into Midjourney Web or Discord `/imagine`. Only validated flags such as `--ar` "
                "(when an aspect ratio is specified) are appended. Midjourney has no official public REST API "
                "here, so copy and paste into Midjourney directly."
            ),
            reference_image_guidance=(
                "For Subject Transformation, attach Image B via Midjourney's Character Reference (`--cref`) "
                "or Omni Reference / Image Prompt slot in the Midjourney composer."
            ),
        )
    ),
    TargetPlatform.STABLE_DIFFUSION: PlatformAdapterSpec(
        info=PlatformInfo(
            id=TargetPlatform.STABLE_DIFFUSION,
            name="Stable Diffusion (SDXL / SD3.5)",
            supports_direct_api_generation=False,
            supports_reference_image=True,
            supports_negative_prompt=True,
            instructions=(
                "Structured into descriptive visual clauses paired with a concise Negative Prompt field "
                "for tools like ComfyUI, Automatic1111, or Forge. Set sampler, CFG, and steps in your UI."
            ),
            reference_image_guidance=(
                "To retain a subject's exact face or product geometry in SDXL/SD3.5, pair this prompt with "
                "IP-Adapter / InstantID / ControlNet using Image B as the conditioning input."
            ),
        ),
        default_negative_prompt=(
            "blurry, out of focus, low contrast, deformed anatomy, extra limbs, distorted hands, "
            "watermark, signature, text artifacts, overexposed highlights"
        ),
    ),
    TargetPlatform.FLUX: PlatformAdapterSpec(
        info=PlatformInfo(
            id=TargetPlatform.FLUX,
            name="FLUX (FLUX.1)",
            supports_direct_api_generation=False,
            supports_reference_image=True,
            supports_negative_prompt=False,
            instructions=(
                "FLUX responds best to plain, structured natural language describing subject, lighting, "
                "surface textures, and camera framing. FLUX does not require negative prompts or quality tags."
            ),
            reference_image_guidance=(
                "For exact subject consistency in FLUX, pair this prompt with FLUX Redux, PuLID, or "
                "FLUX Kontext image-reference conditioning using Image B."
            ),
        )
    ),
    TargetPlatform.OTHER: PlatformAdapterSpec(
        info=PlatformInfo(
            id=TargetPlatform.OTHER,
            name="Other Compatible Generators",
            supports_direct_api_generation=False,
            supports_reference_image=True,
            supports_negative_prompt=False,
            instructions=(
                "Portable descriptive prompt formatted without platform-specific syntax. Copy and paste into "
                "Ideogram, Leonardo, Imagen, Firefly, or any compatible generator."
            ),
            reference_image_guidance=(
                "Attach Image B as a subject/character/style reference if your chosen generator offers "
                "image-guided synthesis."
            ),
        )
    ),
}


def get_platform_spec(platform: TargetPlatform) -> PlatformAdapterSpec:
    """Return adapter specification for a target platform."""
    return PLATFORM_REGISTRY[platform]


def list_platforms() -> list[PlatformInfo]:
    """Return all registered target platforms and their capabilities."""
    return [spec.info for spec in PLATFORM_REGISTRY.values()]
