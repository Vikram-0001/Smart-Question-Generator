"""
Image OCR extraction using Tesseract via pytesseract.
"""

import logging
from pathlib import Path
from typing import Dict

logger = logging.getLogger(__name__)


def extract_image_text(file_path: str) -> Dict:
    """
    Run OCR on an image file.
    Returns {'text': str, 'confidence': float, 'is_ocr': True}
    """
    try:
        from PIL import Image
        import pytesseract
    except ImportError:
        raise ImportError("Pillow and pytesseract are required: pip install Pillow pytesseract")

    path = Path(file_path)
    if not path.exists():
        raise FileNotFoundError(f"Image not found: {file_path}")

    try:
        img = Image.open(str(path))

        # Convert to RGB if needed (handles RGBA, palette modes)
        if img.mode not in ("RGB", "L"):
            img = img.convert("RGB")

        # Enhance image for better OCR
        img = _preprocess_image(img)

        text = pytesseract.image_to_string(img, config="--psm 6")

        # Get confidence data
        try:
            data = pytesseract.image_to_data(img, output_type=pytesseract.Output.DICT)
            confidences = [int(c) for c in data["conf"] if str(c).isdigit() and int(c) >= 0]
            avg_confidence = sum(confidences) / len(confidences) if confidences else 0.0
        except Exception:
            avg_confidence = 0.0

        return {
            "text": text.strip(),
            "confidence": round(avg_confidence, 2),
            "is_ocr": True,
            "word_count": len(text.split()),
        }

    except Exception as e:
        logger.error(f"OCR failed for {file_path}: {e}")
        return {
            "text": "",
            "confidence": 0.0,
            "is_ocr": True,
            "error": str(e),
        }


def _preprocess_image(img):
    """Upscale small images for better OCR accuracy."""
    try:
        from PIL import ImageEnhance, ImageFilter
        w, h = img.size
        if w < 1000 or h < 1000:
            scale = max(1000 / w, 1000 / h)
            img = img.resize((int(w * scale), int(h * scale)))
        img = img.filter(ImageFilter.SHARPEN)
        enhancer = ImageEnhance.Contrast(img)
        img = enhancer.enhance(1.5)
    except Exception:
        pass
    return img
