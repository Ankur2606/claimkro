import html from './home-page.html';

export const dynamic = 'force-static';

// The front door. The page is plain HTML with its own styles and motion, so it
// is served whole rather than inside the app layout.
export function GET() {
  return new Response(html, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=0, must-revalidate' },
  });
}
