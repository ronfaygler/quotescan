import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false,
  // "cloudflare:workers" only exists inside the workerd runtime. Left for
  // Turbopack/webpack to resolve into the bundle, it can't find the module
  // at build time and surfaces that as a dev-overlay error even though
  // lib/visit-tracking.ts and lib/submit-rate-limit.ts already catch the
  // resulting runtime rejection. Marking it external skips bundling it, so
  // it fails (and gets caught) as an ordinary runtime import instead.
  serverExternalPackages: ["cloudflare:workers"],
};

export default nextConfig;
