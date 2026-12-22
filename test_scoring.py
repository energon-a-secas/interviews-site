"""
Interview Vibes — Scoring Logic Tests

Replicates the scoring algorithm from index.html and tests
various candidate profiles to validate scoring, verdicts, and report
generation logic.

Run: python test_scoring.py
"""

import unittest
from dataclasses import dataclass, field
from typing import Optional


# ── Scoring engine (mirrors index.html logic) ──

CATEGORIES = {
    "comm":  {"questions": ["comm-1", "comm-2", "comm-3"],    "name": "Communication & Clarity",    "short": "Communication"},
    "story": {"questions": ["story-1", "story-2", "story-3"], "name": "Story Consistency",          "short": "Consistency"},
    "tech":  {"questions": ["tech-1", "tech-2", "tech-3"],    "name": "Technical Credibility",      "short": "Technical"},
    "own":   {"questions": ["own-1", "own-2", "own-3"],       "name": "Ownership & Accountability", "short": "Ownership"},
    "solve": {"questions": ["solve-1", "solve-2", "solve-3"], "name": "Problem-Solving & Pressure", "short": "Problem-Solving"},
    "vibe":  {"questions": ["vibe-1", "vibe-2", "vibe-3"],    "name": "The Vibe",                   "short": "Vibe"},
}

ALL_QUESTIONS = []
for cat in CATEGORIES.values():
    ALL_QUESTIONS.extend(cat["questions"])

PROBE_QUESTIONS = ["tech-p1", "tech-p2", "own-p1", "solve-p1", "solve-p2", "solve-p3", "solve-p4", "solve-p5"]

VERDICTS = [
    {"min": 83, "label": "Mostly strong ratings",  "cls": "verdict-strong-pass"},
    {"min": 67, "label": "More strong than weak",   "cls": "verdict-likely-pass"},
    {"min": 50, "label": "Mixed ratings",    "cls": "verdict-borderline"},
    {"min": 33, "label": "More weak than strong",      "cls": "verdict-unlikely"},
    {"min": 0,  "label": "Mostly weak ratings",       "cls": "verdict-no-pass"},
]


# ── Piece Profile matching (mirrors index.html logic) ──

DIMENSION_MAP = {
    "tech": "Power", "comm": "Range", "story": "Foresight",
    "own": "Insight", "vibe": "Versatility", "solve": "Speed",
}
DIMENSION_ORDER = ["Power", "Range", "Foresight", "Insight", "Versatility", "Speed"]
DIM_TO_CAT = {v: k for k, v in DIMENSION_MAP.items()}

PIECE_PROFILES = {
    "queen":  {"Power": "high", "Range": "high", "Foresight": "high", "Insight": "high", "Versatility": "high", "Speed": "high"},
    "rook":   {"Power": "high", "Range": "low", "Foresight": "low", "Insight": "medium", "Versatility": "low", "Speed": "high"},
    "bishop": {"Power": "low", "Range": "medium", "Foresight": "high", "Insight": "high", "Versatility": "medium", "Speed": "low"},
    "knight": {"Power": "medium", "Range": "high", "Foresight": "medium", "Insight": "medium", "Versatility": "high", "Speed": "medium"},
    "pawn":   {"Power": "low", "Range": "low", "Foresight": "low", "Insight": "low", "Versatility": "low", "Speed": "low"},
}


def dim_match_score(actual: int, expected: str) -> int:
    """Score how well an actual category score matches the expected level."""
    if expected == "high":
        return 2 if actual >= 5 else (1 if actual >= 4 else 0)
    if expected == "medium":
        return 2 if 3 <= actual <= 4 else (1 if actual in (2, 5) else 0)
    # low
    return 2 if actual <= 2 else (1 if actual == 3 else 0)


def calculate_piece_matches(category_scores: dict) -> dict:
    """Calculate match percentage for each piece based on category scores."""
    matches = {}
    for piece, dims in PIECE_PROFILES.items():
        total = sum(
            dim_match_score(category_scores[DIM_TO_CAT[dim]], dims[dim])
            for dim in DIMENSION_ORDER
        )
        matches[piece] = round((total / 12) * 100)
    return matches


def get_verdict(pct: int) -> dict:
    for v in VERDICTS:
        if pct >= v["min"]:
            return v
    return VERDICTS[-1]


