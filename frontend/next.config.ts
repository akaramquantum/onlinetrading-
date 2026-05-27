import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@egx/shared'],
  experimental: {
    turbo: {},
  },
};

export default nextConfig;
