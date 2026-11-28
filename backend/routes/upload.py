"""
Upload route — file upload and document processing trigger.
"""

import os
import shutil
import uuid
import logging
from pathlib import Path
from fastapi import APIRouter, UploadFile, File, BackgroundTasks, HTTPException, Depends
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from typing import List

from backend.config import settings
from backend.database.connection import get_db
from backend.database import crud
from backend.database.schemas import DocumentStatus
from backend.utils.file_validation import validate_file, sanitize_filename, get_file_type
from backend.services.document_processor import process_document

router = APIRouter(prefix="/upload", tags=["Upload"])
logger = logging.getLogger(__name__)


@router.post("/", summary="Upload one or more documents")
async def upload_files(
    background_tasks: BackgroundTasks,
    files: List[UploadFile] = File(...),
    db: Session = Depends(get_db),
):
    results = []
    for file in files:
        content = await file.read()
        validate_file(file, content)

        safe_name = sanitize_filename(file.filename)
        unique_name = f"{uuid.uuid4().hex}_{safe_name}"
        file_path = settings.UPLOAD_DIR / unique_name

        # Save file
        with open(str(file_path), "wb") as f:
            f.write(content)

        file_type = get_file_type(safe_name)

        # Create DB record
        doc = crud.create_document(
            db,
            filename=unique_name,
            original_filename=file.filename,
            file_type=file_type,
            file_size=len(content),
            file_path=str(file_path),
            status=DocumentStatus.UPLOADED,
        )

        # Trigger background processing
        background_tasks.add_task(process_document, doc.id, str(file_path), file_type)

        results.append({
            "id": doc.id,
            "filename": file.filename,
            "file_type": file_type,
            "file_size": len(content),
            "status": doc.status,
            "message": "File uploaded. Processing started in background.",
        })

    return {"uploaded": len(results), "documents": results}


@router.get("/status/{doc_id}", summary="Get processing status of a document")
def get_upload_status(doc_id: str, db: Session = Depends(get_db)):
    doc = crud.get_document(db, doc_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    return {
        "id": doc.id,
        "filename": doc.original_filename,
        "status": doc.status,
        "error": doc.error_message,
        "page_count": doc.page_count,
        "slide_count": doc.slide_count,
        "processed_date": doc.processed_date,
    }
