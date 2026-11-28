"""
CRUD operations — reusable DB helpers.
"""

from datetime import datetime
from typing import List, Optional
from sqlalchemy.orm import Session
from sqlalchemy import func
from backend.database.schemas import (
    Document, DocumentStatus, ExtractedContent, Topic,
    Question, Answer, MCQOption, QuizSession, QuizQuestion,
    QuestionType, DifficultyLevel
)


# ── Documents ────────────────────────────────────────────────────────────────

def create_document(db: Session, **kwargs) -> Document:
    doc = Document(**kwargs)
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return doc


def get_document(db: Session, doc_id: str) -> Optional[Document]:
    return db.query(Document).filter(Document.id == doc_id).first()


def get_all_documents(db: Session, skip: int = 0, limit: int = 100) -> List[Document]:
    return db.query(Document).order_by(Document.upload_date.desc()).offset(skip).limit(limit).all()


def update_document_status(db: Session, doc_id: str, status: DocumentStatus,
                            error: str = None, processed: bool = False):
    doc = get_document(db, doc_id)
    if doc:
        doc.status = status
        if error:
            doc.error_message = error
        if processed:
            doc.processed_date = datetime.utcnow()
        db.commit()
        db.refresh(doc)
    return doc


def update_document_counts(db: Session, doc_id: str, page_count: int = None, slide_count: int = None):
    doc = get_document(db, doc_id)
    if doc:
        if page_count is not None:
            doc.page_count = page_count
        if slide_count is not None:
            doc.slide_count = slide_count
        db.commit()
    return doc


def delete_document(db: Session, doc_id: str):
    doc = get_document(db, doc_id)
    if doc:
        db.delete(doc)
        db.commit()


# ── ExtractedContent ─────────────────────────────────────────────────────────

def create_extracted_content(db: Session, document_id: str, content_text: str,
                              page_number: int = None, slide_number: int = None,
                              section_title: str = None, content_type: str = "paragraph",
                              is_ocr: bool = False) -> ExtractedContent:
    ec = ExtractedContent(
        document_id=document_id,
        content_text=content_text,
        page_number=page_number,
        slide_number=slide_number,
        section_title=section_title,
        content_type=content_type,
        is_ocr=is_ocr,
        word_count=len(content_text.split()),
    )
    db.add(ec)
    db.commit()
    db.refresh(ec)
    return ec


def get_document_content(db: Session, document_id: str) -> List[ExtractedContent]:
    return (db.query(ExtractedContent)
            .filter(ExtractedContent.document_id == document_id)
            .order_by(ExtractedContent.page_number, ExtractedContent.slide_number)
            .all())


# ── Topics ───────────────────────────────────────────────────────────────────

def create_topic(db: Session, document_id: str, name: str,
                 keywords: list = None, relevance_score: float = 0.0) -> Topic:
    t = Topic(document_id=document_id, name=name,
              keywords=keywords or [], relevance_score=relevance_score)
    db.add(t)
    db.commit()
    db.refresh(t)
    return t


def get_document_topics(db: Session, document_id: str) -> List[Topic]:
    return db.query(Topic).filter(Topic.document_id == document_id).all()


# ── Questions ────────────────────────────────────────────────────────────────

def create_question(db: Session, document_id: str, question_text: str,
                    question_type: QuestionType, difficulty: DifficultyLevel = DifficultyLevel.MEDIUM,
                    source_text: str = None, source_page: int = None,
                    source_slide: int = None, topic_id: str = None,
                    needs_review: bool = False) -> Question:
    q = Question(
        document_id=document_id,
        question_text=question_text,
        question_type=question_type,
        difficulty=difficulty,
        source_text=source_text,
        source_page=source_page,
        source_slide=source_slide,
        topic_id=topic_id,
        needs_review=needs_review,
    )
    db.add(q)
    db.commit()
    db.refresh(q)
    return q


def create_answer(db: Session, question_id: str, answer_text: str,
                  explanation: str = None, key_points: list = None) -> Answer:
    a = Answer(question_id=question_id, answer_text=answer_text,
               explanation=explanation, key_points=key_points or [])
    db.add(a)
    db.commit()
    db.refresh(a)
    return a


