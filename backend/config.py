"""
SmartQGen Configuration Module
Central configuration for all application settings.
"""

import os
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()

BASE_DIR = Path(__file__).resolve().parent.parent

class Settings:
    # App
    APP_NAME: str = "SmartQGen"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = os.getenv("DEBUG", "true").lower() == "true"

    # Server
    HOST: str = os.getenv("HOST", "0.0.0.0")
    PORT: int = int(os.getenv("PORT", 8000))

    # Database
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL",
        f"sqlite:///{BASE_DIR}/SmartQGen/smartqgen.db"
    )

    # File Storage
    UPLOAD_DIR: Path = BASE_DIR / "SmartQGen" / "uploads"
    EXPORT_DIR: Path = BASE_DIR / "SmartQGen" / "exports"
    MODELS_CACHE_DIR: Path = BASE_DIR / "SmartQGen" / "models_cache"

    # Upload limits
    MAX_FILE_SIZE_MB: int = int(os.getenv("MAX_FILE_SIZE_MB", 50))
    MAX_FILE_SIZE_BYTES: int = MAX_FILE_SIZE_MB * 1024 * 1024
    ALLOWED_EXTENSIONS: set = {".pdf", ".ppt", ".pptx", ".jpg", ".jpeg", ".png", ".docx", ".txt"}

    # NLP Models
    QG_MODEL_NAME: str = os.getenv("QG_MODEL_NAME", "valhalla/t5-base-qg-hl")
    QA_MODEL_NAME: str = os.getenv("QA_MODEL_NAME", "deepset/roberta-base-squad2")
    SENTENCE_MODEL_NAME: str = os.getenv("SENTENCE_MODEL_NAME", "all-MiniLM-L6-v2")
    DEVICE: str = os.getenv("DEVICE", "auto")  # auto, cpu, cuda

    # Question Generation
    DEFAULT_NUM_QUESTIONS: int = 10
    MAX_QUESTIONS_PER_REQUEST: int = 50
    CHUNK_SIZE: int = 512          # tokens per chunk
    CHUNK_OVERLAP: int = 64        # token overlap between chunks
    MAX_INPUT_LENGTH: int = 512    # max tokens for model input
    MAX_ANSWER_LENGTH: int = 128

    # Text Processing
    MIN_SENTENCE_LENGTH: int = 20   # chars
    MAX_SENTENCE_LENGTH: int = 1000

    # OCR
    TESSERACT_CMD: str = os.getenv("TESSERACT_CMD", "tesseract")

    # Security
    SECRET_KEY: str = os.getenv("SECRET_KEY", "smartqgen-dev-secret-key-change-in-production")
    CORS_ORIGINS: list = os.getenv("CORS_ORIGINS", "http://localhost:3000,http://localhost:5173,http://127.0.0.1:3000").split(",")

    def __init__(self):
        self.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
        self.EXPORT_DIR.mkdir(parents=True, exist_ok=True)
        self.MODELS_CACHE_DIR.mkdir(parents=True, exist_ok=True)
        os.environ["TRANSFORMERS_CACHE"] = str(self.MODELS_CACHE_DIR)
        os.environ["HF_HOME"] = str(self.MODELS_CACHE_DIR)


settings = Settings()
