/**
 * The regulator's clocks for a shop claim.
 *
 * Source: IRDAI Master Circular on Protection of Policyholders' Interests, 2024,
 * reference IRDAI/PP&GR/CIR/MISC/117/9/2024, dated 5 September 2024. These are
 * the timelines the pack states, and they are the regulator's, not ours.
 */
export const IRDAI_CIRCULAR = {
  name: "IRDAI Master Circular on Protection of Policyholders' Interests, 2024",
  reference: 'IRDAI/PP&GR/CIR/MISC/117/9/2024',
  dated: '5 September 2024',
} as const;

export const TIMELINES = [
  {
    key: 'surveyor_allocation',
    hours: 24,
    label: 'Surveyor allocated',
    detail: 'within 24 hours of the loss being reported',
  },
  {
    key: 'survey_report',
    days: 15,
    label: 'Survey report due',
    detail: 'within 15 days of the surveyor being allocated, with Rs 500 a day payable to the claimant for every day it is late',
  },
  {
    key: 'insurer_decision',
    days: 7,
    label: 'Insurer decides',
    detail: 'within 7 days of the report, or on expiry of 15 days from allocation, whichever is earlier',
  },
  {
    key: 'interest_on_delay',
    label: 'Interest if the decision is late',
    detail: 'at the bank rate plus 2 percent',
  },
  {
    key: 'mandatory_survey',
    label: 'Surveyor required',
    detail: 'for non motor claims of Rs 1,00,000 and above',
  },
] as const;

/** The handoff note the pack carries, citing the circular by name. */
export function handoffClocks() {
  return [
    `surveyor allocated within 24 hours of reporting (${IRDAI_CIRCULAR.name}, ${IRDAI_CIRCULAR.reference}, dated ${IRDAI_CIRCULAR.dated})`,
    'survey report within 15 days of allocation, Rs 500 a day payable to the claimant for lateness',
    'insurer decides within 7 days of the report, or on expiry of 15 days from allocation, whichever is earlier',
    'interest at the bank rate plus 2 percent if the decision is late',
  ];
}

export function mandatorySurvey(claimPaise: number): boolean {
  return claimPaise >= 10_000_000; // Rs 1,00,000
}
