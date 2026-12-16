"""Grading, spaced repetition (FSRS) and streaks. Pure functions so they are easy to test.
See docs/RESEARCH.md for why each rule is the way it is."""
import math
from datetime import date, datetime, timedelta, timezone

PASS_GRADE = 7  # chapter test grade (80%) needed to unlock the next chapter

# (minimum accuracy %, grade), from docs/RESEARCH.md section 6
_RUBRIC = [(100, 10), (95, 9), (90, 8), (80, 7), (70, 6), (60, 5), (50, 4), (40, 3), (25, 2), (0, 1)]


def grade(correct: int, total: int) -> int:
    if total <= 0:
        return 1
    pct = 100 * max(0, min(correct, total)) / total
    return next(g for floor, g in _RUBRIC if pct >= floor)


# FSRS-4.5 default weights. Answers are binary here: correct = Good (3), wrong = Again (1).
# shortcut: default weights for everyone; fit per-user weights once a learner has ~1000 reviews.
W = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367,
     1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755]
DECAY, FACTOR = -0.5, 19 / 81  # with these, an interval of S days means 90% predicted recall


def _clamp_d(d: float) -> float:
    return min(10.0, max(1.0, d))


def _init_d(g: int) -> float:
    return W[4] - (g - 3) * W[5]


def srs_update(state: dict | None, correct: bool, now: datetime) -> dict:
    g = 3 if correct else 1
    if not state or not state.get("stability"):
        s, d = W[g - 1], _clamp_d(_init_d(g))
        lapses = 0 if correct else 1
    else:
        s, d, lapses = float(state["stability"]), float(state["difficulty"]), int(state.get("lapses", 0))
        last = datetime.fromisoformat(state["last"])
        elapsed = max(0.0, (now - last).total_seconds() / 86400)
        r = (1 + FACTOR * elapsed / s) ** DECAY
        d = _clamp_d(W[7] * _init_d(4) + (1 - W[7]) * (d - W[6] * (g - 3)))  # mean reversion toward an Easy start
        if correct:
            s = s * (math.exp(W[8]) * (11 - d) * s ** -W[9] * (math.exp(W[10] * (1 - r)) - 1) + 1)
        else:
            s = min(s, W[11] * d ** -W[12] * ((s + 1) ** W[13] - 1) * math.exp(W[14] * (1 - r)))
            lapses += 1
    due = now + (timedelta(days=max(1, round(s))) if correct else timedelta(minutes=10))
    return {"stability": round(s, 4), "difficulty": round(d, 4), "lapses": lapses,
            "reps": int((state or {}).get("reps", 0)) + 1, "last": _utc(now), "due": _utc(due)}


def _utc(t: datetime) -> str:
    return t.astimezone(timezone.utc).isoformat()


def streak_update(last_day: str | None, streak: int, today: str) -> int:
    """Days are the learner's local dates (YYYY-MM-DD). One missed day is forgiven (research: forgiving streaks)."""
    if last_day == today:
        return max(streak, 1)
    if last_day and 1 <= (date.fromisoformat(today) - date.fromisoformat(last_day)).days <= 2:
        return streak + 1
    return 1


def xp_for(grade_: int, kind: str) -> int:
    return grade_ * (30 if kind == "chapter_test" else 10)
