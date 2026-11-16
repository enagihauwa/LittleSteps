import type { NextConfig } from "next";

import { buildApiRewrites } from "./config/rewrites";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Don't advertise the framework.
  poweredByHeader: false,
  async headers() {
    // The reset link carries a secret in its address; never pass it on as a referrer.
    return [
      { source: "/reset-password", headers: [{ key: "Referrer-Policy", value: "no-referrer" }] },
    ];
  },
  async rewrites() {
    return buildApiRewrites(process.env["API_PROXY_TARGET"]);
  },
};

export default nextConfig;
