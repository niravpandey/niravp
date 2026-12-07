import type { NextConfig } from "next";

const SUPABASE_HOST = "apqsehnfehgcygadnrgq.supabase.co";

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
    // Keep allowing the old /_next/image route too. Pages and scripts a visitor loaded before a deploy (and any
    // cached copies) still request /_next/image URLs; without these patterns those requests fail with
    // 400 INVALID_IMAGE_OPTIMIZE_REQUEST.
    remotePatterns: [
      { protocol: "https", hostname: SUPABASE_HOST, pathname: "/storage/v1/object/public/Assets/**" },
      { protocol: "https", hostname: SUPABASE_HOST, pathname: "/storage/v1/object/public/Gallery/**" },
      { protocol: "https", hostname: SUPABASE_HOST, pathname: "/storage/v1/object/public/Blog/**" },
      { protocol: "https", hostname: SUPABASE_HOST, pathname: "/storage/v1/render/image/public/**" },
    ],
  },
};

export default nextConfig;
