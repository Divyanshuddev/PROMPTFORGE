"""Automated API tests for PromptForge backend."""

from fastapi.testclient import TestClient

from tests.conftest import make_test_image_bytes


def test_health_endpoint(client: TestClient) -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["database"] == "connected"
    assert data["ai_configured"] is True
    assert "max_upload_size_mb" in data


def test_health_reports_missing_api_key(unconfigured_client: TestClient) -> None:
    response = unconfigured_client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["ai_configured"] is False


def test_analyze_rejects_unsupported_and_corrupted_files(client: TestClient) -> None:
    # Fake PNG extension containing plain text bytes
    resp = client.post(
        "/api/analyze",
        files={"image": ("fake.png", b"not actually a png", "image/png")},
    )
    assert resp.status_code == 400
    assert resp.json()["code"] == "INVALID_IMAGE"

    # Disallowed image format (GIF)
    gif_bytes = make_test_image_bytes(fmt="GIF")
    resp_gif = client.post(
        "/api/analyze",
        files={"image": ("anim.gif", gif_bytes, "image/gif")},
    )
    assert resp_gif.status_code == 400
    assert resp_gif.json()["code"] == "INVALID_IMAGE"


def test_analyze_rejects_oversized_upload(client: TestClient) -> None:
    # Fixture configures max_upload_size_mb = 1
    oversized = b"0" * (1024 * 1024 + 128)
    resp = client.post(
        "/api/analyze",
        files={"image": ("huge.png", oversized, "image/png")},
    )
    assert resp.status_code == 413
    assert resp.json()["code"] == "FILE_TOO_LARGE"


def test_analyze_missing_api_key_returns_503(unconfigured_client: TestClient) -> None:
    png_bytes = make_test_image_bytes(fmt="PNG")
    resp = unconfigured_client.post(
        "/api/analyze",
        files={"image": ("sample.png", png_bytes, "image/png")},
    )
    assert resp.status_code == 503
    body = resp.json()
    assert body["code"] == "API_KEY_MISSING"
    assert "OPENAI_API_KEY" in body["message"]