def calculate_score(answers: dict) -> dict:
    """
    Takes a dict of {question_name: score} and returns full assessment.
    Scores must be 0, 1, or 2. A missing question is unrated: its category
    has no score, and the whole session has no percentage or band.
    """
    category_scores = {}
    for cat_key, cat in CATEGORIES.items():
        values = [answers.get(q) for q in cat["questions"]]
        category_scores[cat_key] = None if None in values else sum(values)

    rated = [answers[q] for q in ALL_QUESTIONS if answers.get(q) is not None]
    complete = len(rated) == len(ALL_QUESTIONS)
    total = sum(rated)
    pct = round((total / 36) * 100) if complete else None
    verdict = get_verdict(pct) if complete else {"label": None, "cls": None}
    known = {k: v for k, v in category_scores.items() if v is not None}

    # Determine probe recommendations
    tech_weak = any(answers.get(q) == 0 for q in CATEGORIES["tech"]["questions"])
    own_weak = any(answers.get(q) == 0 for q in CATEGORIES["own"]["questions"])
    solve_weak = any(answers.get(q) == 0 for q in CATEGORIES["solve"]["questions"])

    # Probe scores (if provided)
    probe_scores = {}
    for pq in PROBE_QUESTIONS:
        if pq in answers:
            probe_scores[pq] = answers[pq]

    # Strengths and concerns
    strengths = [cat_key for cat_key, s in known.items() if s >= 5]
    concerns = [cat_key for cat_key, s in known.items() if s <= 2]
    weak_cats = [cat_key for cat_key, s in known.items() if s <= 3]

    # Piece profile matching
    piece_matches = calculate_piece_matches(category_scores) if complete else None
    best_piece = max(piece_matches, key=piece_matches.get) if complete else None

    return {
        "total": total,
        "rated": len(rated),
        "complete": complete,
        "max": 36,
        "percentage": pct,
        "verdict": verdict["label"],
        "verdict_cls": verdict["cls"],
        "category_scores": category_scores,
        "strengths": strengths,
        "concerns": concerns,
        "weak_categories": weak_cats,
        "tech_probe_recommended": tech_weak,
        "own_probe_recommended": own_weak,
        "solve_probe_recommended": solve_weak,
        "probe_scores": probe_scores,
        "piece_matches": piece_matches,
        "best_piece": best_piece,
    }


# ── Candidate profiles ──

def make_profile(name: str, answers: dict, description: str = "") -> dict:
    """Helper to create a named candidate profile."""
    return {"name": name, "answers": answers, "description": description}


# All questions score 2 (best)
STRONG_CANDIDATE = make_profile(
    "Strong Candidate",
    {q: 2 for q in ALL_QUESTIONS},
    "Excellent across the board — should be a clear pass"
)

# All questions score 1 (neutral default)
NEUTRAL_CANDIDATE = make_profile(
    "Neutral Candidate",
    {q: 1 for q in ALL_QUESTIONS},
    "Perfectly average — the default state"
)

# All questions score 0 (worst)
WEAK_CANDIDATE = make_profile(
    "Weak Candidate",
    {q: 0 for q in ALL_QUESTIONS},
    "Fails on every dimension"
)

# High technical surface knowledge but no real ownership or depth
AI_ONLY_CANDIDATE = make_profile(
    "AI-Only Candidate",
    {
        "comm-1": 2, "comm-2": 2, "comm-3": 1,   # Communicates well (AI helps with phrasing)
        "story-1": 1, "story-2": 0, "story-3": 0, # Story falls apart under probing
        "tech-1": 1, "tech-2": 0, "tech-3": 0,    # Surface knowledge, no depth beyond rehearsed
        "own-1": 0, "own-2": 0, "own-3": 0,       # Can't distinguish own work — because there isn't much
        "solve-1": 0, "solve-2": 0, "solve-3": 1,  # Freezes on unknowns, somewhat engaged
        "vibe-1": 1, "vibe-2": 1, "vibe-3": 1,    # Neutral vibe
        # Probes would reveal:
        "tech-p1": 0, "tech-p2": 0,                # Observed only, can't elaborate
        "own-p1": 0,                                # Someone else's experience
    },
    "Candidate who relies heavily on AI — good surface knowledge but no real depth or ownership"
)

