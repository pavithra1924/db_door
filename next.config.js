/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Allow handling file uploads cleanly
  experimental: {
    serverComponentsExternalPackages: ['@libsql/client'],
  },
};

module.exports = nextConfig;
