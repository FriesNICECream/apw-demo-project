import type { NextConfig } from "next";

const apiOrigin = process.env.API_ORIGIN ?? "http://127.0.0.1:8900";
const config: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  env: { API_ORIGIN: apiOrigin },
  async rewrites() {
    return [{ source: "/api/v1/auth/:path", destination: apiOrigin + "/api/v1/auth/:path" }];
  },
};

export default config;
