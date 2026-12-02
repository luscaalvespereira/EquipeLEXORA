import type { NextConfig } from 'next';

const cspHeader = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://vlibras.gov.br https://cdn.jsdelivr.net",
  "style-src 'self' 'unsafe-inline' https://vlibras.gov.br https://cdn.jsdelivr.net",
  "img-src 'self' data: blob: https://vlibras.gov.br https://cdn.jsdelivr.net",
  "font-src 'self' data: https://vlibras.gov.br https://cdn.jsdelivr.net",
  "connect-src 'self' https://vlibras.gov.br https://cdn.jsdelivr.net https://dicionario2.vlibras.gov.br https://traducao2.vlibras.gov.br",
  "worker-src 'self' blob: https://vlibras.gov.br",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'"
].join('; ');

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    unoptimized: true
  },
  typescript: {
    ignoreBuildErrors: false
  },
  outputFileTracingIncludes: {
    '/**': [
      './index/**/*',
      './rules/**/*',
      './docs-fiction/**/*',
      './corpus/**/*',
      './eval/resultados/**/*'
    ]
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), geolocation=(), payment=(), usb=(), microphone=(self)' },
          { key: 'Content-Security-Policy', value: cspHeader }
        ]
      }
    ];
  }
};

export default nextConfig;
