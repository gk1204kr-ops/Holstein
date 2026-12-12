import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  basePath: '/admin',
  transpilePackages: [
    '@holstein/api-client',
    '@holstein/constants',
    '@holstein/design-tokens',
    '@holstein/shared-types',
    '@holstein/shared-utils',
    '@holstein/shared-validation',
  ],
};

export default nextConfig;
