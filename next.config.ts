import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static files only: `npm run build` writes the whole site to /out
  output: "export",
  // PREVIEW=1 makes every link relative, so the build also runs from a sub-folder
  assetPrefix: process.env.PREVIEW ? "." : undefined,
  reactStrictMode: false,
};

export default nextConfig;
