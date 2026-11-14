import type { NextConfig } from "next";

import { buildApiRewrites } from "./config/rewrites";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Don't advertise the framework.
  poweredByHeader: false,
  async rewrites() {
    return buildApiRewrites(process.env["API_PROXY_TARGET"]);
  },
};

export default nextConfig;
