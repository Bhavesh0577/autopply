import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    root: process.cwd(),
  },
  serverExternalPackages: ["pdfjs-dist", "puppeteer-core", "@sparticuz/chromium", "pg"],
};

export default nextConfig;
