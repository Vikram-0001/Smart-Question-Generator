"""
PDF text extraction — supports both text PDFs and scanned PDFs (via OCR fallback).
"""

import io
import logging
from pathlib import Path
from typing import List, Dict

logger = logging.getLogger(__name__)


def extract_pdf(file_path: str) -> List[Dict]:
    """
    Extract text from each page of a PDF.
    Returns list of {'page': int, 'text': str, 'is_ocr': bool}
    Falls back to OCR for pages with no selectable text.
    """
    results = []
    path = Path(file_path)

    try:
        import pdfplumber
    except ImportError:
        raise ImportError("pdfplumber is required: pip install pdfplumber")

    try:
        with pdfplumber.open(str(path)) as pdf:
            for i, page in enumerate(pdf.pages, start=1):
                text = page.extract_text() or ""
                text = text.strip()
                is_ocr = False

                # Fallback to OCR if page has no selectable text
                if len(text) < 30:
                    ocr_text = _ocr_pdf_page(page, i)
                    if ocr_text:
                        text = ocr_text
                        is_ocr = True

                if text:
                    results.append({
                        "page": i,
                        "text": text,
                        "is_ocr": is_ocr,
                    })
                else:
                    results.append({
                        "page": i,
                        "text": "",
                        "is_ocr": is_ocr,
                        "error": "No extractable text on this page.",
                    })

    except Exception as e:
        logger.error(f"PDF extraction failed for {file_path}: {e}")
        raise RuntimeError(f"Failed to extract PDF: {e}")

    return results


def _ocr_pdf_page(page, page_num: int) -> str:
    """Convert PDF page to image and run OCR."""
    try:
        from PIL import Image
        import pytesseract

        img = page.to_image(resolution=200).original
        text = pytesseract.image_to_string(img)
        return text.strip()
    except Exception as e:
        logger.warning(f"OCR failed for page {page_num}: {e}")
        return ""
