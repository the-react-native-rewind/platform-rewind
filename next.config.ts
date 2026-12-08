import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

/**
 * Content Security Policy. Next.js inlines small bootstrap scripts, and a per-request nonce
 * would make every page dynamic, so script-src keeps 'unsafe-inline'. Everything else is
 * pinned to the hosts the site really uses:
 * - the YouTube IFrame API: only two script paths on www.youtube.com. The loader,
 *   /iframe_api, exists only there (youtube-nocookie.com/iframe_api is a 404), and it
 *   pulls www-widgetapi.js from /s/player/<version>/. The players themselves run in
 *   youtube-nocookie.com frames, whose own scripts are not governed by this policy,
 * - YouTube thumbnails from i.ytimg.com,
 * - the self-hosted reel (media-src 'self').
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://www.youtube.com/iframe_api https://www.youtube.com/s/player/`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://i.ytimg.com",
  "media-src 'self' blob:",
  "font-src 'self' data:",
  `connect-src 'self'${isDev ? " ws: wss:" : ""}`,
  "frame-src https://www.youtube-nocookie.com https://www.youtube.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // `next dev` blocks dev assets from 127.0.0.1 unless this host is listed.
  allowedDevOrigins: ["127.0.0.1"],
  // YouTube thumbnails for the interview facades.
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "i.ytimg.com", pathname: "/vi/**" }],
  },
};

export default nextConfig;
