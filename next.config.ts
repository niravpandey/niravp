import type { NextConfig } from "next";

const SUPABASE_HOST = "apqsehnfehgcygadnrgq.supabase.co";

const nextConfig: NextConfig = {
  experimental: {
    // Admin server actions accept images up to 2MB; the default 1MB body limit rejects them
    // with "An unexpected response was received from the server." Leave headroom for form fields.
    serverActions: { bodySizeLimit: "3mb" },
  },
  images: {
    // Uploads get unique file names (timestamps / UUIDs), so an optimized copy never goes stale: cache it for
    // 31 days instead of the 4-hour default. Fewer re-optimizations means faster images and far fewer
    // transformations counted against the host's image-optimization quota.
    minimumCacheTTL: 2678400,
    // Public Supabase storage buckets, plus Supabase's image-transform endpoint used by the gallery.
    remotePatterns: [
      { protocol: "https", hostname: SUPABASE_HOST, pathname: "/storage/v1/object/public/Assets/**" },
      { protocol: "https", hostname: SUPABASE_HOST, pathname: "/storage/v1/object/public/Gallery/**" },
      { protocol: "https", hostname: SUPABASE_HOST, pathname: "/storage/v1/object/public/Blog/**" },
      { protocol: "https", hostname: SUPABASE_HOST, pathname: "/storage/v1/render/image/public/**" },
    ],
  },
};

export default nextConfig;
