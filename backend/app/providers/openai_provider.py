"""OpenRouter & OpenAI compatible provider for Vision analysis and direct image generation."""

import json
import logging
import re
from typing import Any

from openai import (
    APIConnectionError,
    APIError,
    APITimeoutError,
    AsyncOpenAI,
    AuthenticationError,
    BadRequestError,
    RateLimitError,
    UnprocessableEntityError,
)

from app.core.config import Settings
from app.core.exceptions import ProviderExecutionError, ProviderNotConfiguredError
from app.providers.base import (
    DirectGenerationProvider,
    GeneratedImageResult,
    OptimizedPlatformPromptResult,
    RefinedPromptResult,
    SubjectTransformationResult,
    VisionAnalysisResult,
    VisionProvider,
)
from app.schemas.analysis import PromptAction, StructuredVisualAnalysis
from app.schemas.prompt import TargetPlatform
from app.schemas.transform import (
    StyleStrength,
    SubjectSummary,
    TransformationCustomizations,
    TransformationMode,
)
from app.services.prompt_templates import (
    IMAGE_ANALYSIS_SYSTEM_PROMPT,
    MODE_GUIDANCE,
    PLATFORM_OPTIMIZE_SYSTEM_PROMPT,
    REFINE_ACTION_INSTRUCTIONS,
    STRENGTH_GUIDANCE,
    SUBJECT_TRANSFORMATION_SYSTEM_PROMPT,
)

logger = logging.getLogger(__name__)

_THINK_TAG_RE = re.compile(r"<think>.*?</think>", re.DOTALL | re.IGNORECASE)
_SECRET_RE = re.compile(r"\b(?:sk|nvapi|AIza)[A-Za-z0-9_-]{8,}\b")


def _extract_api_error_info(exc: APIError) -> tuple[int | None, str, str]:
    """Extract sanitized HTTP status, exception type, and message from an OpenAI SDK error."""
    status_code = getattr(exc, "status_code", None)
    err_type = type(exc).__name__
    raw_msg = getattr(exc, "message", None) or str(exc) or ""
    body = getattr(exc, "body", None)
    if isinstance(body, list) and body and isinstance(body[0], dict):
        body = body[0]
    if isinstance(body, dict):
        err_obj = body.get("error")
        if isinstance(err_obj, dict) and err_obj.get("message"):
            raw_msg = str(err_obj["message"])
        elif body.get("message"):
            raw_msg = str(body["message"])
    cleaned = _SECRET_RE.sub("[redacted]", " ".join(raw_msg.split()))
    if len(cleaned) > 300:
        cleaned = cleaned[:297] + "..."
    return status_code, err_type, cleaned


def _parse_json_object(raw_text: str | None) -> dict[str, Any]:
    """Extract and parse a JSON object from model output, tolerating fences or prose."""
    if not raw_text:
        raise ProviderExecutionError("AI provider returned an empty response.")

    cleaned = _THINK_TAG_RE.sub("", raw_text).strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"\s*```$", "", cleaned).strip()

    try:
        parsed = json.loads(cleaned)
    except json.JSONDecodeError:
        start = cleaned.find("{")
        end = cleaned.rfind("}")
        if start == -1 or end == -1 or end <= start:
            raise ProviderExecutionError(
                "AI provider returned malformed JSON output. Please retry."
            ) from None
        try:
            parsed = json.loads(cleaned[start : end + 1])
        except json.JSONDecodeError as exc:
            raise ProviderExecutionError(
                "AI provider returned malformed JSON output. Please retry."
            ) from exc

    if not isinstance(parsed, dict):
        raise ProviderExecutionError("AI provider output must be a JSON object.")
    return parsed


