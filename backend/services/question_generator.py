"""
Transformer-based Question Generation Service.

Primary model: valhalla/t5-base-qg-hl  (T5 fine-tuned on SQuAD for QG)
Fallback: any seq2seq model that accepts "generate question: <context>"
"""

import logging
import re
from typing import List, Dict, Optional, Tuple
from backend.config import settings

logger = logging.getLogger(__name__)

# Module-level singletons — loaded once, reused across all requests
_qg_pipeline = None
_qa_pipeline = None


# ─────────────────────────── Model loading ──────────────────────────────────

def _get_qg_pipeline():
    """Load question-generation model & tokenizer (cached, compatible with transformers v4 & v5)."""
    global _qg_pipeline
    if _qg_pipeline is not None:
        return _qg_pipeline

    try:
        from transformers import AutoModelForSeq2SeqLM, AutoTokenizer
        import torch

        device = _select_device()
        logger.info(f"Loading QG model: {settings.QG_MODEL_NAME} on {device}")

        tokenizer = AutoTokenizer.from_pretrained(
            settings.QG_MODEL_NAME,
            cache_dir=str(settings.MODELS_CACHE_DIR),
        )
        model = AutoModelForSeq2SeqLM.from_pretrained(
            settings.QG_MODEL_NAME,
            cache_dir=str(settings.MODELS_CACHE_DIR),
        )
        model.to(device)
        model.eval()

        _qg_pipeline = (model, tokenizer, device)
        logger.info("QG model loaded successfully.")
    except Exception as e:
        logger.error(f"QG model load failed: {e}")
        _qg_pipeline = None

    return _qg_pipeline


def _get_qa_pipeline():
    """Load QA pipeline for answer extraction (cached)."""
    global _qa_pipeline
    if _qa_pipeline is not None:
        return _qa_pipeline

    try:
        from transformers import pipeline
        logger.info(f"Loading QA model: {settings.QA_MODEL_NAME}")
        _qa_pipeline = pipeline(
            "question-answering",
            model=settings.QA_MODEL_NAME,
            cache_dir=str(settings.MODELS_CACHE_DIR),
            device=0 if _select_device() == "cuda" else -1,
        )
        logger.info("QA model loaded successfully.")
    except Exception as e:
        logger.error(f"QA model load failed: {e}")
        _qa_pipeline = None

    return _qa_pipeline


def _select_device() -> str:
    if settings.DEVICE == "auto":
        try:
            import torch
            return "cuda" if torch.cuda.is_available() else "cpu"
        except ImportError:
            return "cpu"
    return settings.DEVICE


# ─────────────────────────── Core generation ────────────────────────────────

def generate_questions_from_text(
    text: str,
    num_questions: int = 5,
    question_type: str = "short_answer",
    difficulty: str = "medium",
    source_ref: Optional[Dict] = None,
    chunk_offset: int = 0,
    seen_questions: Optional[set] = None,
) -> List[Dict]:
    """
    Generate questions from a text passage.

    Returns list of:
      {
        'question': str,
        'answer': str,
        'explanation': str,
        'source_text': str,
        'difficulty': str,
        'question_type': str,
        'needs_review': bool,
      }
    """
    from backend.services.text_preprocessor import (
        preprocess_text, extract_key_sentences, clean_for_generation
    )
    from backend.utils.chunking import chunk_by_sentences, chunk_text, DuplicationFilter

    text = preprocess_text(text)
    if len(text.strip()) < 50:
        return []

    qg = _get_qg_pipeline()
    qa = _get_qa_pipeline()

    # Split into chunks that fit model context
    chunks = chunk_by_sentences(text, max_words=280, overlap_sentences=2)
    if not chunks:
        chunks = [text]

    # Rotate chunks by offset so different question types cover different sections
    if chunk_offset and len(chunks) > 1:
        shift = chunk_offset % len(chunks)
        chunks = chunks[shift:] + chunks[:shift]

    dedup = DuplicationFilter()
    if seen_questions:
        for sq in seen_questions:
            dedup.is_duplicate(sq)

    all_questions = []

    def _collect_from_chunks(chunk_list):
        for chunk in chunk_list:
            if len(all_questions) >= num_questions:
                break
            cleaned_chunk = clean_for_generation(chunk, max_length=350)
            if not cleaned_chunk:
                continue

            needed = num_questions - len(all_questions)
            generated = _run_qg_model(qg, cleaned_chunk, question_type, difficulty, max_per_chunk=min(5, max(3, needed)))

            for q_text in generated:
                if dedup.is_duplicate(q_text):
                    continue
                answer, explanation, needs_review = _extract_answer(qa, q_text, cleaned_chunk)
                item = {
                    "question": q_text,
                    "answer": answer,
                    "explanation": explanation,
                    "source_text": cleaned_chunk[:300],
                    "difficulty": difficulty,
                    "question_type": question_type,
                    "needs_review": needs_review,
                }
                if source_ref:
                    item.update(source_ref)
                all_questions.append(item)
                if seen_questions is not None:
                    seen_questions.add(q_text)
                if len(all_questions) >= num_questions:
                    break

    _collect_from_chunks(chunks)

    # If still short of num_questions, split into smaller windows to extract more distinct questions
    if len(all_questions) < num_questions and len(text.split()) > 120:
        fine_chunks = [c["text"] for c in chunk_text(text, chunk_size=140, overlap=20) if len(c["text"].strip()) > 50]
        if chunk_offset and len(fine_chunks) > 1:
            shift = (chunk_offset * 2) % len(fine_chunks)
            fine_chunks = fine_chunks[shift:] + fine_chunks[:shift]
        _collect_from_chunks(fine_chunks)

    return all_questions[:num_questions]


