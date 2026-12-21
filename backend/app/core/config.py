"""Application settings loaded from environment variables."""

from dataclasses import dataclass
from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

NVIDIA_DEFAULT_BASE_URL = "https://integrate.api.nvidia.com/v1"
DEFAULT_NVIDIA_PRIMARY_MODEL = "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning"
DEFAULT_NVIDIA_FALLBACK_MODELS: tuple[str, ...] = ()

GEMINI_DEFAULT_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai/"
DEFAULT_GEMINI_PRIMARY_MODEL = "gemini-3-flash-preview"
DEFAULT_GEMINI_FALLBACK_MODELS = (
    "gemini-3.8-flash",
    "gemini-3.6-flash",
    "gemini-flash-latest",
)

OPENROUTER_DEFAULT_BASE_URL = "https://openrouter.ai/api/v1"
DEFAULT_OPENROUTER_PRIMARY_MODEL = "nvidia/nemotron-3.5-super-vl:free"
DEFAULT_OPENROUTER_FALLBACK_MODELS = (
    "google/gemma-4-31b-it:free",
    "google/gemma-4-26b-a4b-it:free",
    "openrouter/free",
)


@dataclass(frozen=True)
class VisionModelSpec:
    """Metadata describing a supported vision-capable model."""

    id: str
    name: str
    provider: str
    tier: str
    description: str


NVIDIA_VISION_MODELS: tuple[VisionModelSpec, ...] = (
    VisionModelSpec(
        id="nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
        name="NVIDIA Nemotron 3 Nano Omni 30B",
        provider="NVIDIA NIM",
        tier="Recommended",
        description="Omni-modal 30B-A3B MoE reasoning model for detailed visual analysis and structured JSON prompts.",
    ),
)

GEMINI_VISION_MODELS: tuple[VisionModelSpec, ...] = (
    VisionModelSpec(
        id="gemini-3-flash-preview",
        name="Google Gemini 3 Flash Preview",
        provider="Google AI Studio (Free Tier)",
        tier="Recommended",
        description="Verified working multimodal vision model with fast response times and structured JSON output.",
    ),
    VisionModelSpec(
        id="gemini-3.8-flash",
        name="Google Gemini 3.8 Flash",
        provider="Google AI Studio (Free Tier)",
        tier="Fallback",
        description="Flash-series multimodal model (auto-fallback if temporarily unavailable).",
    ),
    VisionModelSpec(
        id="gemini-3.6-flash",
        name="Google Gemini 3.6 Flash",
        provider="Google AI Studio (Free Tier)",
        tier="Fallback",
        description="Secondary Flash-series fallback model.",
    ),
)

OPENROUTER_VISION_MODELS: tuple[VisionModelSpec, ...] = (
    VisionModelSpec(
        id="nvidia/nemotron-3.5-super-vl:free",
        name="NVIDIA Nemotron 3.5 Super VL",
        provider="OpenRouter (Free)",
        tier="Recommended",
        description="Large MoE vision-language model — reliable availability, OCR & structured breakdown.",
    ),
    VisionModelSpec(
        id="google/gemma-4-31b-it:free",
        name="Google Gemma 4 31B",
        provider="OpenRouter (Free)",
        tier="High Detail",
        description="Dense 31B vision model — rich visual nuance (may hit upstream 429 during peak hours).",
    ),
    VisionModelSpec(
        id="google/gemma-4-26b-a4b-it:free",
        name="Google Gemma 4 26B MoE",
        provider="OpenRouter (Free)",
        tier="Fast MoE",
        description="Lightweight MoE vision model — fast turnaround with low latency.",
    ),
    VisionModelSpec(
        id="openrouter/free",
        name="OpenRouter Free Auto-Router",
        provider="OpenRouter (Auto)",
        tier="Auto-Fallback",
        description="Automatically selects any online free vision model when specific endpoints are busy.",
    ),
)