class OpenAIVisionProvider(VisionProvider):
    """Vision provider supporting OpenRouter free/paid models and direct OpenAI models."""

    def __init__(self, settings: Settings, client: AsyncOpenAI | None = None) -> None:
        self._settings = settings
        self._client = client

    @property
    def provider_name(self) -> str:
        if self._settings.using_nvidia:
            return "nvidia"
        if self._settings.using_gemini:
            return "gemini"
        return "openrouter" if self._settings.using_openrouter else "openai"

    @property
    def _supports_model_fallback(self) -> bool:
        return (
            self._settings.using_nvidia
            or self._settings.using_openrouter
            or self._settings.using_gemini
        ) and self._settings.enable_model_fallback and bool(self._settings.fallback_model_list)

    def is_configured(self) -> bool:
        return self._client is not None or self._settings.is_openai_configured

    def _get_client(self) -> AsyncOpenAI:
        if self._client is not None:
            return self._client
        if not self._settings.is_openai_configured:
            if self._settings.using_nvidia:
                env_hint = "NVIDIA_API_KEY"
            elif self._settings.using_gemini:
                env_hint = "GEMINI_API_KEY"
            elif self._settings.using_openrouter:
                env_hint = "OPENROUTER_API_KEY"
            else:
                env_hint = "NVIDIA_API_KEY / GEMINI_API_KEY / OPENROUTER_API_KEY / OPENAI_API_KEY"
            raise ProviderNotConfiguredError(
                provider="NVIDIA NIM / Google AI Studio / OpenRouter / OpenAI",
                env_var=env_hint,
            )

        extra_headers: dict[str, str] = {}
        if self._settings.using_openrouter:
            extra_headers = {
                "HTTP-Referer": self._settings.allowed_origins[0],
                "X-Title": "PromptForge",
            }

        return AsyncOpenAI(
            api_key=self._settings.active_api_key,
            base_url=self._settings.resolved_base_url,
            default_headers=extra_headers or None,
            timeout=self._settings.openai_timeout_seconds,
            max_retries=0 if self._supports_model_fallback else 1,
        )

    def _candidate_models(self, primary_model: str) -> list[str]:
        """Build ordered list of candidate models starting with primary/override."""
        candidates = [primary_model]
        if self._supports_model_fallback:
            extras = [
                self._settings.resolved_vision_model,
                *self._settings.fallback_model_list,
            ]
            if self._settings.using_openrouter:
                extras.append("openrouter/free")
            for m in extras:
                if m not in candidates:
                    candidates.append(m)
        return candidates

    async def _request_model(
        self,
        client: AsyncOpenAI,
        *,
        model: str,
        messages: list[dict[str, Any]],
        max_tokens: int,
    ) -> dict[str, Any]:
        """Call chat.completions with reasoning token budget and safe parameter fallback."""
        base_kwargs: dict[str, Any] = {
            "model": model,
            "messages": messages,
            "temperature": 0.3,
            "max_tokens": max_tokens,
        }
        if self._settings.using_nvidia:
            extra_kwargs: dict[str, Any] = {"extra_body": {"reasoning_budget": 1024}}
        elif self._settings.using_openrouter:
            extra_kwargs = {"extra_body": {"reasoning": {"effort": "low"}}}
        else:
            extra_kwargs = {}

        try:
            response = await client.chat.completions.create(
                **base_kwargs,
                **extra_kwargs,
                response_format={"type": "json_object"},
            )
        except (BadRequestError, UnprocessableEntityError):
            logger.info("Model %s rejected response_format/extra_body; retrying plain JSON prompt.", model)
            try:
                response = await client.chat.completions.create(**base_kwargs, **extra_kwargs)
            except (BadRequestError, UnprocessableEntityError):
                response = await client.chat.completions.create(**base_kwargs)

        msg = response.choices[0].message if response.choices else None
        content = msg.content if msg else None
        if (not content or not content.strip()) and msg and msg.model_extra:
            reasoning_text = msg.model_extra.get("reasoning") or msg.model_extra.get("reasoning_content")
            if isinstance(reasoning_text, str) and "{" in reasoning_text:
                content = reasoning_text
        return _parse_json_object(content)

    async def _create_json_completion(
        self,
        *,
        model: str,
        messages: list[dict[str, Any]],
        max_tokens: int = 4096,
    ) -> tuple[dict[str, Any], str]:
        client = self._get_client()
        candidates = self._candidate_models(model)
        last_error: ProviderExecutionError | None = None
        attempts: list[dict[str, Any]] = []

        for idx, candidate_model in enumerate(candidates):
            has_next = idx < len(candidates) - 1
            try:
                parsed = await self._request_model(
                    client,
                    model=candidate_model,
                    messages=messages,
                    max_tokens=max_tokens,
                )
                return parsed, candidate_model
            except AuthenticationError as exc:
                logger.warning("AI provider authentication failed.")
                raise ProviderExecutionError(
                    "AI provider authentication failed. Verify NVIDIA_API_KEY / GEMINI_API_KEY / OPENROUTER_API_KEY / OPENAI_API_KEY in Railway Variables (or backend/.env).",
                    code="PROVIDER_AUTH_ERROR",
                    status_code=401,
                ) from exc
            except RateLimitError as exc:
                logger.warning("Rate limit on model %s", candidate_model)
                attempts.append({"model": candidate_model, "status": 429, "error": "rate_limit"})
                last_error = ProviderExecutionError(
                    f"Rate limit or quota reached for model '{candidate_model}'. Please wait or select another model.",
                    code="PROVIDER_RATE_LIMIT",
                    status_code=429,
                    details={"attempts": attempts},
                )
                if has_next:
                    continue
                raise last_error from exc
            except APITimeoutError as exc:
                logger.warning("Request timed out on model %s", candidate_model)
                attempts.append({"model": candidate_model, "status": 504, "error": "timeout"})
                last_error = ProviderExecutionError(
                    f"AI request timed out on '{candidate_model}'. Please try again.",
                    code="PROVIDER_TIMEOUT",
                    status_code=504,
                    details={"attempts": attempts},
                )
                if has_next:
                    continue
                raise last_error from exc
            except APIConnectionError as exc:
                logger.warning("Unable to reach AI provider endpoint: %s", type(exc).__name__)
                raise ProviderExecutionError(
                    "Could not connect to AI provider API. Check network connectivity.",
                    code="PROVIDER_CONNECTION_ERROR",
                    status_code=502,
                ) from exc
            except (APIError, ProviderExecutionError) as exc:
                if isinstance(exc, ProviderExecutionError):
                    logger.warning(
                        "Provider execution error on model %s: %s",
                        candidate_model,
                        exc.message,
                    )
                    attempts.append({"model": candidate_model, "status": exc.status_code, "error": exc.message})
                    last_error = exc
                else:
                    upstream_status, err_type, upstream_msg = _extract_api_error_info(exc)
                    logger.warning(
                        "Provider API error on model %s (%s, status=%s): %s",
                        candidate_model,
                        err_type,
                        upstream_status,
                        upstream_msg,
                    )
                    attempts.append(
                        {
                            "model": candidate_model,
                            "status": upstream_status,
                            "error": upstream_msg or err_type,
                        }
                    )
                    detail_suffix = f": {upstream_msg}" if upstream_msg else ""
                    status_hint = f" [HTTP {upstream_status}]" if upstream_status else ""
                    privacy_hint = ""
                    if upstream_status == 404 and "data policy" in upstream_msg.lower():
                        privacy_hint = (
                            " Enable free model endpoints in OpenRouter at "
                            "https://openrouter.ai/settings/privacy."
                        )
                    last_error = ProviderExecutionError(
                        f"AI provider returned an error for '{candidate_model}'{status_hint}{detail_suffix}{privacy_hint}",
                        code="PROVIDER_API_ERROR",
                        status_code=502,
                        details={
                            "model": candidate_model,
                            "upstream_status": upstream_status,
                            "error_type": err_type,
                            "attempts": attempts,
                        },
                    )
                if has_next:
                    continue
                raise last_error from exc

        assert last_error is not None
        raise last_error

    def _image_content_part(self, image_data_url: str) -> dict[str, Any]:
        """Build an OpenAI-compatible image content block (omit detail for NVIDIA/OpenRouter/Gemini)."""
        image_url: dict[str, Any] = {"url": image_data_url}
        if not (
            self._settings.using_nvidia
            or self._settings.using_openrouter
            or self._settings.using_gemini
        ):
            image_url["detail"] = "high"
        return {"type": "image_url", "image_url": image_url}

    async def analyze_image(
        self,
        image_data_url: str,
        *,
        model_override: str | None = None,
    ) -> VisionAnalysisResult:
        requested_model = self._settings.resolve_model_override(model_override)
        payload, actual_model = await self._create_json_completion(
            model=requested_model,
            messages=[
                {"role": "system", "content": IMAGE_ANALYSIS_SYSTEM_PROMPT},
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "text",
                            "text": (
                                "Analyze this reference image and generate a structured breakdown "
                                "plus a faithful image-generation prompt. Respond with valid JSON only."
                            ),
                        },
                        self._image_content_part(image_data_url),
                    ],
                },
            ],
        )

        analysis_raw = payload.get("analysis") or {}
        analysis = StructuredVisualAnalysis.model_validate(analysis_raw)
        prompt = str(payload.get("generated_prompt") or "").strip()
        if not prompt:
            raise ProviderExecutionError("AI provider did not return a generated_prompt.")

        return VisionAnalysisResult(
            analysis=analysis,
            generated_prompt=prompt,
            provider=self.provider_name,
            model=actual_model,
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
        requested_model = self._settings.resolve_model_override(model_override)
        custom_dict = customizations.model_dump(exclude_none=True)
        user_spec = "\n".join(
            [
                MODE_GUIDANCE[mode],
                STRENGTH_GUIDANCE[style_strength],
                f"USER CUSTOMIZATIONS (JSON): {json.dumps(custom_dict)}"
                if custom_dict
                else "USER CUSTOMIZATIONS: None provided.",
                "Image 1 is the Style / Reference Image. Image 2 is the Subject Image. Respond with valid JSON only.",
            ]
        )

        payload, actual_model = await self._create_json_completion(
            model=requested_model,
            max_tokens=4096,
            messages=[
                {"role": "system", "content": SUBJECT_TRANSFORMATION_SYSTEM_PROMPT},
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": user_spec},
                        self._image_content_part(reference_image_data_url),
                        self._image_content_part(subject_image_data_url),
                    ],
                },
            ],
        )

        ref_analysis = StructuredVisualAnalysis.model_validate(
            payload.get("reference_analysis") or {}
        )
        subj_analysis = SubjectSummary.model_validate(payload.get("subject_analysis") or {})
        generated_prompt = str(payload.get("generated_prompt") or "").strip()
        guidance = str(payload.get("identity_preservation_guidance") or "").strip()

        if not generated_prompt:
            raise ProviderExecutionError("AI provider did not return a transformation prompt.")
        if not guidance:
            guidance = (
                "Text prompts capture general traits but cannot deterministically preserve an exact "
                "person or product identity on their own. Upload your Subject Image (Image B) as an "
                "image/character reference in your target image generator for faithful identity preservation."
            )

        return SubjectTransformationResult(
            reference_analysis=ref_analysis,
            subject_analysis=subj_analysis,
            generated_prompt=generated_prompt,
            identity_preservation_guidance=guidance,
            provider=self.provider_name,
            model=actual_model,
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
        requested_model = self._settings.resolve_model_override(model_override, text=True)
        system_msg = (
            "You are PromptForge Prompt Editor. Refine image-generation prompts accurately without "
            "inventing unsupported objects or buzzword spam. Return ONLY JSON: {\"prompt\": \"...\"}."
        )
        context_parts = [
            f"TASK: {REFINE_ACTION_INSTRUCTIONS[action]}",
            f"ORIGINAL PROMPT:\n{prompt}",
        ]
        if analysis is not None:
            context_parts.append(f"GROUNDING VISUAL ANALYSIS:\n{analysis.model_dump_json()}")
        if instructions:
            context_parts.append(f"EXTRA USER INSTRUCTIONS:\n{instructions}")

        payload, actual_model = await self._create_json_completion(
            model=requested_model,
            max_tokens=2048,
            messages=[
                {"role": "system", "content": system_msg},
                {"role": "user", "content": "\n\n".join(context_parts)},
            ],
        )
        refined = str(payload.get("prompt") or "").strip()
        if not refined:
            raise ProviderExecutionError("AI provider returned an empty refined prompt.")
        return RefinedPromptResult(prompt=refined, provider=self.provider_name, model=actual_model)

    async def optimize_for_platform(
        self,
        *,
        prompt: str,
        target_platform: TargetPlatform,
        aspect_ratio: str | None = None,
        additional_guidance: str | None = None,
        model_override: str | None = None,
    ) -> OptimizedPlatformPromptResult:
        requested_model = self._settings.resolve_model_override(model_override, text=True)
        user_lines = [
            f"TARGET PLATFORM: {target_platform.value}",
            f"ASPECT RATIO: {aspect_ratio or 'Not specified'}",
            f"ADDITIONAL GUIDANCE: {additional_guidance or 'None'}",
            f"SOURCE PROMPT:\n{prompt}",
        ]
        payload, actual_model = await self._create_json_completion(
            model=requested_model,
            max_tokens=2048,
            messages=[
                {"role": "system", "content": PLATFORM_OPTIMIZE_SYSTEM_PROMPT},
                {"role": "user", "content": "\n\n".join(user_lines)},
            ],
        )
        optimized = str(payload.get("optimized_prompt") or "").strip()
        negative = payload.get("negative_prompt")
        if not optimized:
            raise ProviderExecutionError("AI provider failed to produce an optimized prompt.")
        return OptimizedPlatformPromptResult(
            optimized_prompt=optimized,
            negative_prompt=str(negative).strip() if negative else None,
            provider=self.provider_name,
            model=actual_model,
        )


class OpenAIImageGenerationAdapter(DirectGenerationProvider):
    """Optional direct image generation adapter via OpenAI Images API (requires direct OpenAI key)."""

    provider_name = "openai"

    def __init__(self, settings: Settings, client: AsyncOpenAI | None = None) -> None:
        self._settings = settings
        self._client = client

    def is_configured(self) -> bool:
        return self._client is not None or self._settings.has_direct_openai_key

    async def generate_image(
        self,
        *,
        prompt: str,
        size: str = "1024x1024",
    ) -> GeneratedImageResult:
        if not self.is_configured():
            raise ProviderNotConfiguredError(
                provider="OpenAI Direct Image Generation",
                env_var="OPENAI_API_KEY",
            )

        client = self._client or AsyncOpenAI(
            api_key=self._settings.openai_api_key.strip(),
            timeout=self._settings.openai_timeout_seconds,
            max_retries=1,
        )
        model = self._settings.openai_image_model
        try:
            response = await client.images.generate(
                model=model,
                prompt=prompt,
                size=size,  # type: ignore[arg-type]
                n=1,
            )
        except AuthenticationError as exc:
            raise ProviderExecutionError(
                "OpenAI authentication failed. Check OPENAI_API_KEY.",
                code="PROVIDER_AUTH_ERROR",
                status_code=401,
            ) from exc
        except RateLimitError as exc:
            raise ProviderExecutionError(
                "OpenAI image generation rate limit or quota exceeded.",
                code="PROVIDER_RATE_LIMIT",
                status_code=429,
            ) from exc
        except APIError as exc:
            raise ProviderExecutionError(
                "OpenAI image generation failed.",
                code="PROVIDER_API_ERROR",
                status_code=502,
            ) from exc

        item = response.data[0]
        if not item.b64_json:
            raise ProviderExecutionError("Image generation did not return base64 image data.")

        return GeneratedImageResult(
            image_base64=f"data:image/png;base64,{item.b64_json}",
            mime_type="image/png",
            revised_prompt=getattr(item, "revised_prompt", None),
            provider=self.provider_name,
            model=model,
        )
