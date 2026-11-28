"""
DOCX text extraction — paragraphs, headings, tables.
"""

import logging
from pathlib import Path
from typing import List, Dict

logger = logging.getLogger(__name__)


def extract_docx(file_path: str) -> List[Dict]:
    """
    Extract text blocks from a DOCX file.
    Returns list of {'type': str, 'text': str, 'level': int}
    """
    try:
        from docx import Document
    except ImportError:
        raise ImportError("python-docx is required: pip install python-docx")

    path = Path(file_path)
    results = []

    try:
        doc = Document(str(path))

        for para in doc.paragraphs:
            text = para.text.strip()
            if not text:
                continue
            style_name = para.style.name.lower() if para.style else ""
            if "heading" in style_name:
                try:
                    level = int(style_name.replace("heading", "").strip())
                except ValueError:
                    level = 1
                results.append({"type": "heading", "text": text, "level": level})
            else:
                results.append({"type": "paragraph", "text": text, "level": 0})

        # Extract tables
        for table_idx, table in enumerate(doc.tables):
            rows = []
            for row in table.rows:
                cells = [cell.text.strip() for cell in row.cells if cell.text.strip()]
                if cells:
                    rows.append(" | ".join(cells))
            if rows:
                table_text = "\n".join(rows)
                results.append({"type": "table", "text": table_text, "level": 0,
                                 "table_index": table_idx})

    except Exception as e:
        logger.error(f"DOCX extraction failed: {e}")
        raise RuntimeError(f"Failed to extract DOCX: {e}")

    return results


def extract_txt(file_path: str) -> List[Dict]:
    """Extract text from a plain text file."""
    try:
        with open(file_path, "r", encoding="utf-8", errors="replace") as f:
            content = f.read()
        paragraphs = [p.strip() for p in content.split("\n\n") if p.strip()]
        return [{"type": "paragraph", "text": p, "level": 0} for p in paragraphs]
    except Exception as e:
        raise RuntimeError(f"Failed to read TXT file: {e}")
