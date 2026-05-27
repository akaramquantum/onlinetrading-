"""
Rule-based sentiment analysis for Arabic and English financial text.
Uses financial keyword lexicons. No ML model required — fast and auditable.
"""
import re
from typing import Tuple

# Arabic financial positive keywords
AR_POSITIVE = [
    "ارتفع", "صعد", "نمو", "ربح", "أرباح", "إيجابي", "قوي", "زيادة", "تحسن",
    "فرصة", "محفزات", "طفرة", "فائدة", "عائد", "توزيعات", "شراء", "طلب قوي",
    "اندماج", "استحواذ", "عقد جديد", "توسع", "نجاح", "تفوق", "أعلى مستوى",
    "فوق التوقعات", "أعلى", "تضاعف", "قفز", "ارتداد", "انتعاش",
]

AR_NEGATIVE = [
    "انخفض", "هبط", "خسارة", "سلبي", "ضعف", "تراجع", "ضغط", "بيع", "مخاوف",
    "أزمة", "ديون", "مخاطر", "تحقيق", "غرامة", "خسائر", "إفلاس", "تعثر",
    "تخفيض", "إيقاف", "توقف", "احتجاز", "خسارة متوقعة", "تحت التوقعات",
    "أدنى مستوى", "أدنى", "انهيار", "أسوأ", "مشكلة", "رسوم",
]

EN_POSITIVE = [
    "rise", "surge", "gain", "profit", "growth", "positive", "strong", "increase",
    "improve", "opportunity", "buy", "acquisition", "merger", "contract", "expand",
    "beat expectations", "record high", "rally", "recovery", "rebound", "above",
    "dividend", "yield", "recommend", "upgrade",
]

EN_NEGATIVE = [
    "fall", "drop", "loss", "decline", "negative", "weak", "decrease", "concern",
    "crisis", "debt", "risk", "investigation", "fine", "penalty", "bankrupt",
    "suspend", "halt", "arrest", "miss expectations", "record low", "crash",
    "below", "downgrade", "sell", "layoff", "fraud",
]

# Rumor / speculation keywords
RUMOR_KEYWORDS_AR = [
    "مصادر", "يُقال", "شائعة", "توقعات", "قيل", "يُتوقع أن", "على المضاربة",
    "تكهنات", "لم يُؤكد", "غير رسمي", "هناك حديث", "بلغنا", "يحكى",
]

RUMOR_KEYWORDS_EN = [
    "rumor", "speculation", "sources say", "allegedly", "reportedly", "unconfirmed",
    "whispers", "expected to", "might", "could be", "insider", "unverified",
]


def analyze_sentiment(text: str, language: str = "ar") -> Tuple[str, float]:
    """
    Returns (sentiment_label, score) where:
    - sentiment_label: 'positive' | 'negative' | 'neutral'
    - score: float -1.0 (very negative) to +1.0 (very positive)

    This is decision-support analysis only, not financial advice.
    All investments involve risk.
    """
    text_lower = text.lower()
    if language == "ar":
        pos_hits = sum(1 for kw in AR_POSITIVE if kw in text_lower)
        neg_hits = sum(1 for kw in AR_NEGATIVE if kw in text_lower)
    else:
        pos_hits = sum(1 for kw in EN_POSITIVE if kw in text_lower)
        neg_hits = sum(1 for kw in EN_NEGATIVE if kw in text_lower)

    total = pos_hits + neg_hits
    if total == 0:
        return "neutral", 0.0

    score = (pos_hits - neg_hits) / total
    if score > 0.1:
        label = "positive"
    elif score < -0.1:
        label = "negative"
    else:
        label = "neutral"
    return label, round(score, 4)


def is_rumor(text: str, language: str = "ar") -> bool:
    """Returns True if text contains rumor/speculation keywords."""
    text_lower = text.lower()
    keywords = RUMOR_KEYWORDS_AR if language == "ar" else RUMOR_KEYWORDS_EN
    return any(kw in text_lower for kw in keywords)


def is_likely_spam(text: str) -> bool:
    """
    Simple spam detection: very short text, excessive repetition,
    or typical spam patterns.
    """
    if len(text.strip()) < 15:
        return True
    words = text.split()
    if len(words) > 3:
        unique_ratio = len(set(words)) / len(words)
        if unique_ratio < 0.3:
            return True
    spam_patterns = [
        r"(?:واتس|whatsapp|telegram|تيليجرام).{0,30}(?:\d{7,})",
        r"(?:ربح|اربح|profit).{0,20}(?:\d+%)",
        r"(?:اشترك|subscribe).{0,30}(?:قناة|channel)",
    ]
    for pattern in spam_patterns:
        if re.search(pattern, text, re.IGNORECASE):
            return True
    return False


def compute_hype_score(post_count: int, pos_ratio: float, neg_ratio: float,
                       avg_sentiment: float, volume_ratio: float) -> float:
    """
    Composite hype score 0-100.
    High hype = many posts + strong positive sentiment + volume spike.

    This is decision-support analysis only, not financial advice.
    All investments involve risk.
    """
    volume_component = min(post_count / 20.0, 1.0) * 40        # 0-40 based on volume
    sentiment_component = abs(avg_sentiment) * 30               # 0-30 based on strength
    imbalance = abs(pos_ratio - neg_ratio) * 30                 # 0-30 based on imbalance
    hype = volume_component + sentiment_component + imbalance
    if volume_ratio > 2.0:
        hype = min(hype * 1.2, 100.0)
    return round(min(hype, 100.0), 2)


def compute_rumor_risk_score(hype_score: float, has_recent_disclosure: bool,
                             rumor_keyword_ratio: float) -> Tuple[float, bool, str]:
    """
    Returns (rumor_risk_score 0-100, is_rumor_risk bool, reason str).
    High rumor risk = high hype + no recent disclosure + rumor keywords.

    This is decision-support analysis only, not financial advice.
    All investments involve risk.
    """
    score = 0.0
    reasons = []

    if hype_score > 60 and not has_recent_disclosure:
        score += 50
        reasons.append("High social hype with no recent official disclosure")
    elif hype_score > 40 and not has_recent_disclosure:
        score += 30
        reasons.append("Elevated social activity without official confirmation")

    if rumor_keyword_ratio > 0.3:
        score += 30
        reasons.append(f"High rumor keyword density ({rumor_keyword_ratio:.0%})")
    elif rumor_keyword_ratio > 0.1:
        score += 15
        reasons.append("Some speculation language detected")

    if has_recent_disclosure:
        score = max(0, score - 20)
        reasons.append("Official disclosure found — reduces rumor risk")

    score = round(min(score, 100.0), 2)
    is_risk = score >= 40
    reason = "; ".join(reasons) if reasons else "Normal social activity"
    return score, is_risk, reason
