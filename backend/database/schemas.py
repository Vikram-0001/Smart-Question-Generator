"""
SQLAlchemy ORM Models — all database tables.
"""

import uuid
from datetime import datetime
from sqlalchemy import (
    Column, String, Integer, Float, Boolean, Text,
    DateTime, ForeignKey, JSON, Enum as SAEnum
)
from sqlalchemy.orm import relationship
from backend.database.connection import Base
import enum


def new_uuid():
    return str(uuid.uuid4())


class DocumentStatus(str, enum.Enum):
    UPLOADED = "uploaded"
    EXTRACTING = "extracting"
    OCR = "ocr_processing"
    CLEANING = "cleaning"
    ANALYZING = "analyzing"
    READY = "ready"
    FAILED = "failed"


class QuestionType(str, enum.Enum):
    MCQ = "mcq"
    SHORT_ANSWER = "short_answer"
    LONG_ANSWER = "long_answer"
    FILL_BLANK = "fill_blank"
    TRUE_FALSE = "true_false"
    DEFINITION = "definition"
    CONCEPTUAL = "conceptual"
    APPLICATION = "application"


class DifficultyLevel(str, enum.Enum):
    EASY = "easy"
    MEDIUM = "medium"
    HARD = "hard"


# ---------------------------------------------------------------------------
# User
# ---------------------------------------------------------------------------
class User(Base):
    __tablename__ = "users"

    id = Column(String, primary_key=True, default=new_uuid)
    username = Column(String(80), unique=True, nullable=False)
    email = Column(String(120), unique=True, nullable=False)
    hashed_password = Column(String(256), nullable=False)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    documents = relationship("Document", back_populates="owner", cascade="all, delete-orphan")
    quiz_sessions = relationship("QuizSession", back_populates="user", cascade="all, delete-orphan")


# ---------------------------------------------------------------------------
# Document
# ---------------------------------------------------------------------------
class Document(Base):
    __tablename__ = "documents"

    id = Column(String, primary_key=True, default=new_uuid)
    owner_id = Column(String, ForeignKey("users.id"), nullable=True)
    filename = Column(String(512), nullable=False)
    original_filename = Column(String(512), nullable=False)
    file_type = Column(String(20), nullable=False)
    file_size = Column(Integer, nullable=False)   # bytes
    file_path = Column(String(1024), nullable=False)
    status = Column(SAEnum(DocumentStatus), default=DocumentStatus.UPLOADED)
    page_count = Column(Integer, nullable=True)
    slide_count = Column(Integer, nullable=True)
    upload_date = Column(DateTime, default=datetime.utcnow)
    processed_date = Column(DateTime, nullable=True)
    error_message = Column(Text, nullable=True)

    owner = relationship("User", back_populates="documents")
    extracted_content = relationship("ExtractedContent", back_populates="document", cascade="all, delete-orphan")
    topics = relationship("Topic", back_populates="document", cascade="all, delete-orphan")
    questions = relationship("Question", back_populates="document", cascade="all, delete-orphan")


# ---------------------------------------------------------------------------
# ExtractedContent
# ---------------------------------------------------------------------------
class ExtractedContent(Base):
    __tablename__ = "extracted_content"

    id = Column(String, primary_key=True, default=new_uuid)
    document_id = Column(String, ForeignKey("documents.id"), nullable=False)
    page_number = Column(Integer, nullable=True)
    slide_number = Column(Integer, nullable=True)
    section_title = Column(String(512), nullable=True)
    content_text = Column(Text, nullable=False)
    content_type = Column(String(50), default="paragraph")  # paragraph, heading, table, bullet
    is_ocr = Column(Boolean, default=False)
    word_count = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)

    document = relationship("Document", back_populates="extracted_content")


