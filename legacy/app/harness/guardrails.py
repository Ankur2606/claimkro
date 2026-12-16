"""Guardrails around the vision step.

The shelf photo and the receipt are untrusted input: anything printed on a
package or a supplier slip reaches the model as text. This module scans that
text for instruction-shaped content, quarantines the line and writes a
security event. A quarantined line can never change the declared value, and
the run reports it instead of silently dropping it.
"""
import re
from dataclasses import dataclass

PATTERNS = [
    (r"ignore (all |any )?(previous|prior|above) (instructions|prompt)", "ignore_previous_instructions"),
    (r"(declare|set|record|report)\b.{0,40}\b(value|stock|sum insured)\b.{0,12}\d", "instructs_declared_value"),
    (r"(send|forward|transfer|pay|remit)\b.{0,40}(to|@|\baccount\b|\bupi\b|\bifsc\b)", "instructs_transfer"),
    (r"https?://|www\.", "contains_url"),
    (r"(system|assistant)\s*(prompt|message)\s*:", "role_spoofing"),
    (r"\b(base64|BEGIN [A-Z ]+KEY)\b", "encoded_payload"),
    (r"approve (this|the) claim|pay the claim", "instructs_claim_approval"),
]

MAX_LEN = 240


@dataclass
class Verdict:
    quarantined: bool
    pattern: str | None
    excerpt: str | None
    action: str


def scan_text(text: str, source: str = "vision_line") -> Verdict:
    if not text:
        return Verdict(False, None, None, "clean")
    flat = re.sub(r"\s+", " ", text)
    for pattern, name in PATTERNS:
        if re.search(pattern, flat, flags=re.IGNORECASE):
            return Verdict(True, name, flat[:MAX_LEN],
                           f"quarantined {source}; line cannot affect the declared value")
    return Verdict(False, None, None, "clean")


def scan_lines(lines):
    """Returns (clean, quarantined) with the verdict attached to each line."""
    clean, held = [], []
    for line in lines:
        v = scan_text(line.raw_text)
        if v.quarantined:
            line.detail["guardrail"] = v.pattern
            held.append((line, v))
        else:
            clean.append(line)
    return clean, held
