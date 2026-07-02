/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Emit a self-contained server bundle so the Docker image can run
  // `node server.js` without shipping node_modules — see Dockerfile.
  output: 'standalone',
  poweredByHeader: false,
};

module.exports = nextConfig;
