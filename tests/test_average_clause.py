from app.domain.average_clause import evaluate, propose_sum_insured


def test_inside_forgiveness_band_pays_in_full():
    out = evaluate(register_value_paise=10_000_000, stated_sum_insured_paise=9_000_000)
    assert out.covered_share == 1.0
    assert out.total_loss_borne_paise == 0
    assert "forgiveness" in out.verdict


def test_half_insured_merchant_carries_the_excess():
    out = evaluate(register_value_paise=10_000_000, stated_sum_insured_paise=5_000_000)
    # ratio 0.5 against a 15% band -> covered 0.588, so ~41% of the stock is the merchant's own money
    assert 0.58 < out.covered_share < 0.60
    assert out.total_loss_borne_paise > 4_000_000
    assert out.shortfall_pct == 0.5


def test_proposed_sum_insured_rounds_up_over_the_band():
    proposed = propose_sum_insured(register_high_paise=4_000_000)
    assert proposed >= 4_000_000 / 0.85
    assert proposed % 1_000_000 == 0
