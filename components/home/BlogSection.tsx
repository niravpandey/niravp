import Image from "next/image";
import Link from "next/link";
import FeaturedPostCard from "@/components/blog/FeaturedPostCard";
import SectionHeading from "@/components/ui/SectionHeading";
import ViewAllLink from "@/components/ui/ViewAllLink";
import type { PostSummary } from "@/lib/blog";
import { formatDate } from "@/lib/utils";

export default function BlogSection({ posts }: { posts: PostSummary[] }) {
  const [latestPost, ...earlierPosts] = posts;

  return (
    <section className="w-full py-8">
      <div className="flex items-center justify-between gap-4 border-b border-line pb-3">
        <SectionHeading>
          My Writing
        </SectionHeading>

        <ViewAllLink href="/blog">View all</ViewAllLink>
      </div>

      {/* The newest post (posts come newest first) is featured; the list below holds the ones before it. */}
      {latestPost && (
        <div className="mt-4">
          <FeaturedPostCard post={latestPost} size="small" />
        </div>
      )}

      <div className="mt-2 divide-y divide-line/50">
        {earlierPosts.map((post) => (
          <Link
            key={post.slug}
            href={`/blog/${post.slug}`}
            className="group relative flex min-w-0 items-baseline gap-3 px-1 py-2 transition-colors hover:bg-gray-50/80 focus-visible:bg-gray-50/80"
          >
            <span className="w-24 shrink-0 text-[11px] uppercase tracking-wider text-gray-400">
              {formatDate(post.created_at)}
            </span>

            <h3 className="min-w-0 flex-1 truncate text-sm font-medium text-gray-900 transition-colors group-hover:text-gray-950 group-hover:underline">
              {post.title}
            </h3>

            {/* Hover preview card (desktop only) */}
            <div className="pointer-events-none absolute right-1 top-full z-20 mt-2 hidden w-80 translate-y-1 border border-line bg-white p-2 opacity-0 shadow-lg transition-all duration-150 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100 md:flex">
              <div className="relative h-16 w-20 shrink-0 overflow-hidden bg-gray-100">
                {post.cover_image && (
                  <Image src={post.cover_image} alt={post.title} fill sizes="80px" className="object-cover" />
                )}
              </div>

              <div className="min-w-0 px-2 py-0.5">
                <p className="truncate text-sm font-medium text-gray-900">
                  {post.title}
                </p>
                {post.description && (
                  <p className="mt-1 line-clamp-2 text-xs leading-5 text-gray-500">
                    {post.description}
                  </p>
                )}
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
