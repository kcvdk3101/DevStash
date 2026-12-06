import type { NextConfig } from "next";

function getApiInternalUrl(): string {
  const raw = process.env.API_INTERNAL_URL || "http://localhost:4000";
  return raw.replace(/\/+$/, "");
}

const nextConfig: NextConfig = {
  output: "standalone",
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${getApiInternalUrl()}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
