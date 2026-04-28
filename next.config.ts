import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["pdfjs-dist", "puppeteer-core", "@sparticuz/chromium", "pg"],
};

export default nextConfig;
