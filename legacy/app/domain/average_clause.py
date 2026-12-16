"""Under-insurance maths for a kirana stock policy.

The policy states a sum insured. If the stock on the shelf is worth more than
the sum insured at the time of loss, the insurer pays the insured fraction of
the loss (the average clause). The standard shop product forgives a band
(15% in the wording the policy read cites), so only the excess over that band
comes out of the merchant's pocket.
"""
from dataclasses import dataclass


@dataclass
class Underinsurance:
    register_value_paise: int
    stated_sum_insured_paise: int
    forgiveness: float
    ratio: float                 # stated / register
    covered_share: float         # 1.0 when inside the forgiveness band
    total_loss_borne_paise: int  # average clause deduction on a claim at full register value
    total_loss_gap_paise: int    # what he carries on a total loss: the whole gap, the cover is the ceiling
    shortfall_paise: int
    shortfall_pct: float
    verdict: str


def evaluate(register_value_paise: int, stated_sum_insured_paise: int, forgiveness: float = 0.15) -> Underinsurance:
    if register_value_paise <= 0:
        raise ValueError("register value must be positive")
    ratio = stated_sum_insured_paise / register_value_paise
    covered_share = min(1.0, ratio / (1.0 - forgiveness))
    covered_share = max(0.0, min(1.0, covered_share))
    loss_borne = int(round(register_value_paise * (1 - covered_share)))
    shortfall = max(0, register_value_paise - stated_sum_insured_paise)
    pct = shortfall / register_value_paise
    if ratio >= 1 - forgiveness:
        verdict = "inside the forgiveness band: a total loss is paid in full"
    elif ratio >= 1:
        verdict = "over-insured: no average-clause hit, premium wasted"
    else:
        verdict = f"under-insured by {pct * 100:.1f}% of stock value: the merchant carries the excess himself"
    return Underinsurance(
        total_loss_gap_paise=max(0, register_value_paise - stated_sum_insured_paise),
        register_value_paise=register_value_paise,
        stated_sum_insured_paise=stated_sum_insured_paise,
        forgiveness=forgiveness,
        ratio=round(ratio, 4),
        covered_share=round(covered_share, 4),
        total_loss_borne_paise=loss_borne,
        shortfall_paise=shortfall,
        shortfall_pct=round(pct, 4),
        verdict=verdict,
    )


def propose_sum_insured(register_high_paise: int, forgiveness: float = 0.15,
                        margin: float = 0.30) -> int:
    """Raised cover basis: the register value plus 30 percent for price moves
    between purchase and claim, rounded up to the next 10,000 rupees.

    The margin is set so the proposal sits above the register's own high end,
    which means the average clause cannot bite even at the top of the band.
    """
    target = int(register_high_paise * (1 + margin))
    step = 1_000_000  # 10,000 rupees in paise
    return int((target + step - 1) // step * step)
