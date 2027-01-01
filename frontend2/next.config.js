/** @type {import('next').NextConfig} */
module.exports = {
  distDir: process.env.NEXT_DIST_DIR || (process.env.NODE_ENV === 'development' ? '.next-dev' : '.next'),
  allowedDevOrigins: ['127.0.0.1'],
  reactStrictMode: true,
  images: { remotePatterns: [{ protocol: 'https', hostname: '**' }] },
  async headers() {
    return [{
      source: '/:section(admin|account|auth|login|register|forgot-password|reset-password|verify-email|search|ask|ask-tripura-index)/:path*',
      headers: [{ key: 'X-Robots-Tag', value: 'noindex, follow' }],
    }];
  },
  async redirects() {
    return [
      { source: '/restaurants/:path*', destination: '/districts', permanent: true },
      { source: '/restaurant/:path*', destination: '/districts', permanent: true },
      { source: '/business/:path*', destination: '/districts', permanent: true },
      { source: '/events', destination: '/tourism#tourism-events', permanent: true },
      { source: '/register', destination: '/login', permanent: false },
      { source: '/forgot-password', destination: '/login', permanent: false },
      { source: '/reset-password', destination: '/login', permanent: false },
      { source: '/verify-email', destination: '/login', permanent: false },
      { source: '/auth/apple/callback', destination: '/login', permanent: false },
    ];
  },
};
