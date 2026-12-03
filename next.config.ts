import type { NextConfig } from "next";

const config: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR || ".next",
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  images: {localPatterns:[{pathname:"/images/**",search:""},{pathname:"/crest.svg",search:""}]},
  poweredByHeader: false,
  devIndicators: false,
};

export default config;
