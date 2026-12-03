import type { Metadata } from "next";
import Link from "next/link";
import { MDXRemote } from "next-mdx-remote/rsc";
import DownloadResumeButton from "@/components/resume/DownloadResumeButton";
import { RESUME_SHEET_CLASS, resumeComponents } from "@/components/resume/resumeComponents";
import PhosphorIcon from "@/components/ui/PhosphorIcon";
import { getResumeSource, resumeMdxOptions } from "@/lib/resume";

// The page title is also the file name the browser suggests when saving as PDF.
export const metadata: Metadata = {
  title: "Nirav Pandey - Resume",
  description: "Resume of Nirav Pandey",
};

export default async function ResumePage() {
  // Edited at /admin/resume (stored in Supabase); content/resume.md is the fallback.
  const { markdown } = await getResumeSource();

  return (
    <main className="flex flex-1 flex-col items-center px-3 py-6 sm:px-8 sm:py-10 print:p-0">
      {/* Toolbar, hidden when printing / saving as PDF. */}
      <div className="mb-4 flex w-full max-w-[210mm] items-center justify-between gap-3 print:hidden">
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-gray-500 transition-colors hover:text-gray-800">
          <PhosphorIcon name="arrow-left" size={16} />
          <span>home</span>
        </Link>
        <DownloadResumeButton />
      </div>

      {/* The A4 sheet: 210 x 297 mm on screen (narrower on phones), exactly one A4 page when printed. */}
      <article className={RESUME_SHEET_CLASS}>
        <MDXRemote source={markdown} options={{ mdxOptions: resumeMdxOptions }} components={resumeComponents} />
      </article>
    </main>
  );
}
