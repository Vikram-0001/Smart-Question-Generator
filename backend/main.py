"""
SmartQGen — FastAPI Application Entry Point
"""

import logging
import sys
import os

# Add project root to path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import JSONResponse
from contextlib import asynccontextmanager

from backend.config import settings
from backend.database.connection import init_db
from backend.routes import upload, documents, generation, questions, quiz, export

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup / shutdown lifecycle."""
    logger.info("Starting SmartQGen...")
    init_db()
    logger.info("Database initialized.")

    # Pre-load models in background (non-blocking startup)
    import threading
    def _load():
        try:
            from backend.services.question_generator import preload_models
            preload_models()
        except Exception as e:
            logger.warning(f"Model pre-load warning: {e}")
    threading.Thread(target=_load, daemon=True).start()

    yield
    logger.info("SmartQGen shutting down.")


app = FastAPI(
    title="SmartQGen API",
    description="AI-Powered Automatic Question Generation Platform",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/api/docs",
    redoc_url="/api/redoc",
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS + ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# API routes
app.include_router(upload.router, prefix="/api")
app.include_router(documents.router, prefix="/api")
app.include_router(generation.router, prefix="/api")
app.include_router(questions.router, prefix="/api")
app.include_router(quiz.router, prefix="/api")
app.include_router(export.router, prefix="/api")


# Dashboard stats endpoint
from fastapi import Depends
from sqlalchemy.orm import Session
from backend.database.connection import get_db
from backend.database.crud import get_dashboard_stats


@app.get("/api/dashboard", tags=["Dashboard"])
def dashboard(db: Session = Depends(get_db)):
    stats = get_dashboard_stats(db)
    return {
        "total_documents": stats["total_documents"],
        "total_questions": stats["total_questions"],
        "total_quizzes_attempted": stats["total_quizzes_attempted"],
        "recent_documents": [
            {
                "id": d.id,
                "filename": d.original_filename,
                "file_type": d.file_type,
                "status": d.status,
                "upload_date": d.upload_date.isoformat() if d.upload_date else None,
            }
            for d in stats["recent_documents"]
        ],
        "recent_questions": [
            {
                "id": q.id,
                "question": q.question_text[:100],
                "type": q.question_type,
                "difficulty": q.difficulty,
            }
            for q in stats["recent_questions"]
        ],
    }


@app.get("/api/health", tags=["Health"])
def health():
    return {"status": "ok", "app": settings.APP_NAME, "version": settings.APP_VERSION}


# Serve frontend static files
frontend_dist = os.path.join(os.path.dirname(__file__), "..", "frontend", "dist")
if os.path.exists(frontend_dist):
    app.mount("/", StaticFiles(directory=frontend_dist, html=True), name="static")
else:
    @app.get("/")
    def root():
        return {"message": "SmartQGen API running. Frontend not built yet. See /api/docs"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "backend.main:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=settings.DEBUG,
        log_level="info",
    )
