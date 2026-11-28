"""
Document processing orchestration — called as a background task.
"""

import logging
import os
from pathlib import Path
from typing import List
from sqlalchemy.orm import Session

from backend.database.connection import SessionLocal
from backend.database import crud
from backend.database.schemas import DocumentStatus
from backend.services.pdf_extractor import extract_pdf
from backend.services.ppt_extractor import extract_pptx, extract_ppt
from backend.services.image_ocr import extract_image_text
from backend.services.docx_extractor import extract_docx, extract_txt
from backend.services.text_preprocessor import preprocess_text
from backend.services.topic_extractor import extract_topics

logger = logging.getLogger(__name__)


def process_document(doc_id: str, file_path: str, file_type: str):
    """
    Full processing pipeline for a single document.
    Runs in a background thread / task.
    """
    db: Session = SessionLocal()
    try:
        _update_status(db, doc_id, DocumentStatus.EXTRACTING)
        raw_pages = _extract_content(db, doc_id, file_path, file_type)

        if not raw_pages:
            _update_status(db, doc_id, DocumentStatus.FAILED,
                           error="No text could be extracted from the document.")
            return

        _update_status(db, doc_id, DocumentStatus.CLEANING)
        all_text = _save_extracted_content(db, doc_id, raw_pages, file_type)

        _update_status(db, doc_id, DocumentStatus.ANALYZING)
        _extract_and_save_topics(db, doc_id, all_text)

        _update_status(db, doc_id, DocumentStatus.READY, processed=True)
        logger.info(f"Document {doc_id} processed successfully.")

    except Exception as e:
        logger.error(f"Document processing failed for {doc_id}: {e}", exc_info=True)
        _update_status(db, doc_id, DocumentStatus.FAILED, error=str(e))
    finally:
        db.close()


def _update_status(db, doc_id, status, error=None, processed=False):
    crud.update_document_status(db, doc_id, status, error=error, processed=processed)


def _extract_content(db, doc_id, file_path, file_type) -> list:
    """Route to correct extractor based on file type."""
    ext = file_type.lower()

    if ext == "pdf":
        pages = extract_pdf(file_path)
        page_count = len(pages)
        crud.update_document_counts(db, doc_id, page_count=page_count)
        return [{"type": "page", "index": p["page"], "text": p["text"],
                 "is_ocr": p.get("is_ocr", False)} for p in pages]

    elif ext in ("ppt", "pptx"):
        if ext == "ppt":
            slides = extract_ppt(file_path)
        else:
            slides = extract_pptx(file_path)
        slide_count = len(slides)
        crud.update_document_counts(db, doc_id, slide_count=slide_count)
        return [{"type": "slide", "index": s["slide"],
                 "title": s.get("title", ""),
                 "text": s["text"], "is_ocr": False} for s in slides]

    elif ext in ("jpg", "jpeg", "png"):
        result = extract_image_text(file_path)
        return [{"type": "image", "index": 1, "text": result["text"],
                 "is_ocr": True}]

    elif ext == "docx":
        blocks = extract_docx(file_path)
        return [{"type": b["type"], "index": i + 1, "text": b["text"],
                 "is_ocr": False} for i, b in enumerate(blocks)]

    elif ext == "txt":
        blocks = extract_txt(file_path)
        return [{"type": "paragraph", "index": i + 1, "text": b["text"],
                 "is_ocr": False} for i, b in enumerate(blocks)]

    else:
        raise ValueError(f"Unsupported file type: {ext}")


def _save_extracted_content(db, doc_id, raw_pages, file_type) -> str:
    """Clean and persist extracted content; return combined text."""
    all_text_parts = []
    for item in raw_pages:
        text = item.get("text", "").strip()
        if not text:
            continue
        cleaned = preprocess_text(text)
        if not cleaned:
            continue

        content_type = item.get("type", "paragraph")
        page_number = item.get("index") if file_type == "pdf" else None
        slide_number = item.get("index") if file_type in ("ppt", "pptx") else None
        section_title = item.get("title")

        crud.create_extracted_content(
            db,
            document_id=doc_id,
            content_text=cleaned,
            page_number=page_number,
            slide_number=slide_number,
            section_title=section_title,
            content_type=content_type,
            is_ocr=item.get("is_ocr", False),
        )
        all_text_parts.append(cleaned)

    return "\n\n".join(all_text_parts)


def _extract_and_save_topics(db, doc_id, all_text):
    """Extract topics and persist them."""
    topics = extract_topics(all_text, num_topics=8)
    for topic in topics:
        crud.create_topic(
            db,
            document_id=doc_id,
            name=topic["name"],
            keywords=topic["keywords"],
            relevance_score=topic["relevance_score"],
        )
