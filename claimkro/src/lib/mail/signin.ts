/**
 * The sign in link, by mail.
 *
 * Why Gmail and not a transactional provider: this is a demo, and the only
 * mailbox it has is the owner's own. A personal inbox throttles around five
 * hundred messages a day and a burst can get the account flagged, so the caps
 * below are part of the design and not an afterthought. When this stops being a
 * demo, swap the provider for a transactional service (Postmark, SES, Resend),
 * keep the same three functions and the same caps, and move the sending
 * identity off a personal address. Nothing else in the app needs to change.
 *
 * The credentials are app level: a Google OAuth client with the gmail.send
 * scope and a refresh token for the sending mailbox. Without them this returns
 * unsent with the reason, and the caller keeps showing the link on screen,
 * because a person stuck on a page with no way in is worse than an honest
 * "the mail did not go".
 */

const EMAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const PER_ADDRESS_COOLDOWN_MS = 60_000;
const PER_HOUR_CAP = 20;

type Attempt = { at: number };
const recent = new Map<string, Attempt>();
let sentThisHour: number[] = [];

export type MailResult = { sent: boolean; reason?: string };

function credentials() {
  const clientId = process.env.GMAIL_CLIENT_ID;
  const clientSecret = process.env.GMAIL_CLIENT_SECRET;
  const refreshToken = process.env.GMAIL_REFRESH_TOKEN;
  const from = process.env.GMAIL_SENDER;
  if (!clientId || !clientSecret || !refreshToken || !from) return null;
  return { clientId, clientSecret, refreshToken, from };
}

export function mailConfigured(): boolean {
  return credentials() !== null;
}

function b64url(input: string): string {
  return Buffer.from(input, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function message(from: string, to: string, subject: string, body: string): string {
  const headers = [
    `From: ${from}`,
    `To: ${to}`,
    `Subject: ${subject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
  ];
  return `${headers.join('\r\n')}\r\n\r\n${body}\r\n`;
}

export function signInMail(link: string): { subject: string; body: string } {
  return {
    subject: 'Your ClaimKro sign in link',
    body: `Tap this link to sign in to ClaimKro.\n\n${link}\n\nThe link works once and expires in fifteen minutes. If you did not ask for it, ignore this mail.`,
  };
}

/** Rate limits, in one place, so a loop cannot send a mailbox full. */
export function allowed(email: string): MailResult {
  const now = Date.now();
  sentThisHour = sentThisHour.filter((t) => now - t < 3_600_000);
  const last = recent.get(email.toLowerCase());
  if (last && now - last.at < PER_ADDRESS_COOLDOWN_MS) {
    return { sent: false, reason: 'a link went to that address less than a minute ago' };
  }
  if (sentThisHour.length >= PER_HOUR_CAP) {
    return { sent: false, reason: 'this deployment has sent its hourly cap of sign in mail' };
  }
  return { sent: true };
}

export async function sendSignInLink(email: string, link: string): Promise<MailResult> {
  if (!EMAIL.test(email)) return { sent: false, reason: 'that is not an address a mail can go to' };

  const gate = allowed(email);
  if (!gate.sent) return gate;

  const creds = credentials();
  if (!creds) return { sent: false, reason: 'no sending mailbox is configured on this deployment' };

  const mail = signInMail(link);
  try {
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: creds.clientId,
        client_secret: creds.clientSecret,
        refresh_token: creds.refreshToken,
        grant_type: 'refresh_token',
      }),
    });
    if (!tokenResponse.ok) {
      return { sent: false, reason: `the mailbox refused the token (http ${tokenResponse.status})` };
    }
    const { access_token: accessToken } = (await tokenResponse.json()) as { access_token?: string };
    if (!accessToken) return { sent: false, reason: 'the mailbox returned no access token' };

    const send = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: { authorization: `Bearer ${accessToken}`, 'content-type': 'application/json' },
      body: JSON.stringify({ raw: b64url(message(creds.from, email, mail.subject, mail.body)) }),
    });
    if (!send.ok) return { sent: false, reason: `the mailbox refused the message (http ${send.status})` };

    recent.set(email.toLowerCase(), { at: Date.now() });
    sentThisHour.push(Date.now());
    return { sent: true };
  } catch (error) {
    return { sent: false, reason: (error as Error).message };
  }
}
