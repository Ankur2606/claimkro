from dataclasses import dataclass, field
from pathlib import Path
from typing import List


@dataclass
class DetectedLine:
    raw_text: str
    label_rgb: str
    size_class: str | None
    qty: int
    confidence: float
    detail: dict = field(default_factory=dict)


class VisionProvider:
    name = "base"

    def extract(self, image_path: Path) -> List[DetectedLine]:
        raise NotImplementedError
