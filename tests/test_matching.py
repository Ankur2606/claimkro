from app.domain.catalog import rows as catalog_rows
from app.domain.matching import match_line
from app.vision.base import DetectedLine


def line(rgb, size="M"):
    return DetectedLine(raw_text=f"{rgb} label", label_rgb=rgb, size_class=size, qty=3, confidence=0.9)


def test_distinct_colour_matches_one_sku_confidently():
    m = match_line(line("#078C07", "M"))
    assert m.sku["code"] == "TATA-SLT"
    assert m.method == "colour"
    assert m.ambiguous_with == []


def test_near_twin_colours_are_ambiguous_not_guessed():
    m = match_line(line("#D6001C", "L"))
    assert m.method == "colour_ambiguous"
    assert "THUMS-750" in m.ambiguous_with or "COKE-750" in m.ambiguous_with


def test_printed_text_resolves_the_twin():
    m = match_line(line("#D6001C", "L"), catalog=catalog_rows(), text_hint="Thums Up")
    assert m.sku["code"] == "THUMS-750"
    assert m.method == "text"