# Great communicator, great vibe, but no technical substance
GOOD_TALKER_BAD_DOER = make_profile(
    "Good Talker, Bad Doer",
    {
        "comm-1": 2, "comm-2": 2, "comm-3": 2,    # Excellent communicator
        "story-1": 2, "story-2": 1, "story-3": 1,  # Decent story (they're good at talking)
        "tech-1": 0, "tech-2": 0, "tech-3": 0,     # No technical depth at all
        "own-1": 1, "own-2": 0, "own-3": 0,        # Can't back up ownership
        "solve-1": 1, "solve-2": 0, "solve-3": 1,  # Can't solve but stays engaged
        "vibe-1": 2, "vibe-2": 2, "vibe-3": 2,     # Great vibe — charming person
    },
    "Charismatic person who can talk well but has no technical substance to back it up"
)

# Knows their stuff but nervous — low communication and vibe scores
NERVOUS_BUT_CAPABLE = make_profile(
    "Nervous but Capable",
    {
        "comm-1": 0, "comm-2": 1, "comm-3": 0,    # Struggles to express clearly
        "story-1": 2, "story-2": 2, "story-3": 2,  # Consistent because it's real
        "tech-1": 2, "tech-2": 2, "tech-3": 2,     # Solid technical depth
        "own-1": 2, "own-2": 2, "own-3": 2,        # Clear ownership
        "solve-1": 2, "solve-2": 2, "solve-3": 1,  # Good reasoning, fades under pressure
        "vibe-1": 0, "vibe-2": 1, "vibe-3": 0,     # Awkward vibe due to nerves
    },
    "Technically solid with real experience but extremely nervous — communication suffers"
)

# Good story that doesn't hold up — inconsistent details
INCONSISTENT_STORYTELLER = make_profile(
    "Inconsistent Storyteller",
    {
        "comm-1": 2, "comm-2": 1, "comm-3": 1,    # Decent communication
        "story-1": 0, "story-2": 0, "story-3": 0,  # Totally inconsistent story
        "tech-1": 1, "tech-2": 1, "tech-3": 1,     # Average technical
        "own-1": 1, "own-2": 0, "own-3": 1,        # Ownership wavers
        "solve-1": 1, "solve-2": 1, "solve-3": 1,  # Average problem solving
        "vibe-1": 1, "vibe-2": 1, "vibe-3": 1,     # Neutral vibe
    },
    "Tells a different story each time — major red flag for experience inflation"
)

# Senior engineer who checks every box but isn't personable
TECHNICALLY_PERFECT_NO_VIBE = make_profile(
    "Technically Perfect, No Vibe",
    {
        "comm-1": 2, "comm-2": 2, "comm-3": 2,
        "story-1": 2, "story-2": 2, "story-3": 2,
        "tech-1": 2, "tech-2": 2, "tech-3": 2,
        "own-1": 2, "own-2": 2, "own-3": 2,
        "solve-1": 2, "solve-2": 2, "solve-3": 2,
        "vibe-1": 0, "vibe-2": 0, "vibe-3": 0,     # Zero vibe
    },
    "Technically perfect but would be painful to work with daily"
)

# Just above the borderline — edge case
BORDERLINE_PASS = make_profile(
    "Borderline Pass",
    {
        "comm-1": 2, "comm-2": 1, "comm-3": 1,
        "story-1": 1, "story-2": 2, "story-3": 1,
        "tech-1": 2, "tech-2": 1, "tech-3": 1,
        "own-1": 1, "own-2": 1, "own-3": 2,
        "solve-1": 1, "solve-2": 2, "solve-3": 1,
        "vibe-1": 2, "vibe-2": 1, "vibe-3": 1,
    },
    "Right at the likely pass threshold — 24/36 = 67%"
)


# ── Tests ──

