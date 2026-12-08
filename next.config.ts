import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // `next dev` blocks dev assets from 127.0.0.1 unless this host is listed.
  allowedDevOrigins: ["127.0.0.1"],
  // YouTube thumbnails for the interview facades.
  images: {
    remotePatterns: [{ protocol: "https", hostname: "i.ytimg.com", pathname: "/vi/**" }],
  },
};

export default nextConfig;
