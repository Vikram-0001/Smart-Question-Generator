"""
Topic extraction using KeyBERT / TF-IDF fallback.
"""

import logging
import re
from typing import List, Dict
from collections import Counter

logger = logging.getLogger(__name__)

_keybert_model = None


def _get_keybert():
    global _keybert_model
    if _keybert_model is None:
        try:
            from keybert import KeyBERT
            _keybert_model = KeyBERT(model="all-MiniLM-L6-v2")
        except ImportError:
            logger.warning("KeyBERT not installed; falling back to TF-IDF topic extraction.")
    return _keybert_model


def extract_topics(text: str, num_topics: int = 8) -> List[Dict]:
    """
    Extract main topics from text.
    Returns list of {'name': str, 'keywords': list, 'relevance_score': float}
    """
    model = _get_keybert()
    if model:
        return _keybert_topics(model, text, num_topics)
    return _tfidf_topics(text, num_topics)


def _keybert_topics(model, text: str, num_topics: int) -> List[Dict]:
    try:
        keywords = model.extract_keywords(
            text,
            keyphrase_ngram_range=(1, 3),
            stop_words="english",
            top_n=num_topics * 2,
            diversity=0.5,
        )
        seen = set()
        topics = []
        for phrase, score in keywords:
            phrase_clean = phrase.strip().title()
            if phrase_clean.lower() in seen:
                continue
            seen.add(phrase_clean.lower())
            topics.append({
                "name": phrase_clean,
                "keywords": phrase.split(),
                "relevance_score": round(float(score), 4),
            })
            if len(topics) >= num_topics:
                break
        return topics
    except Exception as e:
        logger.error(f"KeyBERT topic extraction failed: {e}")
        return _tfidf_topics(text, num_topics)


def _tfidf_topics(text: str, num_topics: int) -> List[Dict]:
    """Simple TF-IDF / frequency fallback."""
    STOP = {
        "the", "a", "an", "and", "or", "but", "in", "on", "at", "to", "for",
        "of", "with", "by", "from", "as", "is", "was", "are", "were", "be",
        "been", "being", "have", "has", "had", "do", "does", "did", "this",
        "that", "these", "those", "it", "its", "which", "who", "what",
        "how", "when", "where", "why", "not", "no", "can", "will", "would",
        "could", "should", "may", "might", "also", "than", "then", "so",
    }
    words = re.findall(r"\b[a-zA-Z]{4,}\b", text.lower())
    filtered = [w for w in words if w not in STOP]
    freq = Counter(filtered)
    top = freq.most_common(num_topics * 3)
    # Group single words into 1-word topics
    topics = []
    seen = set()
    for word, count in top:
        word_title = word.title()
        if word_title.lower() in seen:
            continue
        seen.add(word_title.lower())
        score = round(count / max(len(words), 1), 4)
        topics.append({
            "name": word_title,
            "keywords": [word],
            "relevance_score": score,
        })
        if len(topics) >= num_topics:
            break
    return topics
