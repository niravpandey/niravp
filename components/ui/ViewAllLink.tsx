import Link from "next/link";
import PhosphorIcon from "@/components/ui/PhosphorIcon";

/**
 * Boxed "View all …" button for section headings, same style as the hero's Email / Resume buttons (fills with
 * the accent colour on hover). On hover the arrow tilts 45° up to point "out", toward the full list.
 */
export default function ViewAllLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="group inline-flex shrink-0 items-center gap-2 border border-line bg-surface px-3 py-1.5 text-sm text-gray-700 transition-colors hover:border-accent hover:bg-accent hover:text-white"
    >
      {children}
      <PhosphorIcon
        name="arrow-right"
        size={14}
        className="transition-transform duration-200 ease-out group-hover:-rotate-45 group-focus-visible:-rotate-45 motion-reduce:transition-none"
      />
    </Link>
  );
}
