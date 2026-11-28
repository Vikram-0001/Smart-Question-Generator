"""
Text chunking and deduplication utilities.
"""

import re
import hashlib
from typing import List, Dict


def split_into_sentences(text: str) -> List[str]:
    """Split text into sentences using punctuation and newline boundaries."""
    # Split on sentence-ending punctuation or newlines (handles bullet-point PDFs/notes)
    raw_parts = re.split(r'(?<=[.!?])\s+|\n+', text.strip())
    return [s.strip() for s in raw_parts if len(s.strip()) > 20]


def chunk_text(text: str, chunk_size: int = 400, overlap: int = 50) -> List[Dict]:
    """
    Split text into word-based chunks with overlap.
    Returns list of {'text': str, 'start_word': int, 'end_word': int}
    """
    words = text.split()
    chunks = []
    start = 0
    while start < len(words):
        end = min(start + chunk_size, len(words))
        chunk_text_str = " ".join(words[start:end])
        chunks.append({
            "text": chunk_text_str,
            "start_word": start,
            "end_word": end,
        })
        if end == len(words):
            break
        start = end - overlap
    return chunks


def chunk_by_sentences(text: str, max_words: int = 400, overlap_sentences: int = 2) -> List[str]:
    """Chunk by sentence boundaries."""
    sentences = split_into_sentences(text)
    chunks = []
    current_chunk = []
    current_words = 0

    for i, sent in enumerate(sentences):
        word_count = len(sent.split())
        if current_words + word_count > max_words and current_chunk:
            chunks.append(" ".join(current_chunk))
            # overlap: keep last N sentences
            current_chunk = current_chunk[-overlap_sentences:]
            current_words = sum(len(s.split()) for s in current_chunk)
        current_chunk.append(sent)
        current_words += word_count

    if current_chunk:
        chunks.append(" ".join(current_chunk))

    valid_chunks = [c for c in chunks if len(c.strip()) > 50]
    # Fallback to word-based chunking if sentence splitting produced too few chunks for long text
    if len(valid_chunks) <= 1 and len(text.split()) > max_words:
        return [c["text"] for c in chunk_text(text, chunk_size=max_words, overlap=50) if len(c["text"].strip()) > 50]
    return valid_chunks


def text_hash(text: str) -> str:
    return hashlib.md5(text.strip().lower().encode()).hexdigest()


class DuplicationFilter:
    """Track and filter duplicate questions."""

    def __init__(self):
        self._seen_hashes = set()

    def is_duplicate(self, text: str, threshold: float = 0.85) -> bool:
        h = text_hash(text)
        if h in self._seen_hashes:
            return True
        self._seen_hashes.add(h)
        return False

    def reset(self):
        self._seen_hashes.clear()
