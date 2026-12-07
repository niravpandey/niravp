import Link from "next/link";
import CommandPalette from "@/components/layout/CommandPalette";
import MobileMenu from "@/components/layout/MobileMenu";
import { getSearchablePosts } from "@/lib/blog";

const NAV_LINKS = [
  { href: "/projects", label: "Projects" },
  { href: "/blog", label: "Blog" },
  { href: "/notes", label: "Notes" },
  { href: "/design", label: "Design" },
];

export default async function Navbar() {
  const posts = await getSearchablePosts();

  return (
    <nav className="relative z-30 flex print:hidden w-full items-center justify-between gap-3 bg-palette-gradient px-4 py-2 text-lg sm:gap-4 sm:text-xl text-white sm:px-8 lg:px-16">
      <Link href="/" className="shrink-0 whitespace-nowrap font-serif font-heading tracking-heading transition-opacity hover:opacity-80">
        Nirav Pandey
      </Link>
      <div className="flex items-center gap-3 sm:gap-5">
        <CommandPalette posts={posts} />
        {NAV_LINKS.map((link) => (
          <Link key={link.href} href={link.href} className="hidden text-sm transition-opacity hover:opacity-80 sm:inline">
            {link.label}
          </Link>
        ))}
        <MobileMenu links={NAV_LINKS} />
      </div>
    </nav>
  );
}
