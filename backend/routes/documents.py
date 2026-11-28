"""
Documents route — list, view, delete documents and their extracted content.
"""

import logging
from fastapi import APIRouter, HTTPException, Depends, Query
from sqlalchemy.orm import Session
from typing import List, Optional
import os

from backend.database.connection import get_db
from backend.database import crud

router = APIRouter(prefix="/documents", tags=["Documents"])
logger = logging.getLogger(__name__)


@router.get("/", summary="List all documents")
def list_documents(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
):
    docs = crud.get_all_documents(db, skip=skip, limit=limit)
    return {
        "total": len(docs),
        "documents": [_doc_summary(d) for d in docs],
    }


@router.get("/{doc_id}", summary="Get document details")
def get_document(doc_id: str, db: Session = Depends(get_db)):
    doc = crud.get_document(db, doc_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    content = crud.get_document_content(db, doc_id)
    topics = crud.get_document_topics(db, doc_id)
    return {
        "document": _doc_summary(doc),
        "extracted_content": [
            {
                "id": c.id,
                "page_number": c.page_number,
                "slide_number": c.slide_number,
                "section_title": c.section_title,
                "content_type": c.content_type,
                "text_preview": c.content_text[:300],
                "word_count": c.word_count,
                "is_ocr": c.is_ocr,
            }
            for c in content
        ],
        "topics": [
            {
                "id": t.id,
                "name": t.name,
                "keywords": t.keywords,
                "relevance_score": t.relevance_score,
            }
            for t in topics
        ],
        "content_count": len(content),
    }


@router.get("/{doc_id}/content", summary="Get full extracted content")
def get_full_content(doc_id: str, db: Session = Depends(get_db)):
    doc = crud.get_document(db, doc_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    content = crud.get_document_content(db, doc_id)
    return {
        "document_id": doc_id,
        "content": [
            {
                "id": c.id,
                "page_number": c.page_number,
                "slide_number": c.slide_number,
                "section_title": c.section_title,
                "content_type": c.content_type,
                "text": c.content_text,
                "word_count": c.word_count,
                "is_ocr": c.is_ocr,
            }
            for c in content
        ],
    }


@router.delete("/{doc_id}", summary="Delete a document")
def delete_document(doc_id: str, db: Session = Depends(get_db)):
    doc = crud.get_document(db, doc_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    # Remove file from disk
    if doc.file_path and os.path.exists(doc.file_path):
        try:
            os.remove(doc.file_path)
        except Exception as e:
            logger.warning(f"Could not delete file {doc.file_path}: {e}")
    crud.delete_document(db, doc_id)
    return {"message": "Document deleted successfully.", "id": doc_id}


def _doc_summary(doc) -> dict:
    return {
        "id": doc.id,
        "filename": doc.original_filename,
        "file_type": doc.file_type,
        "file_size": doc.file_size,
        "status": doc.status,
        "page_count": doc.page_count,
        "slide_count": doc.slide_count,
        "upload_date": doc.upload_date.isoformat() if doc.upload_date else None,
        "processed_date": doc.processed_date.isoformat() if doc.processed_date else None,
        "error_message": doc.error_message,
    }
