import type { NextConfig } from "next";

// Solo en Github Pages: se exporta el HTML estático y se usa la subcarpeta del repo
const paraPages = process.env.GITHUB_PAGES === "true";
const basePath = paraPages ? "/guirose-web" : "";

const urlSupabase = process.env.NEXT_PUBLIC_SUPABASE_URL;
const fotosSupabase = urlSupabase ? [
  {
    protocol: "https" as const,
    hostname: new URL(urlSupabase).hostname,
    pathname: "/storage/v1/object/public/catalogo/**",
  },
] : [];

const nextConfig: NextConfig = {
  output: paraPages ? "export" : undefined,
  basePath,
  images: paraPages
    ? { loader: "custom", loaderFile: "./src/cargador-imagenes.ts" }
    : { remotePatterns: fotosSupabase },
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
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
