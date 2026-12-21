"""Application settings loaded from environment variables."""

from dataclasses import dataclass
from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

GEMINI_DEFAULT_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai/"
DEFAULT_GEMINI_PRIMARY_MODEL = "gemini-3-flash-preview"
DEFAULT_GEMINI_FALLBACK_MODELS = (
    "gemini-3.8-flash",
    "gemini-3.6-flash",
)


@dataclass(frozen=True)
class VisionModelSpec:
    """Metadata describing a supported vision-capable model."""

    id: str
    name: str
    provider: str
    tier: str
    description: str


GEMINI_VISION_MODELS: tuple[VisionModelSpec, ...] = (
    VisionModelSpec(
        id="gemini-3-flash-preview",
        name="Google Gemini 3 Flash Preview",
        provider="Google AI Studio",
        tier="Recommended",
        description="Verified working multimodal vision model with fast response times and structured JSON output.",
    ),
    VisionModelSpec(
        id="gemini-3.8-flash",
        name="Google Gemini 3.8 Flash",
        provider="Google AI Studio",
        tier="Fallback",
        description="Secondary Flash-series multimodal model used automatically if primary hits a temporary error.",
    ),
    VisionModelSpec(
        id="gemini-3.6-flash",
        name="Google Gemini 3.6 Flash",
        provider="Google AI Studio",
        tier="Fallback",
        description="Additional Flash-series multimodal fallback model.",
    ),
)

_ALLOWED_GEMINI_MODEL_IDS = {m.id for m in GEMINI_VISION_MODELS}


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

    # AI Provider Settings (Google AI Studio / Gemini)
    gemini_api_key: str = Field(default="")
    gemini_fallback_models: str = Field(default=",".join(DEFAULT_GEMINI_FALLBACK_MODELS))
    openai_api_key: str = Field(default="")
    openai_base_url: str = Field(default="")
    openai_vision_model: str = Field(default=DEFAULT_GEMINI_PRIMARY_MODEL)
    openai_text_model: str = Field(default=DEFAULT_GEMINI_PRIMARY_MODEL)
    enable_model_fallback: bool = Field(default=True)
    openai_image_model: str = Field(default="gpt-image-1")
    openai_timeout_seconds: float = Field(default=90.0, gt=0)

    # Database
    database_url: str = Field(default="sqlite:///./promptforge.db")

    # Security & Uploads
    max_upload_size_mb: int = Field(default=10, ge=1, le=50)
    frontend_url: str = Field(
        default=(
            "http://localhost:3000,"
            "https://frontend-omega-azure-nagczyobfd.vercel.app,"
            "https://frontend-git-main-divyanshu-sharmas-projects-df5f9ae9.vercel.app"
        )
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
        if self.gemini_api_key.strip():
            return self.gemini_api_key.strip()
        return self.openai_api_key.strip()

    @property
    def using_gemini(self) -> bool:
        return bool(self.active_api_key)

    @property
    def provider_mode(self) -> str:
        if self.is_openai_configured:
            return "gemini"
        return "unconfigured"

    @property
    def available_vision_models(self) -> tuple[VisionModelSpec, ...]:
        return GEMINI_VISION_MODELS

    @property
    def resolved_base_url(self) -> str:
        custom = self.openai_base_url.strip()
        if custom and "generativelanguage.googleapis.com" in custom.lower():
            return custom
        return GEMINI_DEFAULT_BASE_URL

    @property
    def resolved_vision_model(self) -> str:
        model = self.openai_vision_model.strip()
        if model in _ALLOWED_GEMINI_MODEL_IDS:
            return model
        return DEFAULT_GEMINI_PRIMARY_MODEL

    @property
    def resolved_text_model(self) -> str:
        model = self.openai_text_model.strip()
        if model in _ALLOWED_GEMINI_MODEL_IDS:
            return model
        return self.resolved_vision_model

    def resolve_model_override(self, model_override: str | None = None, *, text: bool = False) -> str:
        """Accept supported Gemini models and redirect stale/legacy IDs to gemini-3-flash-preview."""
        candidate = (model_override or "").strip()
        if candidate in _ALLOWED_GEMINI_MODEL_IDS:
            return candidate
        return self.resolved_text_model if text else self.resolved_vision_model

    @property
    def fallback_model_list(self) -> list[str]:
        raw = [m.strip() for m in self.gemini_fallback_models.split(",") if m.strip()]
        primary = self.resolved_vision_model
        return [m for m in raw if m in _ALLOWED_GEMINI_MODEL_IDS and m != primary]

    @property
    def is_openai_configured(self) -> bool:
        return bool(self.active_api_key)

    @property
    def has_direct_openai_key(self) -> bool:
        return False


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings."""
    return Settings()
