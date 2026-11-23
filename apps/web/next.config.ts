import type { NextConfig } from "next";

import { buildApiRewrites } from "./config/rewrites";
import { SECURITY_HEADERS } from "./config/security-headers";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Don't advertise the framework.
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: [...SECURITY_HEADERS] },
      // The reset link carries a secret in its address; never pass it on as a referrer. Listed
      // after the rule above so that it wins for this page.
      { source: "/reset-password", headers: [{ key: "Referrer-Policy", value: "no-referrer" }] },
    ];
  },
  async rewrites() {
    return buildApiRewrites(process.env["API_PROXY_TARGET"]);
  },
};

export default nextConfig;
