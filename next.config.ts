import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Admin server actions accept images up to 2MB; the default 1MB body limit rejects them
    // with "An unexpected response was received from the server." Leave headroom for form fields.
    serverActions: { bodySizeLimit: "3mb" },
  },
  images: {
    // Supabase resizes images, not Vercel: Vercel's optimizer has a monthly quota, and once it runs out any
    // image it hasn't cached yet (a new or changed cover) fails to load. See lib/supabase/imageLoader.ts.
    loader: "custom",
    loaderFile: "./lib/supabase/imageLoader.ts",
  },
};

export default nextConfig;