class TestScoringEngine(unittest.TestCase):
    """Tests for the core scoring algorithm."""

    def test_max_score(self):
        result = calculate_score({q: 2 for q in ALL_QUESTIONS})
        self.assertEqual(result["total"], 36)
        self.assertEqual(result["percentage"], 100)

    def test_min_score(self):
        result = calculate_score({q: 0 for q in ALL_QUESTIONS})
        self.assertEqual(result["total"], 0)
        self.assertEqual(result["percentage"], 0)

    def test_neutral_score(self):
        result = calculate_score({q: 1 for q in ALL_QUESTIONS})
        self.assertEqual(result["total"], 18)
        self.assertEqual(result["percentage"], 50)

    def test_nothing_rated_has_no_result(self):
        result = calculate_score({})
        self.assertFalse(result["complete"])
        self.assertIsNone(result["percentage"])
        self.assertIsNone(result["verdict"])
        self.assertIsNone(result["best_piece"])
        self.assertEqual(result["strengths"] + result["concerns"] + result["weak_categories"], [])

    def test_one_missing_answer_withholds_the_result(self):
        answers = {q: 2 for q in ALL_QUESTIONS if q != "vibe-3"}
        result = calculate_score(answers)
        self.assertEqual(result["rated"], 17)
        self.assertIsNone(result["verdict"])
        self.assertIsNone(result["category_scores"]["vibe"])
        self.assertEqual(result["category_scores"]["comm"], 6)

    def test_category_score_isolation(self):
        answers = {q: 0 for q in ALL_QUESTIONS}
        answers["comm-1"] = 2
        answers["comm-2"] = 2
        answers["comm-3"] = 2
        result = calculate_score(answers)
        self.assertEqual(result["category_scores"]["comm"], 6)
        self.assertEqual(result["category_scores"]["tech"], 0)

    def test_single_question_change(self):
        base = {q: 1 for q in ALL_QUESTIONS}
        base["vibe-1"] = 2
        result = calculate_score(base)
        self.assertEqual(result["total"], 19)


class TestVerdicts(unittest.TestCase):
    """Tests for verdict thresholds."""

    def test_strong_pass(self):
        self.assertEqual(get_verdict(100)["label"], "Mostly strong ratings")
        self.assertEqual(get_verdict(83)["label"], "Mostly strong ratings")

    def test_likely_pass(self):
        self.assertEqual(get_verdict(82)["label"], "More strong than weak")
        self.assertEqual(get_verdict(67)["label"], "More strong than weak")

    def test_borderline(self):
        self.assertEqual(get_verdict(66)["label"], "Mixed ratings")
        self.assertEqual(get_verdict(50)["label"], "Mixed ratings")

    def test_unlikely(self):
        self.assertEqual(get_verdict(49)["label"], "More weak than strong")
        self.assertEqual(get_verdict(33)["label"], "More weak than strong")

    def test_no_pass(self):
        self.assertEqual(get_verdict(32)["label"], "Mostly weak ratings")
        self.assertEqual(get_verdict(0)["label"], "Mostly weak ratings")

    def test_boundary_83(self):
        """83% should be Strong Pass, 82% should be Likely Pass."""
        self.assertEqual(get_verdict(83)["label"], "Mostly strong ratings")
        self.assertEqual(get_verdict(82)["label"], "More strong than weak")

    def test_boundary_67(self):
        self.assertEqual(get_verdict(67)["label"], "More strong than weak")
        self.assertEqual(get_verdict(66)["label"], "Mixed ratings")


class TestProbeRecommendations(unittest.TestCase):
    """Tests for probe recommendation logic."""

    def test_no_probes_when_neutral(self):
        result = calculate_score({q: 1 for q in ALL_QUESTIONS})
        self.assertFalse(result["tech_probe_recommended"])
        self.assertFalse(result["own_probe_recommended"])
        self.assertFalse(result["solve_probe_recommended"])

    def test_tech_probe_on_zero(self):
        answers = {q: 1 for q in ALL_QUESTIONS}
        answers["tech-2"] = 0
        result = calculate_score(answers)
        self.assertTrue(result["tech_probe_recommended"])
        self.assertFalse(result["own_probe_recommended"])

    def test_own_probe_on_zero(self):
        answers = {q: 1 for q in ALL_QUESTIONS}
        answers["own-1"] = 0
        result = calculate_score(answers)
        self.assertFalse(result["tech_probe_recommended"])
        self.assertTrue(result["own_probe_recommended"])

    def test_both_probes_triggered(self):
        answers = {q: 1 for q in ALL_QUESTIONS}
        answers["tech-3"] = 0
        answers["own-2"] = 0
        result = calculate_score(answers)
        self.assertTrue(result["tech_probe_recommended"])
        self.assertTrue(result["own_probe_recommended"])

    def test_solve_probe_on_zero(self):
        answers = {q: 1 for q in ALL_QUESTIONS}
        answers["solve-1"] = 0
        result = calculate_score(answers)
        self.assertTrue(result["solve_probe_recommended"])
        self.assertFalse(result["tech_probe_recommended"])

    def test_all_probes_triggered(self):
        answers = {q: 1 for q in ALL_QUESTIONS}
        answers["tech-1"] = 0
        answers["own-3"] = 0
        answers["solve-2"] = 0
        result = calculate_score(answers)
        self.assertTrue(result["tech_probe_recommended"])
        self.assertTrue(result["own_probe_recommended"])
        self.assertTrue(result["solve_probe_recommended"])

    def test_probe_scores_tracked(self):
        answers = {q: 1 for q in ALL_QUESTIONS}
        answers["tech-p1"] = 0
        answers["tech-p2"] = 2
        answers["own-p1"] = 1
        result = calculate_score(answers)
        self.assertEqual(result["probe_scores"]["tech-p1"], 0)
        self.assertEqual(result["probe_scores"]["tech-p2"], 2)
        self.assertEqual(result["probe_scores"]["own-p1"], 1)


