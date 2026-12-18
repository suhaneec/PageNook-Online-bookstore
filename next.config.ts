import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Admins may paste any https cover URL.
    remotePatterns: [{ protocol: "https", hostname: "**" }],
  },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  serverExternalPackages: ["@prisma/client", "@libsql/client", "@prisma/adapter-libsql"],
};

export default nextConfig;
