"""Application settings loaded from environment variables."""

from dataclasses import dataclass
from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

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

    # AI Provider Settings (supports OpenRouter and OpenAI)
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
        if self.openrouter_api_key.strip():
            return self.openrouter_api_key.strip()
        return self.openai_api_key.strip()

    @property
    def using_openrouter(self) -> bool:
        key = self.active_api_key
        base = self.openai_base_url.strip().lower()
        return (
            bool(self.openrouter_api_key.strip())
            or key.startswith("sk-or-")
            or "openrouter.ai" in base
        )

    @property
    def resolved_base_url(self) -> str | None:
        custom = self.openai_base_url.strip()
        if custom:
            return custom
        if self.using_openrouter:
            return OPENROUTER_DEFAULT_BASE_URL
        return None

    @property
    def resolved_vision_model(self) -> str:
        model = self.openai_vision_model.strip()
        # If user kept legacy gpt-4o default while switching to OpenRouter, route to Gemma 4 31B free
        if self.using_openrouter and (not model or model == "gpt-4o"):
            return DEFAULT_OPENROUTER_PRIMARY_MODEL
        return model or DEFAULT_OPENROUTER_PRIMARY_MODEL

    @property
    def resolved_text_model(self) -> str:
        model = self.openai_text_model.strip()
        if self.using_openrouter and (not model or model == "gpt-4o"):
            return self.resolved_vision_model
        return model or self.resolved_vision_model

    @property
    def fallback_model_list(self) -> list[str]:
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
        return bool(key) and not key.startswith("sk-or-")


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings."""
    return Settings()
