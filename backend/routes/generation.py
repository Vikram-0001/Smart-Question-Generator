"""
Question generation route — orchestrates the full generation pipeline.
"""

import logging
from fastapi import APIRouter, HTTPException, Depends, BackgroundTasks
from sqlalchemy.orm import Session
from pydantic import BaseModel, Field
from typing import List, Optional

from backend.database.connection import get_db
from backend.database import crud
from backend.database.schemas import QuestionType, DifficultyLevel, DocumentStatus
from backend.services.question_generator import generate_questions_from_text
from backend.services.mcq_generator import generate_mcq
from backend.services.answer_generator import generate_long_answer, generate_fill_blank, generate_true_false
from backend.services.question_validator import filter_questions

router = APIRouter(prefix="/generate", tags=["Generation"])
logger = logging.getLogger(__name__)


class GenerationRequest(BaseModel):
    document_id: str
    num_questions: int = Field(10, ge=1, le=50)
    question_types: List[str] = ["short_answer"]
    difficulty: str = "medium"
    selected_pages: Optional[List[int]] = None
    selected_slides: Optional[List[int]] = None
    topic_ids: Optional[List[str]] = None
    include_answers: bool = True
    include_explanations: bool = True
    avoid_duplicates: bool = True
    questions_per_topic: Optional[int] = None


class TextGenerationRequest(BaseModel):
    text: str = Field(..., min_length=50)
    num_questions: int = Field(10, ge=1, le=50)
    question_types: List[str] = ["short_answer"]
    difficulty: str = "medium"
    include_answers: bool = True


