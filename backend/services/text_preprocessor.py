"""
Text preprocessing pipeline — cleaning, normalization, sentence segmentation.
"""

import re
import unicodedata
import logging
from typing import List

logger = logging.getLogger(__name__)


def preprocess_text(text: str) -> str:
    """Full cleaning pipeline."""
    text = normalize_unicode(text)
    text = remove_control_chars(text)
    text = fix_whitespace(text)
    text = fix_punctuation(text)
    return text.strip()


def normalize_unicode(text: str) -> str:
    return unicodedata.normalize("NFKC", text)


def remove_control_chars(text: str) -> str:
    return re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", "", text)


def fix_whitespace(text: str) -> str:
    text = re.sub(r"\t", " ", text)
    text = re.sub(r" +", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text


def fix_punctuation(text: str) -> str:
    # Fix missing space after period
    text = re.sub(r"\.([A-Z])", r". \1", text)
    return text


def clean_for_generation(text: str, max_length: int = 400) -> str:
    """
    Clean and trim text to fit within model token budgets.
    Keeps complete sentences.
    """
    text = preprocess_text(text)
    words = text.split()
    if len(words) <= max_length:
        return text
    # Trim to max_length words, ending at a sentence boundary
    truncated = " ".join(words[:max_length])
    last_period = max(truncated.rfind("."), truncated.rfind("?"), truncated.rfind("!"))
    if last_period > len(truncated) // 2:
        return truncated[:last_period + 1]
    return truncated


def segment_sentences(text: str, min_len: int = 20) -> List[str]:
    """Split text into individual sentences."""
    # Simple rule-based sentence splitter
    text = re.sub(r"\n+", " ", text)
    sentences = re.split(r"(?<=[.!?])\s+(?=[A-Z])", text)
    return [s.strip() for s in sentences if len(s.strip()) >= min_len]


def extract_key_sentences(text: str, top_n: int = 10) -> List[str]:
    """
    Rank sentences by heuristic importance (length, keyword density).
    Returns top N sentences suitable for question generation.
    """
    sentences = segment_sentences(text)
    # Score by word count (longer = more content, up to a cap)
    scored = []
    for s in sentences:
        wc = len(s.split())
        # Favour 15–60 word sentences
        score = min(wc, 60) - abs(wc - 35)
        # Boost sentences with numbers / named entities (heuristic)
        if re.search(r"\d", s):
            score += 5
        if re.search(r"\b(is|are|was|were|means|defined|refers|consists|involves)\b", s, re.I):
            score += 8
        scored.append((score, s))

    scored.sort(key=lambda x: x[0], reverse=True)
    return [s for _, s in scored[:top_n]]