def _run_qg_model(qg_pipe, context: str, q_type: str, difficulty: str, max_per_chunk: int = 3) -> List[str]:
    """Format prompt and call T5 model."""
    if qg_pipe is None:
        return _fallback_generate(context, q_type, max_per_chunk=max_per_chunk)

    try:
        import torch
        model, tokenizer, device = qg_pipe
        # valhalla/t5-base-qg-hl expects: "generate question: <context>"
        prompt = f"generate question: {context}"
        num_seq = min(max_per_chunk, 5)
        inputs = tokenizer(
            prompt,
            return_tensors="pt",
            max_length=settings.MAX_INPUT_LENGTH,
            truncation=True,
        ).to(device)

        with torch.no_grad():
            output_ids = model.generate(
                **inputs,
                max_new_tokens=80,
                num_return_sequences=num_seq,
                num_beams=max(5, num_seq),
                early_stopping=True,
                no_repeat_ngram_size=2,
            )

        questions = []
        for ids in output_ids:
            q = tokenizer.decode(ids, skip_special_tokens=True).strip()
            q = _clean_generated_question(q)
            if q and len(q) > 10:
                questions.append(q)
        return questions
    except Exception as e:
        logger.error(f"QG model inference failed: {e}")
        return _fallback_generate(context, q_type, max_per_chunk=max_per_chunk)


def _extract_answer(qa_pipe, question: str, context: str) -> Tuple[str, str, bool]:
    """Use QA model to extract answer span from context."""
    if qa_pipe is None:
        return _fallback_answer(question, context)

    try:
        result = qa_pipe(question=question, context=context, max_answer_len=150)
        answer = result.get("answer", "").strip()
        score = result.get("score", 0.0)
        needs_review = score < 0.3
        explanation = f"The answer '{answer}' is supported by the source material." if answer else ""
        return answer, explanation, needs_review
    except Exception as e:
        logger.warning(f"QA extraction failed: {e}")
        return _fallback_answer(question, context)


def _fallback_generate(context: str, q_type: str, max_per_chunk: int = 5) -> List[str]:
    """
    Heuristic fallback when model unavailable —
    generates questions from key sentences.
    """
    from backend.services.text_preprocessor import extract_key_sentences
    sentences = extract_key_sentences(context, top_n=max_per_chunk + 3)
    questions = []
    for sent in sentences:
        words = sent.split()
        if len(words) < 5:
            continue
        if re.search(r"\b(is|are|was|were|means|defined as|refers to)\b", sent, re.I):
            # Definition style
            questions.append(f"What {sent[:60].lower()}?")
        elif q_type == "long_answer":
            questions.append(f"Discuss in detail: {sent[:100]}")
        else:
            questions.append(f"Explain the following: {sent[:100]}")
    return questions[:max_per_chunk]


def _fallback_answer(question: str, context: str) -> Tuple[str, str, bool]:
    """Return best matching sentence from context as fallback answer."""
    from backend.services.text_preprocessor import segment_sentences
    sentences = segment_sentences(context)
    if not sentences:
        return "See source material.", "", True
    # Pick longest sentence as proxy answer
    best = max(sentences, key=len, default="")
    return best[:300], "Answer extracted from source text.", True


def _clean_generated_question(text: str) -> str:
    text = text.strip()
    # Remove common prefixes left by model
    for prefix in ["question:", "Question:", "generate question:", "Q:"]:
        if text.lower().startswith(prefix.lower()):
            text = text[len(prefix):].strip()
    # Ensure it ends with ?
    if text and not text.endswith("?"):
        text = text + "?"
    return text


def preload_models():
    """Call at startup to warm up models."""
    logger.info("Pre-loading NLP models...")
    _get_qg_pipeline()
    _get_qa_pipeline()
    logger.info("Model pre-loading complete.")
