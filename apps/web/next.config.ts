import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // On Vercel, vercel.json routes /api to the backend service. Locally, proxy it.
  async rewrites() {
    if (process.env.VERCEL) return [];
    const target = process.env.API_PROXY_TARGET ?? "http://127.0.0.1:8000";
    return [
      { source: "/api/v1/residents/", destination: `${target}/api/v1/residents/` },
      { source: "/api/v1/users/", destination: `${target}/api/v1/users/` },
      { source: "/api/v1/villages/", destination: `${target}/api/v1/villages/` },
      { source: "/api/:path*", destination: `${target}/api/:path*` },
    ];
  },
  skipTrailingSlashRedirect: true,
};

export default nextConfig;