def create_mcq_options(db: Session, question_id: str, options: List[dict]):
    """options: [{'label':'A','text':'...','is_correct': True/False}]"""
    created = []
    for opt in options:
        o = MCQOption(
            question_id=question_id,
            option_label=opt["label"],
            option_text=opt["text"],
            is_correct=opt.get("is_correct", False),
        )
        db.add(o)
        created.append(o)
    db.commit()
    return created


def get_document_questions(db: Session, document_id: str,
                           q_type: str = None, difficulty: str = None) -> List[Question]:
    query = db.query(Question).filter(Question.document_id == document_id)
    if q_type:
        query = query.filter(Question.question_type == q_type)
    if difficulty:
        query = query.filter(Question.difficulty == difficulty)
    return query.order_by(Question.created_at).all()


def get_question(db: Session, question_id: str) -> Optional[Question]:
    return db.query(Question).filter(Question.id == question_id).first()


def delete_question(db: Session, question_id: str):
    q = get_question(db, question_id)
    if q:
        db.delete(q)
        db.commit()


def update_question(db: Session, question_id: str, **kwargs) -> Optional[Question]:
    q = get_question(db, question_id)
    if q:
        for k, v in kwargs.items():
            setattr(q, k, v)
        db.commit()
        db.refresh(q)
    return q


# ── Dashboard Stats ──────────────────────────────────────────────────────────

def get_dashboard_stats(db: Session) -> dict:
    total_docs = db.query(func.count(Document.id)).scalar()
    total_questions = db.query(func.count(Question.id)).scalar()
    total_quizzes = db.query(func.count(QuizSession.id)).filter(QuizSession.is_completed == True).scalar()
    recent_docs = get_all_documents(db, limit=5)
    recent_questions = (db.query(Question)
                        .order_by(Question.created_at.desc())
                        .limit(5).all())
    return {
        "total_documents": total_docs,
        "total_questions": total_questions,
        "total_quizzes_attempted": total_quizzes,
        "recent_documents": recent_docs,
        "recent_questions": recent_questions,
    }


# ── Quiz ─────────────────────────────────────────────────────────────────────

def create_quiz_session(db: Session, document_id: str = None,
                        title: str = "Quiz", time_limit: int = None) -> QuizSession:
    qs = QuizSession(document_id=document_id, title=title,
                     time_limit_seconds=time_limit)
    db.add(qs)
    db.commit()
    db.refresh(qs)
    return qs


def add_quiz_question(db: Session, session_id: str, question_id: str, order: int) -> QuizQuestion:
    qq = QuizQuestion(session_id=session_id, question_id=question_id, order_index=order)
    db.add(qq)
    db.commit()
    db.refresh(qq)
    return qq


def get_quiz_session(db: Session, session_id: str) -> Optional[QuizSession]:
    return db.query(QuizSession).filter(QuizSession.id == session_id).first()


def get_all_quiz_sessions(db: Session, limit: int = 50) -> List[QuizSession]:
    return db.query(QuizSession).order_by(QuizSession.created_at.desc()).limit(limit).all()


def submit_quiz_answer(db: Session, session_id: str, question_id: str,
                       user_answer: str, is_correct: bool, time_taken: int = None):
    qq = (db.query(QuizQuestion)
          .filter(QuizQuestion.session_id == session_id,
                  QuizQuestion.question_id == question_id)
          .first())
    if qq:
        qq.user_answer = user_answer
        qq.is_correct = is_correct
        qq.time_taken_seconds = time_taken
        qq.answered_at = datetime.utcnow()
        db.commit()
    return qq


def complete_quiz_session(db: Session, session_id: str, score: int,
                          total_marks: int, percentage: float):
    qs = get_quiz_session(db, session_id)
    if qs:
        qs.score = score
        qs.total_marks = total_marks
        qs.percentage = percentage
        qs.is_completed = True
        qs.completed_at = datetime.utcnow()
        db.commit()
        db.refresh(qs)
    return qs
