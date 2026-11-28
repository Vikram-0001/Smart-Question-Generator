"""
File validation utilities.
"""

import re
import os
from pathlib import Path
from fastapi import UploadFile, HTTPException
from backend.config import settings


MIME_MAP = {
    ".pdf":  ["application/pdf"],
    ".ppt":  ["application/vnd.ms-powerpoint"],
    ".pptx": ["application/vnd.openxmlformats-officedocument.presentationml.presentation"],
    ".docx": ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
    ".doc":  ["application/msword"],
    ".txt":  ["text/plain"],
    ".jpg":  ["image/jpeg"],
    ".jpeg": ["image/jpeg"],
    ".png":  ["image/png"],
}


def sanitize_filename(filename: str) -> str:
    """Remove unsafe characters from filename."""
    name = Path(filename).stem
    ext = Path(filename).suffix.lower()
    name = re.sub(r"[^\w\-. ]", "_", name)
    name = name.strip().replace(" ", "_")
    if not name:
        name = "file"
    return f"{name}{ext}"


def validate_file(file: UploadFile, content: bytes) -> None:
    """Raise HTTPException if file fails validation."""
    ext = Path(file.filename).suffix.lower()
    if ext not in settings.ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"File type '{ext}' not supported. Allowed: {', '.join(settings.ALLOWED_EXTENSIONS)}"
        )
    size = len(content)
    if size > settings.MAX_FILE_SIZE_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"File too large ({size/1024/1024:.1f} MB). Max allowed: {settings.MAX_FILE_SIZE_MB} MB"
        )
    if size == 0:
        raise HTTPException(status_code=400, detail="File is empty.")


def get_file_type(filename: str) -> str:
    return Path(filename).suffix.lower().lstrip(".")
