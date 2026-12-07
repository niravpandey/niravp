"use client";

import { useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import BlogCategoryDistribution from "@/components/blog/BlogCategoryDistribution";
import BlogTimeline from "@/components/blog/BlogTimeline";
import BlogWords from "@/components/blog/BlogWords";
import FeaturedPostCard from "@/components/blog/FeaturedPostCard";
import PhosphorIcon from "@/components/ui/PhosphorIcon";
import type { PostSummary } from "@/lib/blog";
import { cn, formatDate } from "@/lib/utils";

type Tab = "topics" | "timeline" | "words";

const POSTS_PER_PAGE = 5;

const TABS: { id: Tab; label: string }[] = [
  { id: "topics", label: "topics" },
  { id: "timeline", label: "timeline" },
  { id: "words", label: "words" },
];

type BlogIndexClientProps = {
  posts: PostSummary[];
  wordCounts: Record<string, number>;
  /** The page's title block, shown left of the stats widget. */
  header: ReactNode;
};

export default function BlogIndexClient({ posts, wordCounts, header }: BlogIndexClientProps) {
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>("topics");
  const [page, setPage] = useState(1);
  const listTopRef = useRef<HTMLDivElement>(null);

  // The newest post is featured at the top; the list below holds the rest ("previous articles").
  // While a tag filter is on, there is no feature and the list shows every matching post.
  const latestPost = posts.reduce<PostSummary | null>(
    (latest, post) => (!latest || post.created_at > latest.created_at ? post : latest),
    null,
  );
  const featuredPost = selectedCategory ? null : latestPost;

  const filteredPosts = selectedCategory
    ? posts.filter((post) => post.tags?.includes(selectedCategory))
    : posts.filter((post) => post.id !== featuredPost?.id);
  const pageCount = Math.max(1, Math.ceil(filteredPosts.length / POSTS_PER_PAGE));
  const pagePosts = filteredPosts.slice((page - 1) * POSTS_PER_PAGE, page * POSTS_PER_PAGE);

  // Changing the filter starts again from the first page.
  function selectCategory(category: string | null) {
    setSelectedCategory(category);
    setPage(1);
  }

  // Clicking the selected category again clears the filter.
  function toggleCategory(category: string) {
    selectCategory(selectedCategory === category ? null : category);
  }

  function goToPage(next: number) {
    setPage(next);
    listTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div>
      {/* Page header on the left, a small always-open stats widget on the right (stacked on small screens),
          so the post list starts right below instead of behind a show/hide panel. */}
      <div className="grid grid-cols-1 gap-8 border-b border-line pb-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        {/* Wrapped so the server-rendered header is a lone child (React warns about keys otherwise). */}
        <div className="min-w-0">{header}</div>

        <div className="min-w-0">
          {/* Chart tabs */}
          <div className="flex items-center gap-4 border-b border-line pb-2 text-xs" role="tablist">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                onClick={() => setActiveTab(tab.id)}
                aria-selected={activeTab === tab.id}
                className={cn(
                  "transition-colors",
                  activeTab === tab.id ? "text-gray-900 underline decoration-accent-2 decoration-2 underline-offset-4" : "text-gray-400 hover:text-gray-700",
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* All three panels sit in the same grid cell at a fixed height; only the active one is visible, so
              switching tabs never changes the size. Long panels scroll inside. Hidden panels are inert.
              grid-cols-1 + min-w-0 keep the column at the widget's width, so a wide chart can't stretch it. */}
          <div className="grid grid-cols-1 pt-3">
            {(
              [
                [
                  "topics",
                  <BlogCategoryDistribution
                    key="topics"
                    compact
                    posts={posts}
                    selectedCategory={selectedCategory}
                    onSelectCategory={toggleCategory}
                  />,
                ],
                ["timeline", <BlogTimeline key="timeline" posts={posts} selectedCategory={selectedCategory} />],
                [
                  "words",
                  <BlogWords key="words" posts={posts} wordCounts={wordCounts} selectedCategory={selectedCategory} />,
                ],
              ] as const
            ).map(([id, panel]) => (
              <div
                key={id}
                inert={activeTab !== id}
                aria-hidden={activeTab !== id}
                className={cn(
                  "h-44 min-w-0 overflow-y-auto [grid-area:1/1] [scrollbar-width:thin]",
                  activeTab !== id && "invisible",
                )}
              >
                {panel}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Latest article, featured */}
      {featuredPost && (
        <div className="mt-8">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-gray-500">Latest</p>
          <FeaturedPostCard post={featuredPost} onSelectTag={toggleCategory} />
        </div>
      )}

      {/* Filter status */}
      <div ref={listTopRef} className="mt-8 flex scroll-mt-6 items-center justify-between border-b border-line pb-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
          {selectedCategory ? (
            <>
              Showing posts tagged with <span className="font-bold text-blue-900">&quot;{selectedCategory}&quot;</span>
            </>
          ) : (
            "Previous Articles"
          )}
        </span>

        {selectedCategory && (
          <button
            type="button"
            onClick={() => selectCategory(null)}
            className="text-xs text-gray-400 underline underline-offset-2 transition-colors hover:text-gray-700"
          >
            Clear filter ({filteredPosts.length} of {posts.length})
          </button>
        )}
      </div>

      {/* Post list */}
      {filteredPosts.length === 0 ? (
        <p className="pt-10 text-sm text-gray-400">
          {selectedCategory ? "No published posts found for this category." : "No earlier posts yet."}
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 pt-6">
            {pagePosts.map((post) => (
              <PostCard key={post.id} post={post} selectedCategory={selectedCategory} onSelectTag={toggleCategory} />
            ))}
          </div>
          {pageCount > 1 && <Pagination page={page} pageCount={pageCount} onChange={goToPage} />}
        </>
      )}
    </div>
  );
}

type PaginationProps = {
  page: number;
  pageCount: number;
  onChange: (page: number) => void;
};

/** Page numbers to show: all of them when there are few, otherwise first, last and the current one's neighbours. */
function pageItems(page: number, pageCount: number): (number | "gap")[] {
  if (pageCount <= 7) return Array.from({ length: pageCount }, (_, i) => i + 1);

  const shown = new Set([1, pageCount, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pageCount));
  const sorted = [...shown].sort((a, b) => a - b);
  return sorted.flatMap((n, i) => (i > 0 && n - sorted[i - 1] > 1 ? ["gap" as const, n] : [n]));
}

// Standard pager: boxed ← / page numbers / →, same box style as the site's other buttons.
// The current page is filled with the accent colour; the arrows fade out at either end.
function Pagination({ page, pageCount, onChange }: PaginationProps) {
  const baseClass = "inline-flex h-8 min-w-8 items-center justify-center gap-1 border px-2.5 text-sm transition-colors";
  const boxClass = cn(
    baseClass,
    "border-line bg-surface text-gray-700 hover:border-accent hover:bg-accent hover:text-white disabled:pointer-events-none disabled:opacity-40",
  );
  const currentClass = cn(baseClass, "pointer-events-none border-accent bg-accent text-white");

  return (
    <nav aria-label="Blog pages" className="mt-10 flex flex-wrap items-center justify-center gap-1.5">
      <button type="button" onClick={() => onChange(page - 1)} disabled={page === 1} aria-label="Previous page" className={boxClass}>
        <PhosphorIcon name="arrow-left" size={14} />
      </button>

      {pageItems(page, pageCount).map((item, i) =>
        item === "gap" ? (
          <span key={`gap-${i}`} className="px-1 text-sm text-gray-400" aria-hidden>
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            onClick={() => onChange(item)}
            aria-label={`Page ${item}`}
            aria-current={item === page ? "page" : undefined}
            className={item === page ? currentClass : boxClass}
          >
            {item}
          </button>
        ),
      )}

      <button
        type="button"
        onClick={() => onChange(page + 1)}
        disabled={page === pageCount}
        aria-label="Next page"
        className={boxClass}
      >
        <PhosphorIcon name="arrow-right" size={14} />
      </button>
    </nav>
  );
}

type PostCardProps = {
  post: PostSummary;
  selectedCategory: string | null;
  onSelectTag: (tag: string) => void;
};

function PostCard({ post, selectedCategory, onSelectTag }: PostCardProps) {
  const tags = post.tags ?? [];

  return (
    <Link
      href={`/blog/${post.slug}`}
      className="group flex min-w-0 flex-col gap-4 border border-line bg-white p-3 transition-colors hover:border-line sm:flex-row sm:items-center sm:gap-5 sm:p-4"
    >
      <div className="relative aspect-video w-full shrink-0 overflow-hidden bg-mauve-500 sm:aspect-square sm:w-32">
        {post.cover_image && (
          <Image src={post.cover_image} alt={post.title} fill sizes="(min-width: 640px) 128px, 100vw" className="object-cover" />
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5">
        <div className="text-xs text-gray-400">{formatDate(post.created_at)}</div>
        <h2 className="line-clamp-2 text-lg font-medium sm:truncate sm:text-xl text-gray-900 transition-colors group-hover:text-mauve-500">
          {post.title}
        </h2>
        {post.description && <p className="line-clamp-2 text-sm text-gray-600">{post.description}</p>}

        {tags.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-2 sm:flex-nowrap sm:overflow-hidden">
            {tags.map((tag) => (
              <span
                key={tag}
                onClick={(event) => {
                  // Filter by the tag instead of following the card link.
                  event.preventDefault();
                  event.stopPropagation();
                  onSelectTag(tag);
                }}
                className={cn(
                  "shrink-0 border px-2 py-0.5 text-xs transition-colors",
                  selectedCategory === tag
                    ? "border-blue-900 bg-blue-900 text-white"
                    : "border-line text-gray-500 hover:border-line hover:text-gray-900",
                )}
              >
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>
    </Link>
  );
}
