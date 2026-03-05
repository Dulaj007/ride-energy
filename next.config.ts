import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static files only: `npm run build` writes the whole site to /out
  output: "export",
  // `npm run build:preview` makes every link relative, so the site also runs from a sub-folder.
  // npm tells which script runs, and unlike PREVIEW=1 in front of the command that also works on Windows.
  assetPrefix: process.env.npm_lifecycle_event === "build:preview" ? "." : undefined,
  agentRules: false, // do not write extra files into the project
};

export default nextConfig;
