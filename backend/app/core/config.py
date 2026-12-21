"""Application settings loaded from environment variables."""

from dataclasses import dataclass
from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

NVIDIA_DEFAULT_BASE_URL = "https://integrate.api.nvidia.com/v1"
DEFAULT_NVIDIA_PRIMARY_MODEL = "nvidia/nemotron-3.5-super-vl-120b-a12b"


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
        id=DEFAULT_NVIDIA_PRIMARY_MODEL,
        name="NVIDIA Nemotron 3.5 Super VL 120B",
        provider="NVIDIA NIM",
        tier="Primary",
        description="120B-A12B MoE vision-language model via NVIDIA NIM for visual analysis and structured JSON prompts.",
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

    # AI Provider Settings (NVIDIA NIM only: nvidia/nemotron-3.5-super-vl-120b-a12b)
    nvidia_api_key: str = Field(default="")
    openai_api_key: str = Field(default="")
    openai_base_url: str = Field(default="")
    openai_vision_model: str = Field(default=DEFAULT_NVIDIA_PRIMARY_MODEL)
    openai_text_model: str = Field(default=DEFAULT_NVIDIA_PRIMARY_MODEL)
    enable_model_fallback: bool = Field(default=False)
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
        if self.nvidia_api_key.strip():
            return self.nvidia_api_key.strip()
        return self.openai_api_key.strip()

    @property
    def using_nvidia(self) -> bool:
        return bool(self.active_api_key)

    @property
    def provider_mode(self) -> str:
        if self.is_openai_configured:
            return "nvidia"
        return "unconfigured"

    @property
    def available_vision_models(self) -> tuple[VisionModelSpec, ...]:
        return NVIDIA_VISION_MODELS

    @property
    def resolved_base_url(self) -> str:
        custom = self.openai_base_url.strip()
        if custom and "integrate.api.nvidia.com" in custom.lower():
            return custom
        return NVIDIA_DEFAULT_BASE_URL

    @property
    def resolved_vision_model(self) -> str:
        return DEFAULT_NVIDIA_PRIMARY_MODEL

    @property
    def resolved_text_model(self) -> str:
        return DEFAULT_NVIDIA_PRIMARY_MODEL

    def resolve_model_override(self, _model_override: str | None = None, *, text: bool = False) -> str:
        """Always resolve to nvidia/nemotron-3.5-super-vl-120b-a12b."""
        return self.resolved_text_model if text else self.resolved_vision_model

    @property
    def fallback_model_list(self) -> list[str]:
        return []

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
