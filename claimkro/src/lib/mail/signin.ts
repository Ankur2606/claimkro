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

type Oauth = { kind: 'oauth'; clientId: string; clientSecret: string; refreshToken: string; from: string };
type Smtp = { kind: 'smtp'; user: string; pass: string; from: string };
type LocalSmtp = {kind:'local-smtp';port:number;from:string};
type Transport = Oauth | Smtp | LocalSmtp;

/**
 * Which way a mail leaves, decided per request from the variables that are set.
 *
 * OAuth against the Gmail API if a refresh token is configured, otherwise SMTP
 * with an app password. One template above, two transports below, so there is
 * one thing to change when the provider changes and no chance of the two paths
 * sending different words.
 */
function transport(): Transport | null {
  const testPort = Number(process.env.CK_LOCAL_SMTP_PORT);
  if(process.env.NODE_ENV !== 'production' && Number.isInteger(testPort) && testPort > 0 && testPort <= 65535) return {kind:'local-smtp',port:testPort,from:'claimkro@local.invalid'};
  const clientId = process.env.GMAIL_CLIENT_ID;
  const clientSecret = process.env.GMAIL_CLIENT_SECRET;
  const refreshToken = process.env.GMAIL_REFRESH_TOKEN;
  if (clientId && clientSecret && refreshToken) {
    return { kind: 'oauth', clientId, clientSecret, refreshToken, from: process.env.GMAIL_SENDER || 'me' };
  }
  const user = process.env.GMAIL_SMTP_USER;
  const pass = process.env.GMAIL_SMTP_PASS;
  if (user && pass) return { kind: 'smtp', user, pass, from: process.env.GMAIL_SENDER || user };
  return null;
}

export function mailConfigured(): boolean {
  return transport() !== null;
}

/** Which transport this deployment would use, for a screen that has to say. */
export function mailTransport(): 'oauth' | 'smtp' | null {
  const kind=transport()?.kind;
  return kind==='local-smtp'?'smtp':kind??null;
}

function b64url(input: string): string {
  return Buffer.from(input, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * A bare address shows in the inbox as the Gmail account's own name. Give it the
 * product's name, so the sign-in mail reads as from ClaimKro. GMAIL_SENDER may
 * already carry a name ("Name <addr>"), which is kept as it is.
 */
function named(from: string): string {
  return from.includes('@') && !from.includes('<') ? `ClaimKro <${from.trim()}>` : from;
}

function message(from: string, to: string, subject: string, body: string): string {
  const headers = [
    `From: ${named(from)}`,
    `To: ${to}`,
    `Subject: ${subject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
  ];
  return `${headers.join('\r\n')}\r\n\r\n${body}\r\n`;
}

/**
 * The one template, used by both transports.
 *
 * It goes out from a personal address, so it does not pretend to be a company:
 * plain words, no logo, no footer, nothing to make it look like a brand mail.
 */
export function signInMail(link: string): { subject: string; body: string } {
  return {
    subject: 'ClaimKro sign in link',
    body: `Here is the sign in link for ClaimKro.\n\n${link}\n\nIt works once and expires in fifteen minutes. If you did not ask for this, ignore the mail.`,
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

  const way = transport();
  if (!way) return { sent: false, reason: 'no sending mailbox is configured on this deployment' };

  const mail = signInMail(link);
  if (way.kind === 'smtp' || way.kind === 'local-smtp') return sendOverSmtp(way, email, mail);
  const creds = way;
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

/**
 * The same template over SMTP, for a mailbox that has an app password rather
 * than an OAuth client. Google requires two step verification before it will
 * issue an app password, which is the trade: two minutes instead of twenty.
 */
async function sendOverSmtp(way: Smtp | LocalSmtp, to: string, mail: { subject: string; body: string }): Promise<MailResult> {
  try {
    const nodemailer = (await import('nodemailer')).default;
    const post = nodemailer.createTransport(way.kind==='local-smtp'
      ? {host:'127.0.0.1',port:way.port,secure:false,ignoreTLS:true}
      : {host:'smtp.gmail.com',port:465,secure:true,auth:{user:way.user,pass:way.pass},connectionTimeout:10000,greetingTimeout:10000,socketTimeout:15000});
    await post.sendMail({ from: named(way.from), to, subject: mail.subject, text: mail.body });
    recent.set(to.toLowerCase(), { at: Date.now() });
    sentThisHour.push(Date.now());
    return { sent: true };
  } catch (error) {
    return { sent: false, reason: `the mailbox refused the message (${(error as Error).message.slice(0, 120)})` };
  }
}
