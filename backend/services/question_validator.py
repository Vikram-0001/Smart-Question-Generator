"""
Question validation — filter low-quality outputs.
"""

import re
from typing import List, Dict


BAD_PATTERNS = [
    r"^\s*$",                       # empty
    r"^generate",                    # model artifacts
    r"^question:",
    r"^what is what",
    r"<[^>]+>",                     # HTML tags leaked through
]

MIN_QUESTION_WORDS = 4
MAX_QUESTION_WORDS = 60


def validate_question(question: str) -> bool:
    """Return True if question passes quality checks."""
    q = question.strip()
    if not q:
        return False
    words = q.split()
    if len(words) < MIN_QUESTION_WORDS or len(words) > MAX_QUESTION_WORDS:
        return False
    for pattern in BAD_PATTERNS:
        if re.search(pattern, q, re.IGNORECASE):
            return False
    # Must end with ? or be correctable
    if not q.endswith("?"):
        q += "?"
    return True


def filter_questions(questions: List[Dict]) -> List[Dict]:
    """Filter list of question dicts, ensuring quality."""
    valid = []
    seen_normalized = set()
    for item in questions:
        q_text = item.get("question", "").strip()
        if not validate_question(q_text):
            continue
        # Normalize for dedup
        normalized = re.sub(r"\s+", " ", q_text.lower()).strip("?").strip()
        if normalized in seen_normalized:
            continue
        seen_normalized.add(normalized)
        # Ensure trailing ?
        if not q_text.endswith("?"):
            item["question"] = q_text + "?"
        valid.append(item)
    return valid


def mark_needs_review(item: Dict) -> Dict:
    """Mark a question item as needing human review."""
    item["needs_review"] = True
    return item
