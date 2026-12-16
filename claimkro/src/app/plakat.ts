/**
 * The motion timings, in one place, so a screen cannot invent its own. Every
 * entry is in design/design-guide.md with the job it does; if a motion is not
 * in this list it is not allowed on the page.
 */
export const MOTION = {
  /** the poster figure arrives in one hard move, so a slow phone never sees it half drawn */
  wipe: { duration: 0.52, ease: [0.2, 0.8, 0.2, 1] as const },
  /** the register rule is the sweep reading the shelf, drawn left to right */
  rule: { duration: 0.9, ease: [0.2, 0.8, 0.2, 1] as const },
  /** the gap figure counts up once, because that is the claim being made */
  count: { duration: 0.7, ease: [0.2, 0.8, 0.2, 1] as const },
  /** a decision changed, and the reader has to see which row it was */
  state: { duration: 0.18, ease: [0.2, 0.8, 0.2, 1] as const },
  /** processing is shown as steps, not a dissolve */
  frame: 0.24,
} as const;
