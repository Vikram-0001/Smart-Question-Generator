"""
MCQ Generation — produces 4-option MCQs with distractors.
"""

import re
import random
import logging
from typing import List, Dict, Optional

logger = logging.getLogger(__name__)

_DISTRACTOR_TEMPLATES = [
    "It is unrelated to {topic}.",
    "It refers to a completely different concept in {topic}.",
    "None of the above.",
    "All of the above.",
]


def generate_mcq(
    question: str,
    correct_answer: str,
    context: str,
    num_distractors: int = 3,
) -> Dict:
    """
    Generate MCQ with 1 correct + 3 distractor options.
    Returns:
      {
        'question': str,
        'options': [{'label':str,'text':str,'is_correct':bool}],
        'correct_label': str,
        'explanation': str,
      }
    """
    distractors = _generate_distractors(correct_answer, context, num_distractors)

    all_options = [correct_answer] + distractors[:3]
    random.shuffle(all_options)

    labels = ["A", "B", "C", "D"]
    options = []
    correct_label = "A"
    for i, opt in enumerate(all_options[:4]):
        label = labels[i]
        is_correct = (opt == correct_answer)
        if is_correct:
            correct_label = label
        options.append({"label": label, "text": opt, "is_correct": is_correct})

    # Ensure we have 4 options
    while len(options) < 4:
        label = labels[len(options)]
        options.append({"label": label, "text": "None of the above.", "is_correct": False})

    return {
        "question": question,
        "options": options,
        "correct_label": correct_label,
        "correct_answer": correct_answer,
        "explanation": f"The correct answer is {correct_label}: {correct_answer}",
    }


def _generate_distractors(correct_answer: str, context: str, n: int) -> List[str]:
    """
    Attempt model-based distractor generation, fall back to heuristics.
    """
    distractors = []

    # Strategy 1: Extract other noun phrases / sentences from context
    distractors += _context_distractors(correct_answer, context, n)

    # Strategy 2: Semantic distractor via wordnet synonyms/antonyms
    distractors += _wordnet_distractors(correct_answer, n)

    # Strategy 3: Generic fallbacks
    fallbacks = [
        "None of the above",
        "All of the above",
        "Cannot be determined from the given information",
        "Both (A) and (B)",
    ]
    distractors += fallbacks

    # Remove correct answer, deduplicate, truncate
    seen = {correct_answer.lower().strip()}
    unique = []
    for d in distractors:
        d_clean = d.strip()
        if d_clean.lower() not in seen and d_clean:
            seen.add(d_clean.lower())
            unique.append(d_clean)
        if len(unique) >= n:
            break
    return unique[:n]


def _context_distractors(correct: str, context: str, n: int) -> List[str]:
    """Extract candidate phrases from context that differ from the correct answer."""
    # Pull sentences from context
    sentences = re.split(r"(?<=[.!?])\s+", context)
    candidates = []
    for sent in sentences:
        words = sent.split()
        if 3 <= len(words) <= 20:
            phrase = sent.strip().rstrip(".")
            if correct.lower() not in phrase.lower() and len(phrase) > 5:
                candidates.append(phrase[:120])
    random.shuffle(candidates)
    return candidates[:n]


def _wordnet_distractors(correct: str, n: int) -> List[str]:
    """Use NLTK WordNet to get antonyms/hypernyms as distractors."""
    try:
        from nltk.corpus import wordnet
        words = correct.lower().split()
        distractors = set()
        for word in words[:2]:
            for syn in wordnet.synsets(word):
                for lemma in syn.lemmas():
                    # Antonyms
                    for ant in lemma.antonyms():
                        distractors.add(ant.name().replace("_", " ").title())
                    # Hyponyms (siblings conceptually)
                for hypo in syn.hyponyms():
                    name = hypo.name().split(".")[0].replace("_", " ").title()
                    if name.lower() != correct.lower():
                        distractors.add(name)
                if len(distractors) >= n * 2:
                    break
        return list(distractors)[:n]
    except Exception:
        return []
