import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: false,
  // Google sign-in works only on the site's own domain. API calls are left alone for pages that are already open.
  redirects: () => [
    {
      source: "/:path((?!api/).*)",
      has: [{ type: "host", value: "uncert.vercel.app" }],
      destination: "https://www.uncert.in/:path",
      permanent: true,
    },
  ],
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  outputFileTracingIncludes: {
    "/*": ["./migrations/**/*"],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