class Settings(BaseSettings):
    """Centralized configuration for the PromptForge backend."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_name: str = "PromptForge API"
    app_version: str = "1.0.0"
    app_env: str = Field(default="development")
    log_level: str = Field(default="INFO")

    # AI Provider Settings (supports NVIDIA NIM, Google AI Studio Gemini, OpenRouter, and OpenAI)
    nvidia_api_key: str = Field(default="")
    nvidia_fallback_models: str = Field(default=",".join(DEFAULT_NVIDIA_FALLBACK_MODELS))
    gemini_api_key: str = Field(default="")
    gemini_fallback_models: str = Field(
        default=",".join(DEFAULT_GEMINI_FALLBACK_MODELS)
    )
    openrouter_api_key: str = Field(default="")
    openai_api_key: str = Field(default="")
    openai_base_url: str = Field(default="")
    openai_vision_model: str = Field(default=DEFAULT_OPENROUTER_PRIMARY_MODEL)
    openai_text_model: str = Field(default=DEFAULT_OPENROUTER_PRIMARY_MODEL)
    openrouter_fallback_models: str = Field(
        default=",".join(DEFAULT_OPENROUTER_FALLBACK_MODELS)
    )
    enable_model_fallback: bool = Field(default=True)
    openai_image_model: str = Field(default="gpt-image-1")
    openai_timeout_seconds: float = Field(default=90.0, gt=0)

    # Database
    database_url: str = Field(default="sqlite:///./promptforge.db")

    # Security & Uploads
    max_upload_size_mb: int = Field(default=10, ge=1, le=50)
    frontend_url: str = Field(
        default="http://localhost:3000,https://frontend-git-main-divyanshu-sharmas-projects-df5f9ae9.vercel.app"
    )
    frontend_origin_regex: str = Field(
        default=r"^https://frontend-.*-divyanshu-sharmas-projects-df5f9ae9\.vercel\.app$"
    )
    rate_limit_requests_per_minute: int = Field(default=30, ge=1, le=1000)

    @property
    def resolved_database_url(self) -> str:
        """Normalize Postgres URLs from Railway/cloud hosts to use psycopg v3."""
        url = self.database_url.strip()
        if url.startswith("postgres://"):
            return "postgresql+psycopg://" + url[len("postgres://") :]
        if url.startswith("postgresql://"):
            return "postgresql+psycopg://" + url[len("postgresql://") :]
        return url

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_size_mb * 1024 * 1024

    @property
    def allowed_origins(self) -> list[str]:
        origins: list[str] = []
        for raw in self.frontend_url.split(","):
            origin = raw.strip().rstrip("/")
            if not origin:
                continue
            if origin != "*" and not origin.startswith(("http://", "https://")):
                scheme = "http://" if origin.startswith(("localhost", "127.0.0.1")) else "https://"
                origin = f"{scheme}{origin}"
            origins.append(origin)
        return origins or ["http://localhost:3000"]

    @property
    def active_api_key(self) -> str:
        if self.nvidia_api_key.strip():
            return self.nvidia_api_key.strip()
        if self.gemini_api_key.strip():
            return self.gemini_api_key.strip()
        if self.openrouter_api_key.strip():
            return self.openrouter_api_key.strip()
        return self.openai_api_key.strip()

    @property
    def using_nvidia(self) -> bool:
        key = self.active_api_key
        base = self.openai_base_url.strip().lower()
        return (
            bool(self.nvidia_api_key.strip())
            or key.startswith("nvapi-")
            or "integrate.api.nvidia.com" in base
        )

    @property
    def using_gemini(self) -> bool:
        if self.using_nvidia:
            return False
        key = self.active_api_key
        base = self.openai_base_url.strip().lower()
        return (
            bool(self.gemini_api_key.strip())
            or key.startswith("AIza")
            or "generativelanguage.googleapis.com" in base
        )

    @property
    def using_openrouter(self) -> bool:
        if self.using_nvidia or self.using_gemini:
            return False
        key = self.active_api_key
        base = self.openai_base_url.strip().lower()
        return (
            bool(self.openrouter_api_key.strip())
            or key.startswith("sk-or-")
            or "openrouter.ai" in base
        )

    @property
    def provider_mode(self) -> str:
        if self.using_nvidia:
            return "nvidia"
        if self.using_gemini:
            return "gemini"
        if self.using_openrouter:
            return "openrouter"
        if self.is_openai_configured:
            return "openai"
        return "unconfigured"

    @property
    def available_vision_models(self) -> tuple[VisionModelSpec, ...]:
        if self.using_nvidia:
            return NVIDIA_VISION_MODELS
        if self.using_gemini:
            return GEMINI_VISION_MODELS
        return OPENROUTER_VISION_MODELS

    @property
    def resolved_base_url(self) -> str | None:
        custom = self.openai_base_url.strip()
        custom_lower = custom.lower()
        if self.using_nvidia and (
            not custom
            or "openrouter.ai" in custom_lower
            or "generativelanguage.googleapis.com" in custom_lower
        ):
            return NVIDIA_DEFAULT_BASE_URL
        if self.using_gemini and (
            not custom
            or "openrouter.ai" in custom_lower
            or "integrate.api.nvidia.com" in custom_lower
        ):
            return GEMINI_DEFAULT_BASE_URL
        if custom:
            return custom
        if self.using_openrouter:
            return OPENROUTER_DEFAULT_BASE_URL
        return None

    @staticmethod
    def _is_openrouter_model_id(model: str) -> bool:
        lower = model.lower()
        return ":free" in lower or lower.startswith("openrouter/") or "/" in lower

    @staticmethod
    def _is_non_nvidia_model_id(model: str) -> bool:
        lower = model.strip().lower()
        return (
            lower == "gpt-4o"
            or lower.startswith("gemini-")
            or ":free" in lower
            or lower.startswith("openrouter/")
        )

    @staticmethod
    def _is_retired_gemini_model_id(model: str) -> bool:
        return model.strip().lower() in {
            "gemini-2.5-flash",
            "gemini-2.5-flash-lite",
            "gemini-3.8-pro",
        }

    @property
    def resolved_vision_model(self) -> str:
        model = self.openai_vision_model.strip()
        if self.using_nvidia and (not model or self._is_non_nvidia_model_id(model)):
            return DEFAULT_NVIDIA_PRIMARY_MODEL
        if self.using_gemini and (
            not model
            or model == "gpt-4o"
            or self._is_openrouter_model_id(model)
            or self._is_retired_gemini_model_id(model)
        ):
            return DEFAULT_GEMINI_PRIMARY_MODEL
        # If user kept legacy gpt-4o default while switching to OpenRouter, route to primary free model
        if self.using_openrouter and (not model or model == "gpt-4o"):
            return DEFAULT_OPENROUTER_PRIMARY_MODEL
        return model or DEFAULT_OPENROUTER_PRIMARY_MODEL

    @property
    def resolved_text_model(self) -> str:
        model = self.openai_text_model.strip()
        if self.using_nvidia and (not model or self._is_non_nvidia_model_id(model)):
            return self.resolved_vision_model
        if self.using_gemini and (
            not model
            or model == "gpt-4o"
            or self._is_openrouter_model_id(model)
            or self._is_retired_gemini_model_id(model)
        ):
            return self.resolved_vision_model
        if self.using_openrouter and (not model or model == "gpt-4o"):
            return self.resolved_vision_model
        return model or self.resolved_vision_model

    def resolve_model_override(self, model_override: str | None, *, text: bool = False) -> str:
        """Ignore stale provider-mismatched or retired model overrides (e.g., cached IDs)."""
        candidate = (model_override or "").strip()
        if candidate:
            if self.using_nvidia and self._is_non_nvidia_model_id(candidate):
                return self.resolved_text_model if text else self.resolved_vision_model
            if self.using_gemini and (
                self._is_openrouter_model_id(candidate)
                or self._is_retired_gemini_model_id(candidate)
            ):
                return self.resolved_text_model if text else self.resolved_vision_model
            if self.using_openrouter and (
                candidate.startswith("gemini-")
                or candidate == DEFAULT_NVIDIA_PRIMARY_MODEL
            ):
                return self.resolved_text_model if text else self.resolved_vision_model
            return candidate
        return self.resolved_text_model if text else self.resolved_vision_model

    @property
    def fallback_model_list(self) -> list[str]:
        if self.using_nvidia:
            raw = [m.strip() for m in self.nvidia_fallback_models.split(",") if m.strip()]
            primary = self.resolved_vision_model
            return [m for m in raw if m != primary]
        if self.using_gemini:
            raw = [m.strip() for m in self.gemini_fallback_models.split(",") if m.strip()]
            primary = self.resolved_vision_model
            return [m for m in raw if m != primary]
        raw = [m.strip() for m in self.openrouter_fallback_models.split(",") if m.strip()]
        primary = self.resolved_vision_model
        out = [m for m in raw if m != primary]
        if self.using_openrouter and "openrouter/free" not in out and primary != "openrouter/free":
            out.append("openrouter/free")
        return out

    @property
    def is_openai_configured(self) -> bool:
        return bool(self.active_api_key)

    @property
    def has_direct_openai_key(self) -> bool:
        key = self.openai_api_key.strip()
        if not key or key.startswith(("sk-or-", "AIza", "nvapi-")):
            return False
        if self.using_nvidia or self.using_gemini or self.using_openrouter:
            return False
        return True


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings."""
    return Settings()
