/**
 * Google sign in, and the switch that keeps it honest.
 *
 * There is no client id in the repository and none in the build. When the two
 * values are on the deployment the button appears and the two routes work; when
 * they are not, the routes refuse and the button is not drawn, so the page is
 * never a button that does nothing.
 */
export const GOOGLE_AUTH = 'https://accounts.google.com/o/oauth2/v2/auth';
export const GOOGLE_TOKEN = 'https://oauth2.googleapis.com/token';
export const GOOGLE_USERINFO = 'https://openidconnect.googleapis.com/v1/userinfo';
export const OAUTH_COOKIE = 'ck_oauth';

export function googleConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

/**
 * The address Google comes back to. Netlify sets URL itself, and APP_ORIGIN wins
 * when it is set, so a preview deploy can still name the site it belongs to.
 */
export function appOrigin(request: Request): string {
  const configured = process.env.APP_ORIGIN || process.env.URL;
  if (configured) return configured.replace(/\/$/, '');
  return new URL(request.url).origin;
}

export function callbackUrl(request: Request): string {
  return `${appOrigin(request)}/api/auth/google/callback`;
}

/** Only a path on this site may be named as the place to land. */
export function safeNext(value: unknown, fallback = '/app'): string {
  const asked = typeof value === 'string' ? value : '';
  return asked.startsWith('/') && !asked.startsWith('//') ? asked : fallback;
}

export function cookieHeader(name: string, value: string, maxAgeSeconds: number): string {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${name}=${value}; Path=/; Max-Age=${maxAgeSeconds}; HttpOnly; SameSite=Lax${secure}`;
}
