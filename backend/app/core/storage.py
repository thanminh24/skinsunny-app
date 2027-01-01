from __future__ import annotations

import mimetypes
import re
import shutil
from pathlib import Path
from uuid import uuid4

from fastapi import HTTPException, UploadFile, status

from app.core.config import settings

ALLOWED_IMAGE_TYPES = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
}


# Magic byte signatures for allowed image formats
def _is_valid_image_bytes(data: bytes) -> bool:
    if len(data) < 12:
        return False
    if data[:3] == b'\xff\xd8\xff':  # JPEG
        return True
    if data[:8] == b'\x89PNG\r\n\x1a\n':  # PNG
        return True
    if data[:4] == b'RIFF' and data[8:12] == b'WEBP':  # WEBP (not generic RIFF)
        return True
    return False


def _safe_segment(value: str) -> str:
    cleaned = re.sub(r'[^a-zA-Z0-9_-]+', '-', value).strip('-')
    return cleaned or 'default'


async def save_upload(file: UploadFile, category: str, owner_id: str) -> str:
    content_type = (
        file.content_type or mimetypes.guess_type(file.filename or '')[0] or ''
    )
    extension = ALLOWED_IMAGE_TYPES.get(content_type)
    if not extension:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail='Only JPEG, PNG, and WEBP images are supported',
        )

    max_bytes = settings.max_upload_mb * 1024 * 1024
    chunks: list[bytes] = []
    total = 0
    while True:
        chunk = await file.read(65536)
        if not chunk:
            break
        total += len(chunk)
        if total > max_bytes:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f'File exceeds {settings.max_upload_mb}MB limit',
            )
        chunks.append(chunk)
    content = b''.join(chunks)
    if not _is_valid_image_bytes(content):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail='File content does not match an allowed image format',
        )

    relative_dir = Path(_safe_segment(category)) / _safe_segment(owner_id)
    target_dir = Path(settings.upload_dir) / relative_dir
    target_dir.mkdir(parents=True, exist_ok=True)

    filename = f'{uuid4().hex}{extension}'
    target = target_dir / filename
    target.write_bytes(content)

    public_path = f'/media/{relative_dir.as_posix()}/{filename}'
    return settings.public_base_url.rstrip('/') + public_path


def delete_owner_media(owner_id: str, categories: tuple[str, ...]) -> None:
    """Delete every stored file of one owner in the given categories."""
    for category in categories:
        folder = (
            Path(settings.upload_dir)
            / _safe_segment(category)
            / _safe_segment(owner_id)
        )
        shutil.rmtree(folder, ignore_errors=True)


def delete_local_media(image_url: str) -> bool:
    """Delete a locally stored media file referenced by its public URL."""
    local_path = resolve_local_path(image_url)
    if not local_path:
        return False
    try:
        Path(local_path).unlink(missing_ok=True)
        return True
    except OSError:
        return False


def resolve_local_path(image_url: str) -> str | None:
    """Resolve a public image URL to a local filesystem path."""
    public_base = settings.public_base_url.rstrip('/')
    media_prefix = f'{public_base}/media/'
    if image_url.startswith(media_prefix):
        rel_path = image_url[len(media_prefix) :]
        upload_root = Path(settings.upload_dir).resolve()
        local_path = (upload_root / rel_path).resolve()
        # Prevent path traversal outside upload directory
        try:
            local_path.relative_to(upload_root)
        except ValueError:
            return None
        return str(local_path) if local_path.exists() else None
    return None
