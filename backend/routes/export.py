"""
Export route — download question papers and quiz results.
"""

import os
import logging
from fastapi import APIRouter, HTTPException, Depends, Query
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from typing import Optional

from backend.database.connection import get_db
from backend.database import crud
from backend.services.export_service import (
    export_questions_pdf, export_questions_csv, export_quiz_result_pdf
)

router = APIRouter(prefix="/export", tags=["Export"])
logger = logging.getLogger(__name__)


@router.get("/questions/pdf", summary="Export question paper as PDF")
def export_pdf(
    document_id: str = Query(...),
    include_answers: bool = Query(False),
    title: str = Query("Question Paper"),
    db: Session = Depends(get_db),
):
    doc = crud.get_document(db, document_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")

    questions = crud.get_document_questions(db, document_id)
    if not questions:
        raise HTTPException(status_code=422, detail="No questions to export. Generate questions first.")

    q_dicts = _serialize_questions_for_export(questions)
    file_path = export_questions_pdf(q_dicts, title=title, include_answers=include_answers)

    return FileResponse(
        path=file_path,
        media_type="application/pdf",
        filename=os.path.basename(file_path),
    )


@router.get("/questions/csv", summary="Export questions as CSV")
def export_csv(
    document_id: str = Query(...),
    db: Session = Depends(get_db),
):
    doc = crud.get_document(db, document_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")

    questions = crud.get_document_questions(db, document_id)
    if not questions:
        raise HTTPException(status_code=422, detail="No questions to export.")

    q_dicts = _serialize_questions_for_export(questions)
    file_path = export_questions_csv(q_dicts)

    return FileResponse(
        path=file_path,
        media_type="text/csv",
        filename=os.path.basename(file_path),
    )


@router.get("/quiz/{session_id}/pdf", summary="Export quiz results as PDF")
def export_quiz_pdf(session_id: str, db: Session = Depends(get_db)):
    session = crud.get_quiz_session(db, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Quiz session not found.")

    session_dict = {
        "title": session.title,
        "score": session.score,
        "total_marks": session.total_marks,
        "percentage": session.percentage,
        "total_questions": session.total_questions,
    }

    result_questions = []
    for qq in session.quiz_questions:
        q = qq.question
        result_questions.append({
            "question": q.question_text if q else "",
            "user_answer": qq.user_answer,
            "correct_answer": q.answer.answer_text if q and q.answer else "",
            "is_correct": qq.is_correct,
        })

    file_path = export_quiz_result_pdf(session_dict, result_questions)
    return FileResponse(
        path=file_path,
        media_type="application/pdf",
        filename=os.path.basename(file_path),
    )


def _serialize_questions_for_export(questions) -> list:
    result = []
    for q in questions:
        item = {
            "question": q.question_text,
            "question_type": q.question_type.value if hasattr(q.question_type, 'value') else str(q.question_type),
            "difficulty": q.difficulty.value if hasattr(q.difficulty, 'value') else str(q.difficulty),
            "answer": q.answer.answer_text if q.answer else "",
            "explanation": q.answer.explanation if q.answer else "",
            "options": [
                {"label": o.option_label, "text": o.option_text, "is_correct": o.is_correct}
                for o in q.mcq_options
            ],
            "source_ref": f"Page {q.source_page}" if q.source_page else
                          (f"Slide {q.source_slide}" if q.source_slide else ""),
        }
        result.append(item)
    return result