# ---------------------------------------------------------------------------
# Topic
# ---------------------------------------------------------------------------
class Topic(Base):
    __tablename__ = "topics"

    id = Column(String, primary_key=True, default=new_uuid)
    document_id = Column(String, ForeignKey("documents.id"), nullable=False)
    name = Column(String(256), nullable=False)
    keywords = Column(JSON, default=list)
    relevance_score = Column(Float, default=0.0)
    created_at = Column(DateTime, default=datetime.utcnow)

    document = relationship("Document", back_populates="topics")
    questions = relationship("Question", back_populates="topic")


# ---------------------------------------------------------------------------
# Question
# ---------------------------------------------------------------------------
class Question(Base):
    __tablename__ = "questions"

    id = Column(String, primary_key=True, default=new_uuid)
    document_id = Column(String, ForeignKey("documents.id"), nullable=False)
    topic_id = Column(String, ForeignKey("topics.id"), nullable=True)
    question_text = Column(Text, nullable=False)
    question_type = Column(SAEnum(QuestionType), nullable=False)
    difficulty = Column(SAEnum(DifficultyLevel), default=DifficultyLevel.MEDIUM)
    source_text = Column(Text, nullable=True)
    source_page = Column(Integer, nullable=True)
    source_slide = Column(Integer, nullable=True)
    needs_review = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    document = relationship("Document", back_populates="questions")
    topic = relationship("Topic", back_populates="questions")
    answer = relationship("Answer", back_populates="question", uselist=False, cascade="all, delete-orphan")
    mcq_options = relationship("MCQOption", back_populates="question", cascade="all, delete-orphan")
    quiz_questions = relationship("QuizQuestion", back_populates="question")


# ---------------------------------------------------------------------------
# Answer
# ---------------------------------------------------------------------------
class Answer(Base):
    __tablename__ = "answers"

    id = Column(String, primary_key=True, default=new_uuid)
    question_id = Column(String, ForeignKey("questions.id"), nullable=False, unique=True)
    answer_text = Column(Text, nullable=False)
    explanation = Column(Text, nullable=True)
    key_points = Column(JSON, default=list)
    created_at = Column(DateTime, default=datetime.utcnow)

    question = relationship("Question", back_populates="answer")


# ---------------------------------------------------------------------------
# MCQOption
# ---------------------------------------------------------------------------
class MCQOption(Base):
    __tablename__ = "mcq_options"

    id = Column(String, primary_key=True, default=new_uuid)
    question_id = Column(String, ForeignKey("questions.id"), nullable=False)
    option_label = Column(String(5), nullable=False)   # A, B, C, D
    option_text = Column(Text, nullable=False)
    is_correct = Column(Boolean, default=False)

    question = relationship("Question", back_populates="mcq_options")


# ---------------------------------------------------------------------------
# QuizSession
# ---------------------------------------------------------------------------
class QuizSession(Base):
    __tablename__ = "quiz_sessions"

    id = Column(String, primary_key=True, default=new_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=True)
    document_id = Column(String, ForeignKey("documents.id"), nullable=True)
    title = Column(String(256), default="Quiz")
    total_questions = Column(Integer, default=0)
    time_limit_seconds = Column(Integer, nullable=True)
    started_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)
    score = Column(Integer, nullable=True)
    total_marks = Column(Integer, nullable=True)
    percentage = Column(Float, nullable=True)
    is_completed = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="quiz_sessions")
    quiz_questions = relationship("QuizQuestion", back_populates="session", cascade="all, delete-orphan")


# ---------------------------------------------------------------------------
# QuizQuestion
# ---------------------------------------------------------------------------
class QuizQuestion(Base):
    __tablename__ = "quiz_questions"

    id = Column(String, primary_key=True, default=new_uuid)
    session_id = Column(String, ForeignKey("quiz_sessions.id"), nullable=False)
    question_id = Column(String, ForeignKey("questions.id"), nullable=False)
    order_index = Column(Integer, default=0)
    user_answer = Column(Text, nullable=True)
    is_correct = Column(Boolean, nullable=True)
    time_taken_seconds = Column(Integer, nullable=True)
    answered_at = Column(DateTime, nullable=True)

    session = relationship("QuizSession", back_populates="quiz_questions")
    question = relationship("Question", back_populates="quiz_questions")
