/** @type {import('next').NextConfig} */

// Security headers for every route (REQ-88 #5).
// CSP is limited to directives that cannot break Next.js inline runtime scripts:
// it blocks clickjacking, plugin/object embeds, <base> hijacking and off-site form posts.
const securityHeaders = [
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
];

const supabaseHost = (() => {
  try { return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || '').hostname; } catch { return ''; }
})();

const nextConfig = {
  // Load exceljs from node_modules at runtime on the server instead of bundling it. Its zip library
  // has an optional cloud-storage import we never use, which breaks the bundler.
  serverExternalPackages: ['exceljs'],
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    // Previously hostname '**' (open image proxy). Only the project's Supabase storage is allowed.
    remotePatterns: supabaseHost ? [{ protocol: 'https', hostname: supabaseHost }] : [],
    // Realistic sizes only: the defaults list widths up to 3840px, which bloats every <img srcset> and lets anyone make the
    // server generate huge copies. Our images are logos and small pictures, so nothing above 1920px is needed.
    deviceSizes: [360, 640, 828, 1080, 1280, 1920],
    imageSizes: [64, 128, 256, 384],
    // The brand images never change under the same URL: keep the optimised copies for a year instead of re-making them.
    minimumCacheTTL: 31536000,
  },
  // Typing /crm at the end of any website URL (e.g. /services/crm) opens the CRM.
  async redirects() {
    return [
      { source: '/:path+/crm', destination: '/crm', permanent: false },
      { source: '/services', destination: '/projects', permanent: true },
      { source: '/reviews', destination: '/knowledge-base', permanent: true },
    ];
  },
  async headers() {
    // The CRM is hidden from the public: no links to it, and search engines are told not to index it.
    const noIndex = [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }];
    return [
      { source: '/:path*', headers: securityHeaders },
      { source: '/crm/:path*', headers: noIndex },
      { source: '/crm', headers: noIndex },
      { source: '/connect/:path*', headers: noIndex },
      // Brand images (logo, social preview): cached by browsers and the CDN for a day, refreshed in the background for a week
      { source: '/brand/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }] },
      { source: '/api/:path*', headers: noIndex },
    ];
  },
};

export default nextConfig;
