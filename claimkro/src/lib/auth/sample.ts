/**
 * What a sample workspace shows where a merchant would see their own address.
 *
 * Every visitor gets their own workspace, so the address behind it has to be
 * unique and carries a random suffix. Nobody should have to read that on the
 * account screen, so a sample shows the single address it stands for. The stored
 * address is untouched; this is only what the screen says, and it keeps the
 * demo door the only way in, as it was.
 */
export const SAMPLE_EMAIL_LABEL = 'sample@claimkro.demo';

export function displayEmail(email: string): string {
  return /@claimkro\.demo$/i.test(email) ? SAMPLE_EMAIL_LABEL : email;
}
