"use client";

/**
 * Image loader for next/image (wired up in next.config.ts): Supabase resizes the images instead of Vercel.
 *
 * Why: Vercel's image optimizer has a monthly quota. Once it's used up, images it hasn't cached yet (a new or
 * changed cover, say) fail to load while older, cached ones keep working. Supabase Storage can resize on its
 * own (the gallery already uses it), so a public Storage URL is rewritten to its resize endpoint at the width
 * the browser asks for. Anything else is returned as is:
 *  - SVGs (vectors, no resizing needed; Supabase can't transform them);
 *  - URLs already pointing at the resize endpoint (gallery thumbnails);
 *  - local files from /public and any other host.
 */
const OBJECT_PATH = "/storage/v1/object/public/";
const RENDER_PATH = "/storage/v1/render/image/public/";
const MAX_WIDTH = 2500; // Supabase's largest transform width

type LoaderProps = { src: string; width: number; quality?: number };

export default function supabaseImageLoader({ src, width, quality }: LoaderProps) {
  const isStorageObject = src.includes(OBJECT_PATH);
  const isSvg = /\.svg(\?|$)/i.test(src);
  if (!isStorageObject || isSvg) return src;

  const url = new URL(src.replace(OBJECT_PATH, RENDER_PATH));
  url.searchParams.set("width", String(Math.min(width, MAX_WIDTH)));
  url.searchParams.set("quality", String(quality ?? 75));
  // Keep the original aspect ratio: only the width is fixed.
  url.searchParams.set("resize", "contain");
  return url.toString();
}
