/** @type {import('next').NextConfig} */
// Where the FastAPI backend runs, as seen from the machine running Next.js.
const BACKEND_URL = (process.env.BACKEND_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');

const nextConfig = {
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${BACKEND_URL}/api/:path*` }];
  },
};

module.exports = nextConfig;
