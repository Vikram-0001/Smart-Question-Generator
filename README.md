# SmartQGen — AI-Powered Automatic Question Generation Platform

<div align="center">
  <h3>🧠 Upload a PDF → Choose Question Type & Count → Generate Questions with Transformers</h3>
  <p>Built with FastAPI · PyTorch · Hugging Face Transformers · React · Tailwind CSS</p>
</div>

---

## ✨ Features

| Feature | Description |
|---------|-------------|
| ⚡ **Single-Page Workflow** | Streamlined 3-step UI: Upload PDF → Select Type & Count → Generate & Export |
| 🚀 **One-Command Launch** | `python run.py` starts both the FastAPI backend and Vite React frontend together |
| 📄 **Document Support** | PDF (including scanned PDFs via OCR)|
| 🤖 **Transformer NLP Engine** | T5 (`valhalla/t5-base-qg-hl`) for question generation + RoBERTa (`deepset/roberta-base-squad2`) for answer extraction |
| ❓ **4 Question Types** | Multiple Choice (MCQ), Short Answer, Long Answer, and True / False |
| 🎯 **Smart MCQ Distractors** | Context-aware + WordNet-based distractor generation |
| 🎚️ **Difficulty & Count** | Easy / Medium / Hard difficulty and 5, 10, 15, 20, 30, or custom question counts |
| 📥 **Exports** | Download Question Paper (PDF), Questions + Answers (PDF), or CSV |

---

## 🚀 Quick Start

### Prerequisites

| Requirement | Version |
|-------------|---------|
| Python | ≥ 3.9 (tested on Python 3.14) |
| Node.js | ≥ 18 |
| Tesseract OCR | Optional (only needed for scanned PDFs / images) |
| CUDA | Optional (for GPU acceleration) |

---

### 1. One-Time Setup

```powershell
cd "d:\volume D\NLP project\project 2 with transformers\SmartQGen"

# Create and activate virtual environment
python -m venv venv
.\venv\Scripts\activate

# Upgrade pip & install backend dependencies
python -m pip install --upgrade pip
pip install -r requirements.txt

# Download NLTK WordNet data (used for MCQ distractors)
python -c "import nltk; nltk.download('wordnet'); nltk.download('omw-1.4')"

# Create environment configuration
copy .env.example .env

# Install frontend dependencies
cd frontend
npm install
cd ..
```

*(Optional)* Pre-download the Hugging Face models (~1.4 GB) into `models_cache/` before first use:
```powershell
python scripts/download_models.py
```

---

### 2. Run Backend + Frontend with One Command

From `SmartQGen/` (with `venv` activated):

```powershell
python run.py
```

This launches both servers together and stops both cleanly when you press `Ctrl+C`:
- **Frontend UI:** http://localhost:3000
- **Backend API:** http://localhost:8000
- **Interactive API Docs:** http://localhost:8000/api/docs

*(To run only the backend: `python run.py --backend-only`)*

---

## 🖥️ How to Use

1. **Upload PDF** — Drag and drop (or browse) a PDF on the home page. It uploads automatically and shows live extraction progress (`uploaded` → `extracting` → `cleaning` → `analyzing` → `ready`), with an option to preview the extracted text.
2. **Select Question Type & Number of Questions** — Pick one or more types (**Multiple Choice (MCQ)**, **Short Answer**, **Long Answer**, **True / False**), choose the count (`5`, `10`, `15`, `20`, `30`, or `Custom`), and select difficulty (`Easy`, `Medium`, `Hard`).
3. **Generate & Export** — Click **Generate Questions**. View questions, MCQ options, and toggleable answers/explanations directly on the page, or export as **PDF**, **PDF + Answers**, or **CSV**.

---

## 📁 Project Structure

