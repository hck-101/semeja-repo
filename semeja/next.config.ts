import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Sequelize memakai require dinamis, jadi tidak dibundel Turbopack
  serverExternalPackages: ["sequelize", "pg-hstore"],
  cacheComponents: true,
  partialPrefetching: true,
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
