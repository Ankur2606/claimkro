/** @type {import('next').NextConfig} */
const nextConfig = {
  // the live harness route reads the sweep photographs off disk, so they have to
  // travel with the serverless function that runs it
  outputFileTracingIncludes: {
    '/api/harness/run': ['./harness/photos/**'],
  }, reactStrictMode: true,
  // the two staged pages are retired, not deleted: an old link or a bookmark
  // lands on the live surface instead of a 404. The clause stays, because the
  // arithmetic is the argument.
  async redirects() {
    return [
      { source: '/demo', destination: '/walkthrough', permanent: false },
      { source: '/demo/pack', destination: '/walkthrough', permanent: false },
    ];
  } };
export default nextConfig;
