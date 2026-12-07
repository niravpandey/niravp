import Image from "next/image";
import Link from "next/link";
import PhosphorIcon from "@/components/ui/PhosphorIcon";
import type { PostSummary } from "@/lib/blog";
import { cn, formatDate } from "@/lib/utils";

type FeaturedPostCardProps = {
  post: PostSummary;
  /** When given, clicking a tag filters by it instead of opening the post (blog page). */
  onSelectTag?: (tag: string) => void;
  /** "large" for the blog page; "small" for a half-width column (home page). */
  size?: "large" | "small";
};

/** The newest post, bigger than the list rows: cover image beside the title (with an arrow), description and tags. */
export default function FeaturedPostCard({ post, onSelectTag, size = "large" }: FeaturedPostCardProps) {
  const tags = post.tags ?? [];
  const small = size === "small";

  return (
    <Link
      href={`/blog/${post.slug}`}
      className={cn(
        "group grid min-w-0 grid-cols-1 border border-line bg-white",
        // Small: a narrow image strip beside the text; large: image and text roughly half and half.
        small ? "sm:grid-cols-[10rem_minmax(0,1fr)]" : "sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]",
      )}
    >
      <div className={cn("relative aspect-video w-full overflow-hidden bg-mauve-500", small ? "sm:aspect-auto sm:min-h-28" : "sm:aspect-auto sm:min-h-64")}>
        {post.cover_image && (
          <Image
            src={post.cover_image}
            alt={post.title}
            fill
            sizes={small ? "(min-width: 640px) 160px, 100vw" : "(min-width: 640px) 480px, 100vw"}
            className="object-cover"
            priority
          />
        )}
      </div>

      <div className={cn("flex min-w-0 flex-col justify-center", small ? "gap-1.5 p-4" : "gap-3 p-5 sm:p-8")}>
        <div className="text-xs text-gray-400">{formatDate(post.created_at, "long")}</div>
        <h3
          className={cn(
            "font-serif font-heading tracking-heading text-heading transition-colors group-hover:underline group-hover:underline-offset-4",
            small ? "text-lg leading-snug" : "text-2xl sm:text-3xl",
          )}
        >
          {post.title}
          {/* Arrow right after the title (no "Read" label): hidden until hover, then fades in tilted 45° up. */}
          <PhosphorIcon
            name="arrow-right"
            size={small ? 14 : 18}
            className="ml-1.5 inline-block align-middle text-accent-2 opacity-0 transition-[opacity,transform] duration-200 ease-out group-hover:-rotate-45 group-hover:opacity-100 group-focus-visible:-rotate-45 group-focus-visible:opacity-100 motion-reduce:transition-none"
          />
        </h3>
        {post.description && (
          <p className={cn("text-sm text-gray-600", small ? "line-clamp-2 leading-5" : "leading-6")}>{post.description}</p>
        )}

        {/* Tags only on the large card; the small one stays compact. */}
        {!small && tags.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {tags.map((tag) => (
              <span
                key={tag}
                onClick={
                  onSelectTag
                    ? (event) => {
                        // Filter by the tag instead of following the card link.
                        event.preventDefault();
                        event.stopPropagation();
                        onSelectTag(tag);
                      }
                    : undefined
                }
                className="border border-line px-2 py-0.5 text-xs text-gray-500 transition-colors hover:text-gray-900"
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
