import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: [
    '@holstein/api-client',
    '@holstein/constants',
    '@holstein/design-tokens',
    '@holstein/shared-types',
    '@holstein/shared-utils',
    '@holstein/shared-validation',
  ],
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: 'res.cloudinary.com' },
      { protocol: 'https', hostname: 'hihello-iota.vercel.app' },
      { protocol: 'https', hostname: 'holstein-ecommerce.vercel.app' },
    ],
  },
};

export default nextConfig;