class TestCandidateProfiles(unittest.TestCase):
    """Tests for specific candidate scenarios."""

    def test_strong_candidate(self):
        result = calculate_score(STRONG_CANDIDATE["answers"])
        self.assertEqual(result["verdict"], "Mostly strong ratings")
        self.assertEqual(result["percentage"], 100)
        self.assertEqual(len(result["concerns"]), 0)
        self.assertEqual(len(result["strengths"]), 6)

    def test_weak_candidate(self):
        result = calculate_score(WEAK_CANDIDATE["answers"])
        self.assertEqual(result["verdict"], "Mostly weak ratings")
        self.assertEqual(result["percentage"], 0)
        self.assertEqual(len(result["concerns"]), 6)
        self.assertEqual(len(result["strengths"]), 0)

    def test_neutral_candidate_is_borderline(self):
        result = calculate_score(NEUTRAL_CANDIDATE["answers"])
        self.assertEqual(result["verdict"], "Mixed ratings")

    def test_ai_only_candidate(self):
        result = calculate_score(AI_ONLY_CANDIDATE["answers"])
        # Should be low — AI knowledge without substance
        self.assertLessEqual(result["percentage"], 33)
        self.assertIn("own", result["concerns"])
        self.assertTrue(result["tech_probe_recommended"])
        self.assertTrue(result["own_probe_recommended"])
        # Communication might be a strength (AI helps phrase things)
        self.assertIn("comm", result["strengths"])

    def test_good_talker_bad_doer(self):
        result = calculate_score(GOOD_TALKER_BAD_DOER["answers"])
        # Should flag technical gaps despite good communication
        self.assertIn("tech", result["concerns"])
        self.assertIn("comm", result["strengths"])
        self.assertIn("vibe", result["strengths"])
        # Overall should not pass
        self.assertLess(result["percentage"], 67)

    def test_nervous_but_capable(self):
        result = calculate_score(NERVOUS_BUT_CAPABLE["answers"])
        # Has real skills but poor presentation
        self.assertIn("tech", result["strengths"])
        self.assertIn("own", result["strengths"])
        self.assertIn("story", result["strengths"])
        # Communication and vibe are weak
        self.assertIn("comm", result["concerns"])
        self.assertIn("vibe", result["concerns"])
        # Should still be in passing range due to strong fundamentals
        self.assertGreaterEqual(result["percentage"], 50)

    def test_inconsistent_storyteller(self):
        result = calculate_score(INCONSISTENT_STORYTELLER["answers"])
        # Story consistency should be flagged hard
        self.assertIn("story", result["concerns"])
        self.assertEqual(result["category_scores"]["story"], 0)
        # Should be borderline or lower
        self.assertLess(result["percentage"], 67)

    def test_technically_perfect_no_vibe(self):
        result = calculate_score(TECHNICALLY_PERFECT_NO_VIBE["answers"])
        # Tech is great
        self.assertIn("tech", result["strengths"])
        # Vibe is terrible
        self.assertIn("vibe", result["concerns"])
        # Still should pass due to overwhelming technical strength
        self.assertGreaterEqual(result["percentage"], 83)

    def test_borderline_pass(self):
        result = calculate_score(BORDERLINE_PASS["answers"])
        self.assertEqual(result["total"], 24)
        self.assertEqual(result["percentage"], 67)
        self.assertEqual(result["verdict"], "More strong than weak")


