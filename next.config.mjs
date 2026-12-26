/** @type {import('next').NextConfig} */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';

const nextConfig = {
  // Fully static site: `npm run build` writes ./out, deployable to any static host.
  output: 'export',
  trailingSlash: true,
  basePath,
  images: { unoptimized: true },
  reactStrictMode: true,
  experimental: {
    agentUpgrade: 'security',
  },
};

export default nextConfig;
