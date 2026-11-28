"""
PowerPoint (PPT/PPTX) text extraction — slide by slide.
"""

import logging
from pathlib import Path
from typing import List, Dict

logger = logging.getLogger(__name__)


def extract_pptx(file_path: str) -> List[Dict]:
    """
    Extract text from each slide.
    Returns list of {'slide': int, 'title': str, 'text': str, 'bullets': list}
    """
    try:
        from pptx import Presentation
        from pptx.util import Pt
    except ImportError:
        raise ImportError("python-pptx is required: pip install python-pptx")

    results = []
    path = Path(file_path)

    try:
        prs = Presentation(str(path))
        for i, slide in enumerate(prs.slides, start=1):
            slide_title = ""
            paragraphs = []
            bullets = []

            for shape in slide.shapes:
                if not shape.has_text_frame:
                    continue
                for para in shape.text_frame.paragraphs:
                    text = para.text.strip()
                    if not text:
                        continue
                    # Detect title by level or placeholder
                    if hasattr(shape, "placeholder_format") and shape.placeholder_format:
                        ph_idx = shape.placeholder_format.idx
                        if ph_idx == 0:  # Title placeholder
                            slide_title = text
                            continue
                    if para.level == 0:
                        paragraphs.append(text)
                    else:
                        bullets.append(text)

            full_text = "\n".join(paragraphs + bullets)
            results.append({
                "slide": i,
                "title": slide_title,
                "text": full_text,
                "bullets": bullets,
                "paragraph_count": len(paragraphs),
            })

    except Exception as e:
        logger.error(f"PPTX extraction failed: {e}")
        raise RuntimeError(f"Failed to extract PPTX: {e}")

    return results


def extract_ppt(file_path: str) -> List[Dict]:
    """PPT (legacy) extraction using LibreOffice conversion fallback."""
    # Try converting to PPTX first
    try:
        return _convert_and_extract(file_path)
    except Exception:
        raise RuntimeError("Legacy PPT files require LibreOffice for conversion. "
                           "Please save as PPTX and re-upload.")


def _convert_and_extract(file_path: str) -> List[Dict]:
    import subprocess
    import tempfile
    import os

    with tempfile.TemporaryDirectory() as tmpdir:
        result = subprocess.run(
            ["libreoffice", "--headless", "--convert-to", "pptx",
             "--outdir", tmpdir, str(file_path)],
            capture_output=True, timeout=60
        )
        if result.returncode != 0:
            raise RuntimeError("LibreOffice conversion failed")
        base = Path(file_path).stem
        converted = Path(tmpdir) / f"{base}.pptx"
        if converted.exists():
            return extract_pptx(str(converted))
    raise RuntimeError("Converted file not found")