class TestStrengthsAndConcerns(unittest.TestCase):
    """Tests for the strengths/concerns classification."""

    def test_strength_threshold(self):
        """Category score >= 5 is a strength."""
        answers = {q: 1 for q in ALL_QUESTIONS}
        answers["comm-1"] = 2
        answers["comm-2"] = 2
        answers["comm-3"] = 1
        result = calculate_score(answers)
        self.assertIn("comm", result["strengths"])

    def test_concern_threshold(self):
        """Category score <= 2 is a concern."""
        answers = {q: 1 for q in ALL_QUESTIONS}
        answers["tech-1"] = 0
        answers["tech-2"] = 1
        answers["tech-3"] = 0
        result = calculate_score(answers)
        self.assertIn("tech", result["concerns"])

    def test_neutral_is_neither(self):
        """Category score 3-4 is neither strength nor concern."""
        answers = {q: 1 for q in ALL_QUESTIONS}
        result = calculate_score(answers)
        self.assertEqual(len(result["strengths"]), 0)
        self.assertEqual(len(result["concerns"]), 0)

    def test_weak_categories_threshold(self):
        """Category score <= 3 is a weak category (for action items)."""
        answers = {q: 1 for q in ALL_QUESTIONS}
        result = calculate_score(answers)
        # All at 3/6 — all are weak
        self.assertEqual(len(result["weak_categories"]), 6)

    def test_no_weak_categories_when_all_strong(self):
        answers = {q: 2 for q in ALL_QUESTIONS}
        result = calculate_score(answers)
        self.assertEqual(len(result["weak_categories"]), 0)


class TestPieceProfile(unittest.TestCase):
    """Tests for piece profile matching (The Core Five)."""

    def test_strong_candidate_is_queen(self):
        result = calculate_score(STRONG_CANDIDATE["answers"])
        self.assertEqual(result["best_piece"], "queen")
        self.assertEqual(result["piece_matches"]["queen"], 100)

    def test_weak_candidate_is_pawn(self):
        result = calculate_score(WEAK_CANDIDATE["answers"])
        self.assertEqual(result["best_piece"], "pawn")
        self.assertEqual(result["piece_matches"]["pawn"], 100)

    def test_neutral_candidate_is_knight(self):
        """All 3/6 scores match Knight's medium profile best."""
        result = calculate_score(NEUTRAL_CANDIDATE["answers"])
        self.assertEqual(result["best_piece"], "knight")
        self.assertEqual(result["piece_matches"]["knight"], 67)

    def test_rook_profile(self):
        """High tech + solve, low everything else → Rook."""
        answers = {q: 0 for q in ALL_QUESTIONS}
        for q in ["tech-1", "tech-2", "tech-3"]:
            answers[q] = 2
        for q in ["solve-1", "solve-2", "solve-3"]:
            answers[q] = 2
        # own at medium
        for q in ["own-1", "own-2", "own-3"]:
            answers[q] = 1
        result = calculate_score(answers)
        self.assertEqual(result["best_piece"], "rook")

    def test_bishop_profile(self):
        """High story + own, low tech + solve, medium comm + vibe → Bishop."""
        answers = {q: 0 for q in ALL_QUESTIONS}
        for q in ["story-1", "story-2", "story-3"]:
            answers[q] = 2
        for q in ["own-1", "own-2", "own-3"]:
            answers[q] = 2
        for q in ["comm-1", "comm-2"]:
            answers[q] = 2
        for q in ["vibe-1", "vibe-2"]:
            answers[q] = 2
        result = calculate_score(answers)
        self.assertEqual(result["best_piece"], "bishop")

    def test_knight_profile(self):
        """High comm + vibe, medium everything else → Knight."""
        answers = {q: 1 for q in ALL_QUESTIONS}
        for q in ["comm-1", "comm-2", "comm-3"]:
            answers[q] = 2
        for q in ["vibe-1", "vibe-2", "vibe-3"]:
            answers[q] = 2
        result = calculate_score(answers)
        self.assertEqual(result["best_piece"], "knight")

    def test_dim_match_score_high(self):
        self.assertEqual(dim_match_score(6, "high"), 2)
        self.assertEqual(dim_match_score(5, "high"), 2)
        self.assertEqual(dim_match_score(4, "high"), 1)
        self.assertEqual(dim_match_score(3, "high"), 0)

    def test_dim_match_score_medium(self):
        self.assertEqual(dim_match_score(4, "medium"), 2)
        self.assertEqual(dim_match_score(3, "medium"), 2)
        self.assertEqual(dim_match_score(2, "medium"), 1)
        self.assertEqual(dim_match_score(5, "medium"), 1)
        self.assertEqual(dim_match_score(0, "medium"), 0)

    def test_dim_match_score_low(self):
        self.assertEqual(dim_match_score(0, "low"), 2)
        self.assertEqual(dim_match_score(2, "low"), 2)
        self.assertEqual(dim_match_score(3, "low"), 1)
        self.assertEqual(dim_match_score(4, "low"), 0)

    def test_nervous_capable_piece(self):
        """Nervous but Capable: high in 4/6 categories → Queen-like despite weak comm/vibe."""
        result = calculate_score(NERVOUS_BUT_CAPABLE["answers"])
        # 4 high categories (tech, story, own, solve) match Queen's all-high profile best
        self.assertEqual(result["best_piece"], "queen")

    def test_piece_matches_sum_to_reasonable_values(self):
        """All match percentages should be between 0 and 100."""
        import random
        for _ in range(50):
            answers = {q: random.choice([0, 1, 2]) for q in ALL_QUESTIONS}
            result = calculate_score(answers)
            for piece, pct in result["piece_matches"].items():
                self.assertGreaterEqual(pct, 0)
                self.assertLessEqual(pct, 100)


