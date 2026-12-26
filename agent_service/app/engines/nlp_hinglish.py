from __future__ import annotations

import re
from typing import Dict, List, Tuple

HINGLISH_MARKERS = {
    "kya",
    "meri",
    "mera",
    "hamari",
    "humari",
    "kar",
    "sakte",
    "sakta",
    "sakti",
    "hai",
    "hain",
    "nahi",
    "nahin",
    "kaise",
    "kitna",
    "kitni",
    "chahiye",
    "batao",
    "bataiye",
    "samjhao",
    "samjha",
    "mil",
    "milega",
    "kaun",
    "kaunse",
    "kaunsa",
    "kaunsi",
    "agar",
    "lekin",
    "par",
    "liye",
    "bina",
    "reject",
    "ho",
    "gaya",
    "diya",
    "karna",
    "bana",
    "sakte",
    "lagta",
    "kam",
    "zyada",
    "paisa",
    "crore",
    "lakh",
    "saal",
    "kagaz",
    "upay",
    "madad",
    "karen",
}

HINGLISH_PHRASE_MAP: List[Tuple[str, str]] = [
    ("qualify kar sakte hai", "qualify for tender"),
    ("qualify karegi", "qualify for tender"),
    ("qualify kar payenge", "qualify for tender"),
    ("kya lagta hai", "what is the assessment"),
    ("document missing", "missing documents"),
    ("kaunse document", "which documents"),
    ("kaun se document", "which documents"),
    ("kaunse kagaz", "which documents"),
    ("turnover kam hai", "turnover is below requirement"),
    ("turnover kitna chahiye", "minimum turnover required"),
    ("reject ho sakta hai", "risk of rejection"),
    ("reject kyon", "why rejected"),
    ("jv bana sakte", "form joint venture"),
    ("consortium bana", "form consortium"),
    ("jeetne ka chance", "winning probability"),
    ("winning chance", "winning probability"),
    ("tender dhundo", "find tenders"),
    ("tender chahiye", "find tenders"),
    ("audit kar", "audit compliance"),
    ("upload kar diya", "uploaded document"),
    ("dobara check karo", "reassess eligibility"),
]


def detect_language(text: str) -> str:
    tokens = set(re.findall(r"[a-zA-Z]+", text.lower()))
    hits = tokens.intersection(HINGLISH_MARKERS)
    if len(hits) >= 2:
        return "hinglish"
    if len(hits) == 1 and any(w in text.lower() for w in ("kya ", "mera ", "meri ", "chahiye", "batao", "karna")):
        return "hinglish"
    return "en"


def normalize_problem_query(text: str) -> Dict[str, object]:
    lower = text.lower().strip()
    language = detect_language(text)
    normalized = lower
    for src, dst in HINGLISH_PHRASE_MAP:
        normalized = normalized.replace(src, dst)

    intent = "general_problem_solving"
    if any(k in normalized for k in ("find tender", "suitable tender", "opportunities", "business ke liye tender", "matching tender")):
        intent = "tender_discovery"
    elif any(k in normalized for k in ("reassess", "re-check", "updated document", "uploaded", "dobara")):
        intent = "reassessment"
    elif any(k in normalized for k in ("alternative", "solution", "solve", "jv", "consortium", "turnover is below", "shortfall", "gap")):
        intent = "gap_resolution"
    elif any(k in normalized for k in ("reject", "risk", "penalty", "disqualif")):
        intent = "rejection_risk_analysis"
    elif any(k in normalized for k in ("winning probability", "win chance", "win rate", "probability")):
        intent = "probability_analysis"
    elif any(k in normalized for k in ("missing", "which documents", "checklist", "action plan", "steps")):
        intent = "document_readiness_plan"
    elif any(k in normalized for k in ("qualify", "eligible", "eligibility", "status")):
        intent = "eligibility_assessment"

    extracted_numbers: Dict[str, float] = {}
    turnover_m = re.search(r"(?:turnover|t\.?o\.?)\s*(?:is|of|hai|=|:)?\s*(?:inr|rs\.?|₹)?\s*([\d.]+)\s*(cr|crore|lakh|lakhs)?", lower)
    if turnover_m:
        val = float(turnover_m.group(1))
        unit = (turnover_m.group(2) or "cr").lower()
        if "lakh" in unit:
            val = round(val / 100.0, 2)
        extracted_numbers["turnoverCr"] = val

    exp_m = re.search(r"(\d+(?:\.\d+)?)\s*(?:years?|yrs?|saal)\s*(?:of\s*)?(?:experience|exp)?", lower)
    if exp_m:
        extracted_numbers["yearsExperience"] = float(exp_m.group(1))

    return {
        "language": language,
        "normalized_query": normalized,
        "intent": intent,
        "extracted_profile_hints": extracted_numbers,
    }
