"""
Export service — PDF and DOCX question paper generation.
"""

import os
import logging
from pathlib import Path
from datetime import datetime
from typing import List, Dict, Optional
from backend.config import settings

logger = logging.getLogger(__name__)


def export_questions_pdf(questions: List[Dict], title: str = "Question Paper",
                         include_answers: bool = False,
                         output_filename: str = None) -> str:
    """Generate a formatted PDF question paper. Returns file path."""
    try:
        from reportlab.lib.pagesizes import A4
        from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
        from reportlab.lib.units import cm
        from reportlab.lib import colors
        from reportlab.platypus import (SimpleDocTemplate, Paragraph, Spacer,
                                        Table, TableStyle, HRFlowable)
        from reportlab.lib.enums import TA_CENTER, TA_LEFT
    except ImportError:
        raise ImportError("reportlab is required: pip install reportlab")

    if not output_filename:
        ts = datetime.now().strftime("%Y%m%d_%H%M%S")
        output_filename = f"question_paper_{ts}.pdf"

    output_path = settings.EXPORT_DIR / output_filename
    doc = SimpleDocTemplate(str(output_path), pagesize=A4,
                            rightMargin=2*cm, leftMargin=2*cm,
                            topMargin=2*cm, bottomMargin=2*cm)

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle("title", parent=styles["Title"],
                                  fontSize=18, spaceAfter=6, textColor=colors.HexColor("#1a1a2e"))
    subtitle_style = ParagraphStyle("subtitle", parent=styles["Normal"],
                                    fontSize=11, spaceAfter=12, textColor=colors.HexColor("#555"))
    q_style = ParagraphStyle("question", parent=styles["Normal"],
                              fontSize=11, spaceAfter=4, leftIndent=10,
                              textColor=colors.HexColor("#111"))
    opt_style = ParagraphStyle("option", parent=styles["Normal"],
                               fontSize=10, spaceAfter=2, leftIndent=30,
                               textColor=colors.HexColor("#333"))
    ans_style = ParagraphStyle("answer", parent=styles["Normal"],
                               fontSize=10, spaceAfter=8, leftIndent=20,
                               textColor=colors.HexColor("#006400"),
                               backColor=colors.HexColor("#f0fff0"))

    story = []
    story.append(Paragraph("SmartQGen — AI-Powered Question Generator", subtitle_style))
    story.append(Paragraph(title, title_style))
    story.append(Paragraph(f"Generated on: {datetime.now().strftime('%B %d, %Y %H:%M')}", subtitle_style))
    story.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#ccc")))
    story.append(Spacer(1, 0.4*cm))
    story.append(Paragraph(f"Total Questions: {len(questions)}", subtitle_style))
    story.append(Spacer(1, 0.6*cm))

    for idx, q in enumerate(questions, 1):
        q_text = q.get("question", "")
        q_type = q.get("question_type", "")
        difficulty = q.get("difficulty", "medium").upper()

        story.append(Paragraph(
            f"<b>Q{idx}.</b> [{q_type.replace('_',' ').title()} | {difficulty}] {q_text}",
            q_style
        ))

        if q_type == "mcq" and q.get("options"):
            for opt in q["options"]:
                story.append(Paragraph(
                    f"({opt['label']}) {opt['text']}",
                    opt_style
                ))

        if include_answers and q.get("answer"):
            story.append(Paragraph(f"<b>Answer:</b> {q['answer']}", ans_style))
            if q.get("explanation"):
                story.append(Paragraph(f"<i>Explanation:</i> {q['explanation']}", ans_style))

        story.append(Spacer(1, 0.3*cm))

    doc.build(story)
    return str(output_path)


def export_questions_csv(questions: List[Dict], output_filename: str = None) -> str:
    """Export questions to CSV."""
    import csv
    if not output_filename:
        ts = datetime.now().strftime("%Y%m%d_%H%M%S")
        output_filename = f"questions_{ts}.csv"

    output_path = settings.EXPORT_DIR / output_filename
    fieldnames = ["number", "question", "type", "difficulty", "answer",
                  "option_a", "option_b", "option_c", "option_d", "correct_option",
                  "explanation", "source_ref"]

    with open(str(output_path), "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        for idx, q in enumerate(questions, 1):
            opts = {o["label"]: o["text"] for o in q.get("options", [])}
            correct_label = ""
            for o in q.get("options", []):
                if o.get("is_correct"):
                    correct_label = o["label"]
            row = {
                "number": idx,
                "question": q.get("question", ""),
                "type": q.get("question_type", ""),
                "difficulty": q.get("difficulty", ""),
                "answer": q.get("answer", ""),
                "option_a": opts.get("A", ""),
                "option_b": opts.get("B", ""),
                "option_c": opts.get("C", ""),
                "option_d": opts.get("D", ""),
                "correct_option": correct_label,
                "explanation": q.get("explanation", ""),
                "source_ref": q.get("source_ref", ""),
            }
            writer.writerow(row)

    return str(output_path)


def export_quiz_result_pdf(session: Dict, questions: List[Dict],
                            output_filename: str = None) -> str:
    """Generate quiz result PDF."""
    try:
        from reportlab.lib.pagesizes import A4
        from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
        from reportlab.lib.units import cm
        from reportlab.lib import colors
        from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
    except ImportError:
        raise ImportError("reportlab required: pip install reportlab")

    if not output_filename:
        ts = datetime.now().strftime("%Y%m%d_%H%M%S")
        output_filename = f"quiz_result_{ts}.pdf"

    output_path = settings.EXPORT_DIR / output_filename
    doc = SimpleDocTemplate(str(output_path), pagesize=A4,
                            rightMargin=2*cm, leftMargin=2*cm,
                            topMargin=2*cm, bottomMargin=2*cm)
    styles = getSampleStyleSheet()
    story = []

    story.append(Paragraph("SmartQGen — Quiz Result", styles["Title"]))
    story.append(Paragraph(f"Session: {session.get('title', 'Quiz')}", styles["Normal"]))
    story.append(Spacer(1, 0.3*cm))

    score_data = [
        ["Score", f"{session.get('score', 0)} / {session.get('total_marks', 0)}"],
        ["Percentage", f"{session.get('percentage', 0):.1f}%"],
        ["Questions", str(session.get('total_questions', 0))],
    ]
    t = Table(score_data, colWidths=[5*cm, 10*cm])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#e8e8f0")),
        ("FONTNAME", (0, 0), (-1, -1), "Helvetica"),
        ("FONTSIZE", (0, 0), (-1, -1), 11),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
        ("ROWBACKGROUNDS", (0, 0), (-1, -1), [colors.white, colors.HexColor("#f9f9f9")]),
    ]))
    story.append(t)
    story.append(Spacer(1, 0.6*cm))

    for i, q in enumerate(questions, 1):
        correct = q.get("is_correct", False)
        indicator = "✓" if correct else "✗"
        color_code = "#006400" if correct else "#8B0000"
        story.append(Paragraph(
            f"<font color='{color_code}'><b>{indicator}</b></font> <b>Q{i}.</b> {q.get('question','')}",
            styles["Normal"]
        ))
        if q.get("user_answer"):
            story.append(Paragraph(f"Your answer: {q['user_answer']}", styles["Normal"]))
        if not correct and q.get("correct_answer"):
            story.append(Paragraph(f"Correct answer: {q['correct_answer']}", styles["Normal"]))
        story.append(Spacer(1, 0.2*cm))

    doc.build(story)
    return str(output_path)