class TestEdgeCases(unittest.TestCase):
    """Edge cases and boundary conditions."""

    def test_all_same_value(self):
        for val in [0, 1, 2]:
            result = calculate_score({q: val for q in ALL_QUESTIONS})
            self.assertEqual(result["total"], val * 18)

    def test_score_bounds(self):
        """Score should always be between 0 and 36."""
        import random
        for _ in range(100):
            answers = {q: random.choice([0, 1, 2]) for q in ALL_QUESTIONS}
            result = calculate_score(answers)
            self.assertGreaterEqual(result["total"], 0)
            self.assertLessEqual(result["total"], 36)
            self.assertGreaterEqual(result["percentage"], 0)
            self.assertLessEqual(result["percentage"], 100)

    def test_percentage_rounding(self):
        """Percentage should be rounded to nearest integer."""
        # 1/36 = 2.777... should round to 3
        answers = {q: 0 for q in ALL_QUESTIONS}
        answers["comm-1"] = 1
        result = calculate_score(answers)
        self.assertEqual(result["percentage"], 3)

    def test_probe_scores_dont_affect_main_total(self):
        """Probe answers should not change the main score."""
        base = {q: 1 for q in ALL_QUESTIONS}
        result_without_probes = calculate_score(base)

        with_probes = dict(base)
        with_probes["tech-p1"] = 2
        with_probes["tech-p2"] = 2
        with_probes["own-p1"] = 2
        result_with_probes = calculate_score(with_probes)

        self.assertEqual(result_without_probes["total"], result_with_probes["total"])
        self.assertEqual(result_without_probes["percentage"], result_with_probes["percentage"])


if __name__ == "__main__":
    # Print profile summaries before running tests
    print("\n=== Candidate Profile Summaries ===\n")
    profiles = [
        STRONG_CANDIDATE, NEUTRAL_CANDIDATE, WEAK_CANDIDATE,
        AI_ONLY_CANDIDATE, GOOD_TALKER_BAD_DOER, NERVOUS_BUT_CAPABLE,
        INCONSISTENT_STORYTELLER, TECHNICALLY_PERFECT_NO_VIBE, BORDERLINE_PASS,
    ]
    for p in profiles:
        r = calculate_score(p["answers"])
        probes_str = ""
        if r["tech_probe_recommended"] or r["own_probe_recommended"] or r["solve_probe_recommended"]:
            probes_str = " [PROBES: "
            parts = []
            if r["tech_probe_recommended"]:
                parts.append("tech")
            if r["own_probe_recommended"]:
                parts.append("own")
            if r["solve_probe_recommended"]:
                parts.append("solve")
            probes_str += " + ".join(parts) + "]"
        piece_str = f" [{r['best_piece'].title()} {r['piece_matches'][r['best_piece']]}%]"
        print(f"  {p['name']:40s} {r['total']:2d}/36 ({r['percentage']:3d}%) -> {r['verdict']}{probes_str}{piece_str}")
        if p["description"]:
            print(f"    {p['description']}")
        if r["strengths"]:
            print(f"    Strengths: {', '.join(CATEGORIES[s]['short'] for s in r['strengths'])}")
        if r["concerns"]:
            print(f"    Concerns:  {', '.join(CATEGORIES[c]['short'] for c in r['concerns'])}")
        print()

    print("=== Running Tests ===\n")
    unittest.main(verbosity=2)
