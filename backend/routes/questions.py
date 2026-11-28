"""
Questions route — CRUD for generated questions.
"""

from fastapi import APIRouter, HTTPException, Depends, Query
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional, List
from backend.database.connection import get_db
from backend.database import crud

router = APIRouter(prefix="/questions", tags=["Questions"])


class QuestionUpdate(BaseModel):
    question_text: Optional[str] = None
    difficulty: Optional[str] = None
    needs_review: Optional[bool] = None


@router.get("/", summary="List questions for a document")
def list_questions(
    document_id: str = Query(...),
    question_type: Optional[str] = Query(None),
    difficulty: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    questions = crud.get_document_questions(db, document_id, question_type, difficulty)
    result = []
    for q in questions:
        item = {
            "id": q.id,
            "question": q.question_text,
            "question_type": q.question_type,
            "difficulty": q.difficulty,
            "source_page": q.source_page,
            "source_slide": q.source_slide,
            "needs_review": q.needs_review,
            "created_at": q.created_at.isoformat() if q.created_at else None,
            "answer": None,
            "options": [],
        }
        if q.answer:
            item["answer"] = {
                "text": q.answer.answer_text,
                "explanation": q.answer.explanation,
                "key_points": q.answer.key_points,
            }
        if q.mcq_options:
            item["options"] = [
                {"label": o.option_label, "text": o.option_text, "is_correct": o.is_correct}
                for o in q.mcq_options
            ]
        result.append(item)
    return {"total": len(result), "questions": result}


@router.get("/{question_id}", summary="Get a single question")
def get_question(question_id: str, db: Session = Depends(get_db)):
    q = crud.get_question(db, question_id)
    if not q:
        raise HTTPException(status_code=404, detail="Question not found.")
    return _serialize_question(q)


@router.patch("/{question_id}", summary="Update a question")
def update_question(question_id: str, update: QuestionUpdate, db: Session = Depends(get_db)):
    q = crud.get_question(db, question_id)
    if not q:
        raise HTTPException(status_code=404, detail="Question not found.")
    kwargs = {k: v for k, v in update.dict().items() if v is not None}
    updated = crud.update_question(db, question_id, **kwargs)
    return _serialize_question(updated)


@router.delete("/{question_id}", summary="Delete a question")
def delete_question(question_id: str, db: Session = Depends(get_db)):
    q = crud.get_question(db, question_id)
    if not q:
        raise HTTPException(status_code=404, detail="Question not found.")
    crud.delete_question(db, question_id)
    return {"message": "Question deleted.", "id": question_id}


def _serialize_question(q) -> dict:
    return {
        "id": q.id,
        "question": q.question_text,
        "question_type": q.question_type,
        "difficulty": q.difficulty,
        "source_page": q.source_page,
        "source_slide": q.source_slide,
        "needs_review": q.needs_review,
        "answer": {
            "text": q.answer.answer_text,
            "explanation": q.answer.explanation,
            "key_points": q.answer.key_points,
        } if q.answer else None,
        "options": [
            {"label": o.option_label, "text": o.option_text, "is_correct": o.is_correct}
            for o in q.mcq_options
        ],
    }
