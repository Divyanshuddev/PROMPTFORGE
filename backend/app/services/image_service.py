"""Secure image validation, temporary file lifecycle, and thumbnail generation."""

import base64
import io
import tempfile
from dataclasses import dataclass
from pathlib import Path

from fastapi import UploadFile
from PIL import Image, ImageOps, UnidentifiedImageError

from app.core.exceptions import FileTooLargeError, InvalidImageError
from app.core.security import sanitize_filename
from app.schemas.common import ImageMetadata

ALLOWED_FORMATS: dict[str, str] = {
    "JPEG": "image/jpeg",
    "PNG": "image/png",
    "WEBP": "image/webp",
}

MAX_VISION_DIMENSION = 2048
THUMBNAIL_MAX_DIMENSION = 320


@dataclass
class ProcessedImage:
    """In-memory validated image payload ready for vision AI consumption."""

    metadata: ImageMetadata
    vision_data_url: str
    thumbnail_data_url: str | None


class ImageService:
    """Validates uploaded images by actual content and manages ephemeral temp files."""

    def __init__(self, max_upload_bytes: int, max_upload_mb: int) -> None:
        self.max_upload_bytes = max_upload_bytes
        self.max_upload_mb = max_upload_mb

    async def process_upload(
        self,
        upload: UploadFile,
        *,
        include_thumbnail: bool = False,
    ) -> ProcessedImage:
        """Read, size-check, content-verify, and normalize an uploaded image.

        Uses a temporary directory for safe validation and ensures cleanup on exit.
        """
        safe_name = sanitize_filename(upload.filename)
        chunks: list[bytes] = []
        total_bytes = 0

        while True:
            chunk = await upload.read(1024 * 256)
            if not chunk:
                break
            total_bytes += len(chunk)
            if total_bytes > self.max_upload_bytes:
                raise FileTooLargeError(self.max_upload_mb)
            chunks.append(chunk)

        if total_bytes == 0:
            raise InvalidImageError("Uploaded image file is empty.")

        raw_bytes = b"".join(chunks)

        with tempfile.TemporaryDirectory(prefix="promptforge_") as tmp_dir:
            temp_path = Path(tmp_dir) / safe_name
            temp_path.write_bytes(raw_bytes)
            return self._validate_and_encode(
                temp_path=temp_path,
                safe_name=safe_name,
                file_size=total_bytes,
                include_thumbnail=include_thumbnail,
            )

    def _validate_and_encode(
        self,
        *,
        temp_path: Path,
        safe_name: str,
        file_size: int,
        include_thumbnail: bool,
    ) -> ProcessedImage:
        try:
            with Image.open(temp_path) as probe:
                detected_format = (probe.format or "").upper()
                probe.verify()
        except (UnidentifiedImageError, OSError, SyntaxError) as exc:
            raise InvalidImageError(
                "File content is not a valid supported image. Allowed formats: JPG, JPEG, PNG, WebP."
            ) from exc

        if detected_format not in ALLOWED_FORMATS:
            raise InvalidImageError(
                f"Unsupported image format '{detected_format or 'unknown'}'. "
                "Allowed formats: JPG, JPEG, PNG, WebP."
            )

        mime_type = ALLOWED_FORMATS[detected_format]

        with Image.open(temp_path) as img:
            normalized = ImageOps.exif_transpose(img)
            width, height = normalized.size
            if width <= 0 or height <= 0:
                raise InvalidImageError("Image has invalid dimensions.")

            vision_url = self._encode_for_vision(normalized, detected_format, mime_type)
            thumbnail_url = (
                self._encode_thumbnail(normalized) if include_thumbnail else None
            )

        metadata = ImageMetadata(
            filename=safe_name,
            format=detected_format,
            mime_type=mime_type,
            width=width,
            height=height,
            file_size_bytes=file_size,
            thumbnail_base64=thumbnail_url,
        )
        return ProcessedImage(
            metadata=metadata,
            vision_data_url=vision_url,
            thumbnail_data_url=thumbnail_url,
        )

    def _encode_for_vision(self, img: Image.Image, fmt: str, mime_type: str) -> str:
        working = img.copy()
        if max(working.size) > MAX_VISION_DIMENSION:
            working.thumbnail((MAX_VISION_DIMENSION, MAX_VISION_DIMENSION), Image.Resampling.LANCZOS)

        buf = io.BytesIO()
        if fmt == "JPEG":
            if working.mode not in ("RGB", "L"):
                working = working.convert("RGB")
            working.save(buf, format="JPEG", quality=90, optimize=True)
        elif fmt == "WEBP":
            working.save(buf, format="WEBP", quality=90)
        else:
            working.save(buf, format="PNG", optimize=True)

        encoded = base64.b64encode(buf.getvalue()).decode("ascii")
        return f"data:{mime_type};base64,{encoded}"

    def _encode_thumbnail(self, img: Image.Image) -> str:
        thumb = img.copy()
        thumb.thumbnail((THUMBNAIL_MAX_DIMENSION, THUMBNAIL_MAX_DIMENSION), Image.Resampling.LANCZOS)
        if thumb.mode not in ("RGB", "RGBA"):
            thumb = thumb.convert("RGBA" if "A" in thumb.getbands() else "RGB")
        buf = io.BytesIO()
        thumb.save(buf, format="WEBP", quality=78)
        encoded = base64.b64encode(buf.getvalue()).decode("ascii")
        return f"data:image/webp;base64,{encoded}"
