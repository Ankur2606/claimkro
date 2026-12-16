/** @type {import('next').NextConfig} */
const nextConfig = {
  // the live harness route reads the sweep photographs off disk, so they have to
  // travel with the serverless function that runs it
  outputFileTracingIncludes: {
    '/api/harness/run': ['./harness/photos/**'],
  }, reactStrictMode: true };
export default nextConfig;