```
SmartQGen/
├── run.py                         # One-command launcher (Backend + Frontend)
├── requirements.txt               # Python dependencies (Python 3.14 compatible)
├── .env.example                   # Environment variable template
├── README.md
├── scripts/
│   ├── download_models.py         # Pre-download Hugging Face models
│   └── init_db.py                 # Initialize SQLite/PostgreSQL tables
├── backend/
│   ├── main.py                    # FastAPI app entry point & static serving
│   ├── config.py                  # Settings loaded from .env
│   ├── routes/
│   │   ├── upload.py              # File upload & status polling
│   │   ├── documents.py           # Document metadata & extracted content
│   │   ├── generation.py          # Question generation endpoints
│   │   ├── questions.py           # Question CRUD
│   │   ├── quiz.py                # Quiz API endpoints
│   │   └── export.py              # PDF & CSV export endpoints
│   ├── services/
│   │   ├── document_processor.py  # Background extraction & topic pipeline
│   │   ├── pdf_extractor.py       # pdfplumber + OCR fallback
│   │   ├── ppt_extractor.py       # Slide-by-slide PPTX extraction
│   │   ├── image_ocr.py           # Tesseract OCR
│   │   ├── docx_extractor.py      # DOCX & TXT extraction
│   │   ├── text_preprocessor.py   # Text cleaning & sentence scoring
│   │   ├── topic_extractor.py     # KeyBERT / TF-IDF topic extraction
│   │   ├── question_generator.py  # T5 seq2seq inference (AutoModelForSeq2SeqLM)
│   │   ├── answer_generator.py    # Long answer & True/False generation
│   │   ├── mcq_generator.py       # MCQ & distractor generation
│   │   ├── question_validator.py  # Quality filtering & deduplication
│   │   └── export_service.py      # ReportLab PDF & CSV exports
│   ├── database/
│   │   ├── connection.py          # SQLAlchemy engine & session
│   │   ├── schemas.py             # ORM models
│   │   └── crud.py                # Database CRUD helpers
│   └── utils/
│       ├── chunking.py            # Sentence/newline & word-window chunking
│       └── file_validation.py     # File type, size & filename sanitization
└── frontend/
    ├── package.json
    ├── vite.config.js
    ├── tailwind.config.js
    └── src/
        ├── App.jsx                # Single-page router
        ├── pages/
        │   └── OnePageApp.jsx     # Main 3-step PDF → Questions UI
        ├── utils/api.js           # Axios API client
        └── styles/globals.css     # Dark glassmorphism Tailwind styles
```

---

## ⚙️ Configuration (`.env`)

```env
QG_MODEL_NAME=valhalla/t5-base-qg-hl
QA_MODEL_NAME=deepset/roberta-base-squad2
SENTENCE_MODEL_NAME=all-MiniLM-L6-v2
DEVICE=auto                        # auto | cpu | cuda
MAX_FILE_SIZE_MB=50
TESSERACT_CMD=tesseract
DATABASE_URL=sqlite:///./smartqgen.db
```

---

## 🔌 Key API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/health` | Health check |
| `POST` | `/api/upload/` | Upload document(s) and start background extraction |
| `GET` | `/api/upload/status/{id}` | Poll document processing status |
| `GET` | `/api/documents/{id}/content` | Fetch extracted text blocks |
| `POST` | `/api/generate/from-document` | Generate questions from an uploaded document |
| `POST` | `/api/generate/from-text` | Generate questions from raw text |
| `GET` | `/api/export/questions/pdf` | Export question paper as PDF |
| `GET` | `/api/export/questions/csv` | Export questions as CSV |

---

## 🛠️ Troubleshooting

| Issue | Solution |
|-------|----------|
| `tesseract not found` | Install Tesseract OCR and set `TESSERACT_CMD` in `.env` (only needed for scanned PDFs/images) |
| First generation is slow | First run downloads ~1.4 GB of model weights; run `python scripts/download_models.py` ahead of time |
| `CUDA out of memory` | Set `DEVICE=cpu` in `.env` |
| `sentencepiece` build error on Python 3.14 | Ensure `sentencepiece>=0.2.1` is used (already set in `requirements.txt`) |
