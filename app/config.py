import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = Path(os.getenv("DATA_DIR", BASE_DIR / "data"))
DATA_DIR.mkdir(parents=True, exist_ok=True)
(DATA_DIR / "uploads").mkdir(exist_ok=True)

DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{DATA_DIR / 'app.db'}")

# Vision step. "baseline" = offline colour/label detector, no network.
# "openai" / "gemini" need the matching API key in the environment.
VISION_PROVIDER = os.getenv("VISION_PROVIDER", "baseline")
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
VISION_MODEL = os.getenv("VISION_MODEL", "")

# Planner. "rules" = deterministic planner. "llm" needs a key.
PLANNER = os.getenv("PLANNER", "rules")

# Guardrail thresholds (see docs/design.md)
LINE_CONFIDENCE_FLOOR = 0.55
MIN_MATCHED_LINE_SHARE = 0.70
UNEXPLAINED_SHORTFALL_TOLERANCE = 0.08