def test_analyze_image_success_and_history_recording(client: TestClient) -> None:
    webp_bytes = make_test_image_bytes(fmt="WEBP", size=(120, 80))
    resp = client.post(
        "/api/analyze",
        files={"image": ("studio_cup.webp", webp_bytes, "image/webp")},
        data={"save_thumbnail": "true"},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["image"]["filename"] == "studio_cup.webp"
    assert body["image"]["width"] == 120
    assert body["image"]["height"] == 80
    assert body["image"]["thumbnail_base64"].startswith("data:image/webp;base64,")
    assert body["analysis"]["lighting"]
    assert body["analysis"]["visible_facts"]
    assert body["generated_prompt"]

    # Confirm history endpoint reflects record
    history_resp = client.get("/api/history")
    assert history_resp.status_code == 200
    history_data = history_resp.json()
    assert history_data["total"] == 1
    assert history_data["items"][0]["id"] == body["history_id"]


def test_refine_prompt_endpoint(client: TestClient) -> None:
    resp = client.post(
        "/api/analyze/refine",
        json={
            "prompt": "A moody portrait in neon light",
            "action": "shorten",
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["action"] == "shorten"
    assert "[shorten]" in data["prompt"]


def test_subject_transformation_endpoint(client: TestClient) -> None:
    ref_bytes = make_test_image_bytes(fmt="JPEG", size=(100, 100))
    subj_bytes = make_test_image_bytes(fmt="PNG", size=(90, 90))

    resp = client.post(
        "/api/transform",
        files={
            "reference_image": ("cinematic_ref.jpg", ref_bytes, "image/jpeg"),
            "subject_image": ("my_subject.png", subj_bytes, "image/png"),
        },
        data={
            "mode": "preserve_subject_transfer_style",
            "style_strength": "strong",
            "aspect_ratio": "16:9",
            "lighting_preferences": "Rim light from right",
            "save_thumbnails": "false",
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["mode"] == "preserve_subject_transfer_style"
    assert body["style_strength"] == "strong"
    assert body["requires_subject_image_reference"] is True
    assert "Image B" in body["identity_preservation_guidance"]
    assert "16:9" in body["generated_prompt"]
    # Privacy check: save_thumbnails=false means no stored thumbnails
    assert body["reference_image"]["thumbnail_base64"] is None
    assert body["subject_image"]["thumbnail_base64"] is None


def test_prompt_optimization_ai_and_deterministic_fallback(
    client: TestClient, unconfigured_client: TestClient
) -> None:
    # With AI configured
    res_ai = client.post(
        "/api/prompts/optimize",
        json={
            "prompt": "Minimalist glass bottle on travertine stone",
            "target_platform": "midjourney",
            "aspect_ratio": "4:5",
        },
    )
    assert res_ai.status_code == 200
    data_ai = res_ai.json()
    assert data_ai["used_ai_optimization"] is True
    assert "--ar 4:5" in data_ai["optimized_prompt"]

    # Without AI configured: falls back transparently to deterministic formatter
    res_det = unconfigured_client.post(
        "/api/prompts/optimize",
        json={
            "prompt": "Minimalist glass bottle on travertine stone",
            "target_platform": "stable_diffusion",
            "aspect_ratio": "1:1",
        },
    )
    assert res_det.status_code == 200
    data_det = res_det.json()
    assert data_det["used_ai_optimization"] is False
    assert data_det["negative_prompt"] is not None


def test_prompt_library_crud_search_and_delete(client: TestClient) -> None:
    create_resp = client.post(
        "/api/prompts",
        json={
            "title": "Neon Noir Portrait",
            "prompt_text": "Close-up portrait under rain-slicked cyan neon sign",
            "category": "Portrait",
            "tags": ["neon", "cinematic", "portrait"],
            "target_platform": "flux",
        },
    )
    assert create_resp.status_code == 201
    created = create_resp.json()
    prompt_id = created["id"]

    # Search and filter
    list_resp = client.get("/api/prompts", params={"search": "Neon", "category": "Portrait"})
    assert list_resp.status_code == 200
    listed = list_resp.json()
    assert listed["total"] == 1
    assert listed["items"][0]["id"] == prompt_id

    # Update
    update_resp = client.put(
        f"/api/prompts/{prompt_id}",
        json={"title": "Neon Noir Portrait v2", "tags": ["neon", "updated"]},
    )
    assert update_resp.status_code == 200
    assert update_resp.json()["title"] == "Neon Noir Portrait v2"
    assert update_resp.json()["tags"] == ["neon", "updated"]

    # Stats check
    stats = client.get("/api/history/stats").json()
    assert stats["saved_prompts_count"] == 1

    # Delete
    del_resp = client.delete(f"/api/prompts/{prompt_id}")
    assert del_resp.status_code == 204
    after = client.get("/api/prompts").json()
    assert after["total"] == 0


def test_openrouter_auto_detection_and_three_models(client: TestClient) -> None:
    from app.core.config import Settings
    from app.providers.openai_provider import _parse_json_object

    # Health exposes the configured OpenRouter vision models
    health = client.get("/api/health").json()
    model_ids = [m["id"] for m in health["available_models"]]
    assert model_ids == [
        "nvidia/nemotron-3.5-super-vl:free",
        "google/gemma-4-31b-it:free",
        "google/gemma-4-26b-a4b-it:free",
        "openrouter/free",
    ]

    # Auto-detect OpenRouter when sk-or- key is placed in OPENAI_API_KEY
    or_settings = Settings(
        _env_file=None,
        openrouter_api_key="",
        openai_api_key="sk-or-v1-test123456",
        openai_vision_model="gpt-4o",
    )
    assert or_settings.using_openrouter is True
    assert or_settings.resolved_base_url == "https://openrouter.ai/api/v1"
    assert or_settings.resolved_vision_model == "nvidia/nemotron-3.5-super-vl:free"
    assert or_settings.has_direct_openai_key is False

    # JSON parser strips <think> tags and code fences
    parsed = _parse_json_object('<think>reasoning</think>\n```json\n{"prompt": "clean"}\n```')
    assert parsed == {"prompt": "clean"}

    # Model override propagates on /api/analyze
    png_bytes = make_test_image_bytes(fmt="PNG")
    res = client.post(
        "/api/analyze",
        files={"image": ("test.png", png_bytes, "image/png")},
        data={"model": "nvidia/nemotron-3.5-super-vl:free"},
    )
    assert res.status_code == 200
    assert res.json()["model"] == "nvidia/nemotron-3.5-super-vl:free"


def test_postgres_database_url_normalization() -> None:
    from app.core.config import Settings

    s1 = Settings(_env_file=None, database_url="postgres://user:pw@host:5432/railway")
    assert s1.resolved_database_url == "postgresql+psycopg://user:pw@host:5432/railway"

    s2 = Settings(_env_file=None, database_url="postgresql://user:pw@host:5432/railway")
    assert s2.resolved_database_url == "postgresql+psycopg://user:pw@host:5432/railway"

    s3 = Settings(_env_file=None, database_url="sqlite:///./promptforge.db")
    assert s3.resolved_database_url == "sqlite:///./promptforge.db"


def test_cors_allows_vercel_frontend_and_normalizes_origins(client: TestClient) -> None:
    from app.core.config import Settings

    allowed_origin = "https://frontend-git-main-divyanshu-sharmas-projects-df5f9ae9.vercel.app"

    # Trailing slashes and missing schemes are normalized safely
    s = Settings(
        _env_file=None,
        frontend_url=f"{allowed_origin}/, localhost:3000/, http://127.0.0.1:3000/",
    )
    assert s.allowed_origins == [
        allowed_origin,
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]

    # Actual GET and OPTIONS preflight requests include Access-Control-Allow-Origin
    get_resp = client.get("/api/health", headers={"Origin": allowed_origin})
    assert get_resp.status_code == 200
    assert get_resp.headers.get("access-control-allow-origin") == allowed_origin

    preflight_resp = client.options(
        "/api/history",
        headers={
            "Origin": allowed_origin,
            "Access-Control-Request-Method": "GET",
        },
    )
    assert preflight_resp.status_code == 200
    assert preflight_resp.headers.get("access-control-allow-origin") == allowed_origin

    # Unrelated origins remain disallowed
    blocked_resp = client.options(
        "/api/history",
        headers={
            "Origin": "https://evil.example.com",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert blocked_resp.status_code == 400
    assert "access-control-allow-origin" not in blocked_resp.headers


def test_gemini_auto_detection_and_override_routing() -> None:
    from app.core.config import Settings

    # Dedicated GEMINI_API_KEY takes priority over OpenRouter and ignores OpenRouter model IDs
    s = Settings(
        _env_file=None,
        gemini_api_key="AIzaSyTestKey123456",
        openrouter_api_key="sk-or-v1-stale",
        openai_base_url="https://openrouter.ai/api/v1",
        openai_vision_model="nvidia/nemotron-3.5-super-vl:free",
        openai_text_model="nvidia/nemotron-3.5-super-vl:free",
    )
    assert s.using_gemini is True
    assert s.using_openrouter is False
    assert s.provider_mode == "gemini"
    assert s.resolved_base_url == "https://generativelanguage.googleapis.com/v1beta/openai/"
    assert s.resolved_vision_model == "gemini-3-flash-preview"
    assert s.resolved_text_model == "gemini-3-flash-preview"
    assert s.fallback_model_list == [
        "gemini-3.8-flash",
        "gemini-3.6-flash",
        "gemini-flash-latest",
    ]
    assert s.has_direct_openai_key is False
    assert [m.id for m in s.available_vision_models] == [
        "gemini-3-flash-preview",
        "gemini-3.8-flash",
        "gemini-3.6-flash",
    ]
    assert s.resolve_model_override("nvidia/nemotron-3.5-super-vl:free") == "gemini-3-flash-preview"
    assert s.resolve_model_override("gemini-2.5-flash") == "gemini-3-flash-preview"
    assert s.resolve_model_override("gemini-3.8-flash") == "gemini-3.8-flash"

    # AIza key placed in OPENAI_API_KEY also auto-detects Google AI Studio
    s2 = Settings(
        _env_file=None,
        gemini_api_key="",
        openrouter_api_key="",
        openai_api_key="AIzaSyInOpenAIVar",
        openai_vision_model="gpt-4o",
    )
    assert s2.using_gemini is True
    assert s2.provider_mode == "gemini"
    assert s2.resolved_vision_model == "gemini-3-flash-preview"
    assert s2.has_direct_openai_key is False


def test_nvidia_nim_auto_detection_and_override_routing() -> None:
    from app.core.config import Settings

    # Dedicated NVIDIA_API_KEY takes priority over stale Gemini/OpenRouter settings
    s = Settings(
        _env_file=None,
        nvidia_api_key="nvapi-test-key-123456",
        gemini_api_key="AIzaSyStaleKey",
        openrouter_api_key="sk-or-v1-stale",
        openai_base_url="https://generativelanguage.googleapis.com/v1beta/openai/",
        openai_vision_model="gemini-3-flash-preview",
        openai_text_model="nvidia/nemotron-3.5-super-vl:free",
    )
    assert s.using_nvidia is True
    assert s.using_gemini is False
    assert s.using_openrouter is False
    assert s.provider_mode == "nvidia"
    assert s.resolved_base_url == "https://integrate.api.nvidia.com/v1"
    assert s.resolved_vision_model == "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning"
    assert s.resolved_text_model == "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning"
    assert s.fallback_model_list == []
    assert s.has_direct_openai_key is False
    assert [m.id for m in s.available_vision_models] == [
        "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
    ]
    assert (
        s.resolve_model_override("gemini-3-flash-preview")
        == "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning"
    )
    assert (
        s.resolve_model_override("nvidia/nemotron-3.5-super-vl:free")
        == "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning"
    )
    assert (
        s.resolve_model_override("nvidia/nemotron-3-nano-omni-30b-a3b-reasoning")
        == "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning"
    )

    # nvapi- key placed in OPENAI_API_KEY also auto-detects NVIDIA NIM
    s2 = Settings(
        _env_file=None,
        nvidia_api_key="",
        gemini_api_key="",
        openrouter_api_key="",
        openai_api_key="nvapi-in-openai-var",
        openai_vision_model="gpt-4o",
    )
    assert s2.using_nvidia is True
    assert s2.provider_mode == "nvidia"
    assert s2.resolved_base_url == "https://integrate.api.nvidia.com/v1"
    assert s2.resolved_vision_model == "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning"
    assert s2.has_direct_openai_key is False