@router.post("/from-document", summary="Generate questions from an uploaded document")
def generate_from_document(
    request: GenerationRequest,
    db: Session = Depends(get_db),
):
    doc = crud.get_document(db, request.document_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    if doc.status != DocumentStatus.READY:
        raise HTTPException(
            status_code=422,
            detail=f"Document is not ready for generation. Current status: {doc.status}"
        )

    # Gather content blocks
    all_content = crud.get_document_content(db, request.document_id)
    if not all_content:
        raise HTTPException(status_code=422, detail="No extracted content found.")

    # Filter by page/slide selection
    filtered_content = _filter_content(all_content, request)
    if not filtered_content:
        raise HTTPException(status_code=422, detail="No content matched the selected filters.")

    # Combine text
    combined_text = "\n\n".join(c.content_text for c in filtered_content if c.content_text)

    # Distribute num_questions evenly across selected types (including remainder)
    types = request.question_types or ["short_answer"]
    base_count, remainder = divmod(request.num_questions, len(types))
    seen_questions = set()

    all_generated = []
    for idx, q_type in enumerate(types):
        target_for_type = base_count + (1 if idx < remainder else 0)
        if target_for_type <= 0:
            continue
        type_questions = _generate_by_type(
            combined_text, q_type, target_for_type, request.difficulty,
            filtered_content, chunk_offset=idx, seen_questions=seen_questions
        )
        all_generated.extend(type_questions)

    # Validate and deduplicate
    if request.avoid_duplicates:
        all_generated = filter_questions(all_generated)

    # Persist to DB
    saved = []
    for item in all_generated[:request.num_questions]:
        q_type_enum = _map_question_type(item["question_type"])
        diff_enum = _map_difficulty(item.get("difficulty", request.difficulty))

        q = crud.create_question(
            db,
            document_id=request.document_id,
            question_text=item["question"],
            question_type=q_type_enum,
            difficulty=diff_enum,
            source_text=item.get("source_text", "")[:500],
            source_page=item.get("source_page"),
            source_slide=item.get("source_slide"),
            needs_review=item.get("needs_review", False),
        )

        # Save answer
        if item.get("answer"):
            crud.create_answer(
                db,
                question_id=q.id,
                answer_text=item["answer"],
                explanation=item.get("explanation", ""),
                key_points=item.get("key_points", []),
            )

        # Save MCQ options
        if item.get("options"):
            crud.create_mcq_options(db, q.id, item["options"])

        saved.append({
            "id": q.id,
            "question": q.question_text,
            "question_type": q.question_type,
            "difficulty": q.difficulty,
            "answer": item.get("answer", ""),
            "explanation": item.get("explanation", ""),
            "options": item.get("options", []),
            "source_page": q.source_page,
            "source_slide": q.source_slide,
            "needs_review": q.needs_review,
        })

    return {
        "document_id": request.document_id,
        "generated_count": len(saved),
        "questions": saved,
    }


@router.post("/from-text", summary="Generate questions from pasted text")
def generate_from_text(request: TextGenerationRequest, db: Session = Depends(get_db)):
    types = request.question_types or ["short_answer"]
    base_count, remainder = divmod(request.num_questions, len(types))
    seen_questions = set()
    all_questions = []

    for idx, q_type in enumerate(types):
        target_for_type = base_count + (1 if idx < remainder else 0)
        if target_for_type <= 0:
            continue
        items = _generate_by_type(
            request.text, q_type, target_for_type, request.difficulty, [],
            chunk_offset=idx, seen_questions=seen_questions
        )
        all_questions.extend(items)

    all_questions = filter_questions(all_questions)[:request.num_questions]
    return {"generated_count": len(all_questions), "questions": all_questions}


# ── Helpers ───────────────────────────────────────────────────────────────────

def _filter_content(content_list, request: GenerationRequest):
    if not request.selected_pages and not request.selected_slides:
        return content_list
    filtered = []
    for c in content_list:
        if request.selected_pages and c.page_number in request.selected_pages:
            filtered.append(c)
        elif request.selected_slides and c.slide_number in request.selected_slides:
            filtered.append(c)
    return filtered or content_list


def _generate_by_type(text: str, q_type: str, num: int,
                      difficulty: str, content_list,
                      chunk_offset: int = 0, seen_questions: set = None) -> list:
    """Route to appropriate generator for each question type."""
    if q_type == "true_false":
        items = generate_true_false(text, num=num)[:num]
        for item in items:
            item["question_type"] = "true_false"
        return items

    if q_type == "fill_blank":
        # Generate short answers first, then convert
        raw = generate_questions_from_text(
            text, num, "short_answer", difficulty,
            chunk_offset=chunk_offset, seen_questions=seen_questions
        )
        result = []
        for item in raw:
            blank_q, ans = generate_fill_blank(item["question"], item.get("answer", ""))
            item["question"] = blank_q
            item["question_type"] = "fill_blank"
            result.append(item)
        return result

    if q_type == "long_answer":
        raw = generate_questions_from_text(
            text, num, "long_answer", difficulty,
            chunk_offset=chunk_offset, seen_questions=seen_questions
        )
        result = []
        for item in raw:
            long_ans = generate_long_answer(item["question"], item.get("source_text", text))
            item["answer"] = long_ans["answer"]
            item["key_points"] = long_ans["key_points"]
            item["explanation"] = long_ans["explanation"]
            item["question_type"] = "long_answer"
            result.append(item)
        return result

    if q_type == "mcq":
        raw = generate_questions_from_text(
            text, num, "short_answer", difficulty,
            chunk_offset=chunk_offset, seen_questions=seen_questions
        )
        result = []
        for item in raw:
            mcq_data = generate_mcq(
                question=item["question"],
                correct_answer=item.get("answer", ""),
                context=item.get("source_text", text),
            )
            item["options"] = mcq_data["options"]
            item["correct_label"] = mcq_data["correct_label"]
            item["explanation"] = mcq_data["explanation"]
            item["question_type"] = "mcq"
            result.append(item)
        return result

    # Default: short_answer, definition, conceptual, application
    raw = generate_questions_from_text(
        text, num, q_type, difficulty,
        chunk_offset=chunk_offset, seen_questions=seen_questions
    )
    for item in raw:
        item["question_type"] = q_type
    return raw


def _map_question_type(q_type_str: str) -> QuestionType:
    mapping = {
        "mcq": QuestionType.MCQ,
        "short_answer": QuestionType.SHORT_ANSWER,
        "long_answer": QuestionType.LONG_ANSWER,
        "fill_blank": QuestionType.FILL_BLANK,
        "true_false": QuestionType.TRUE_FALSE,
        "definition": QuestionType.DEFINITION,
        "conceptual": QuestionType.CONCEPTUAL,
        "application": QuestionType.APPLICATION,
    }
    return mapping.get(q_type_str, QuestionType.SHORT_ANSWER)


def _map_difficulty(diff_str: str) -> DifficultyLevel:
    mapping = {
        "easy": DifficultyLevel.EASY,
        "medium": DifficultyLevel.MEDIUM,
        "hard": DifficultyLevel.HARD,
    }
    return mapping.get(diff_str.lower(), DifficultyLevel.MEDIUM)
