"""Saving uploaded files (logos, avatars, GST documents) to backend/uploads/.

Files are served at /uploads/<folder>/<random name>. The random name stops people
guessing other users' files. In production this should move to Cloudinary or S3.
"""

import secrets
from pathlib import Path

from fastapi import HTTPException, UploadFile, status

from app.config import BACKEND_DIR

UPLOAD_DIR = BACKEND_DIR / "uploads"
URL_PREFIX = "/uploads"

IMAGE_TYPES = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}
DOCUMENT_TYPES = {**IMAGE_TYPES, "application/pdf": ".pdf"}

MAX_BYTES = 5 * 1024 * 1024  # 5 MB


def save_upload(file: UploadFile, folder: str, allowed_types: dict[str, str]) -> str:
    """Saves the file and returns its URL path, e.g. /uploads/logos/3f9a....png"""
    extension = allowed_types.get(file.content_type or "")
    if extension is None:
        allowed = ", ".join(sorted(set(allowed_types.values())))
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file type. Allowed: {allowed}",
        )
    data = file.file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File is too large (maximum 5 MB).",
        )
    target_dir = UPLOAD_DIR / folder
    target_dir.mkdir(parents=True, exist_ok=True)
    name = f"{secrets.token_hex(16)}{extension}"
    (target_dir / name).write_bytes(data)
    return f"{URL_PREFIX}/{folder}/{name}"


def delete_upload(url: str | None) -> None:
    """Deletes a file saved by save_upload. Ignores anything else."""
    if not url or not url.startswith(URL_PREFIX + "/"):
        return
    path = (UPLOAD_DIR / url[len(URL_PREFIX) + 1 :]).resolve()
    if UPLOAD_DIR.resolve() in path.parents and path.is_file():
        path.unlink()


def ensure_upload_dir() -> Path:
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    return UPLOAD_DIR
