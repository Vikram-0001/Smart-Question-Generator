"""
Quiz route — session creation, answer submission, results.
"""

from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.orm import Session
from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime
from backend.database.connection import get_db
from backend.database import crud

router = APIRouter(prefix="/quiz", tags=["Quiz"])


class CreateQuizRequest(BaseModel):
    document_id: str
    title: str = "Quiz"
    num_questions: int = Field(10, ge=1, le=50)
    difficulty: Optional[str] = None
    question_types: Optional[List[str]] = None
    time_limit_seconds: Optional[int] = None


class SubmitAnswerRequest(BaseModel):
    question_id: str
    user_answer: str
    time_taken_seconds: Optional[int] = None


class CompleteQuizRequest(BaseModel):
    answers: List[SubmitAnswerRequest]


@router.post("/create", summary="Create a new quiz session")
def create_quiz(request: CreateQuizRequest, db: Session = Depends(get_db)):
    doc = crud.get_document(db, request.document_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")

    # Fetch questions
    questions = crud.get_document_questions(
        db, request.document_id,
        q_type=request.question_types[0] if request.question_types and len(request.question_types) == 1 else None,
        difficulty=request.difficulty,
    )
    if not questions:
        raise HTTPException(status_code=422, detail="No questions available. Generate questions first.")

    # Limit and shuffle
    import random
    selected = list(questions)
    random.shuffle(selected)
    selected = selected[:request.num_questions]

    session = crud.create_quiz_session(
        db,
        document_id=request.document_id,
        title=request.title,
        time_limit=request.time_limit_seconds,
    )

    for order, q in enumerate(selected):
        crud.add_quiz_question(db, session.id, q.id, order)

    # Update total count
    session.total_questions = len(selected)
    session.total_marks = len(selected)
    session.started_at = datetime.utcnow()
    db.commit()

    # Serialize questions for the quiz
    quiz_questions = []
    for q in selected:
        item = {
            "id": q.id,
            "question": q.question_text,
            "question_type": q.question_type,
            "difficulty": q.difficulty,
            "options": [
                {"label": o.option_label, "text": o.option_text}
                for o in q.mcq_options
            ],
        }
        quiz_questions.append(item)

    return {
        "session_id": session.id,
        "title": session.title,
        "total_questions": len(selected),
        "time_limit_seconds": session.time_limit_seconds,
        "questions": quiz_questions,
    }


@router.post("/{session_id}/submit", summary="Submit answers and get results")
def submit_quiz(session_id: str, request: CompleteQuizRequest, db: Session = Depends(get_db)):
    session = crud.get_quiz_session(db, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Quiz session not found.")
    if session.is_completed:
        raise HTTPException(status_code=400, detail="Quiz already completed.")

    score = 0
    result_questions = []

    for submission in request.answers:
        q = crud.get_question(db, submission.question_id)
        if not q:
            continue

        # Evaluate answer
        is_correct = _evaluate_answer(q, submission.user_answer)
        if is_correct:
            score += 1

        crud.submit_quiz_answer(
            db, session_id, submission.question_id,
            submission.user_answer, is_correct,
            submission.time_taken_seconds,
        )

        result_questions.append({
            "question_id": submission.question_id,
            "question": q.question_text,
            "question_type": q.question_type,
            "user_answer": submission.user_answer,
            "correct_answer": q.answer.answer_text if q.answer else "",
            "is_correct": is_correct,
            "explanation": q.answer.explanation if q.answer else "",
            "options": [
                {"label": o.option_label, "text": o.option_text, "is_correct": o.is_correct}
                for o in q.mcq_options
            ],
        })

    total = session.total_questions or len(request.answers)
    percentage = (score / total * 100) if total else 0

    crud.complete_quiz_session(db, session_id, score, total, percentage)

    return {
        "session_id": session_id,
        "score": score,
        "total_marks": total,
        "percentage": round(percentage, 2),
        "passed": percentage >= 60,
        "result_questions": result_questions,
    }


@router.get("/{session_id}/result", summary="Get quiz result")
def get_quiz_result(session_id: str, db: Session = Depends(get_db)):
    session = crud.get_quiz_session(db, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Quiz session not found.")
    return {
        "session_id": session.id,
        "title": session.title,
        "score": session.score,
        "total_marks": session.total_marks,
        "percentage": session.percentage,
        "is_completed": session.is_completed,
        "started_at": session.started_at.isoformat() if session.started_at else None,
        "completed_at": session.completed_at.isoformat() if session.completed_at else None,
    }


@router.get("/", summary="List all quiz sessions")
def list_quizzes(db: Session = Depends(get_db)):
    sessions = crud.get_all_quiz_sessions(db)
    return {
        "total": len(sessions),
        "sessions": [
            {
                "id": s.id,
                "title": s.title,
                "score": s.score,
                "total_marks": s.total_marks,
                "percentage": s.percentage,
                "is_completed": s.is_completed,
                "created_at": s.created_at.isoformat() if s.created_at else None,
            }
            for s in sessions
        ],
    }


def _evaluate_answer(question, user_answer: str) -> bool:
    """Compare user answer to correct answer."""
    user_ans = user_answer.strip().lower()

    # MCQ: compare label
    if question.mcq_options:
        for opt in question.mcq_options:
            if opt.is_correct:
                if user_ans in (opt.option_label.lower(), opt.option_text.lower()[:len(user_ans)]):
                    return True
        return False

    # True/False
    if question.question_type == "true_false":
        if question.answer:
            return user_ans == question.answer.answer_text.strip().lower()

    # Short/long answer: fuzzy match
    if question.answer:
        correct = question.answer.answer_text.lower()
        # Simple overlap check
        user_words = set(user_ans.split())
        correct_words = set(correct.split())
        if not correct_words:
            return False
        overlap = len(user_words & correct_words) / len(correct_words)
        return overlap >= 0.4

    return False
