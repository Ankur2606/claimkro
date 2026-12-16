/**
 * Who is asking. The sign in link is not built yet, so there is no session to
 * read and this refuses rather than guessing: every guarded route answers 401
 * until it can name the merchant, and no route takes a merchant id from the
 * request instead.
 */
export type Account = { email: string; merchantId: string };

export async function getAccount(): Promise<Account | null> {
  return null;
}
