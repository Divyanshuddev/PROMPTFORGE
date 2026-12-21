"""Domain exceptions for consistent HTTP error responses."""

from fastapi import status


class PromptForgeError(Exception):
    """Base application error."""

    def __init__(
        self,
        message: str,
        *,
        code: str = "INTERNAL_ERROR",
        status_code: int = status.HTTP_500_INTERNAL_SERVER_ERROR,
        details: dict | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.code = code
        self.status_code = status_code
        self.details = details or {}


class ProviderNotConfiguredError(PromptForgeError):
    """Raised when a required AI provider API key is missing."""

    def __init__(
        self,
        provider: str = "NVIDIA NIM / Google AI Studio / OpenRouter / OpenAI",
        env_var: str = "NVIDIA_API_KEY",
    ) -> None:
        super().__init__(
            message=(
                f"{provider} API key is not configured. Set {env_var} (or GEMINI_API_KEY / OPENROUTER_API_KEY / OPENAI_API_KEY) "
                "in Railway Variables (or backend/.env) and restart the backend server to enable AI analysis."
            ),
            code="API_KEY_MISSING",
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            details={"provider": provider, "env_var": env_var},
        )


class ProviderExecutionError(PromptForgeError):
    """Raised when an upstream AI provider returns an error or times out."""

    def __init__(
        self,
        message: str,
        *,
        code: str = "PROVIDER_ERROR",
        status_code: int = status.HTTP_502_BAD_GATEWAY,
        details: dict | None = None,
    ) -> None:
        super().__init__(message, code=code, status_code=status_code, details=details)


class InvalidImageError(PromptForgeError):
    """Raised when uploaded file validation fails."""

    def __init__(self, message: str, *, code: str = "INVALID_IMAGE") -> None:
        super().__init__(
            message=message,
            code=code,
            status_code=status.HTTP_400_BAD_REQUEST,
        )


class FileTooLargeError(PromptForgeError):
    """Raised when an uploaded image exceeds the configured size limit."""

    def __init__(self, max_mb: int) -> None:
        super().__init__(
            message=f"Uploaded file exceeds the maximum allowed size of {max_mb} MB.",
            code="FILE_TOO_LARGE",
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            details={"max_upload_size_mb": max_mb},
        )


class ResourceNotFoundError(PromptForgeError):
    """Raised when a requested record is not found."""

    def __init__(self, resource: str, item_id: str) -> None:
        super().__init__(
            message=f"{resource} with id '{item_id}' was not found.",
            code="NOT_FOUND",
            status_code=status.HTTP_404_NOT_FOUND,
        )
