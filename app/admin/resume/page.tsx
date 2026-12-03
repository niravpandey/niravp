import Link from "next/link";
import Footer from "@/components/layout/Footer";
import PhosphorIcon from "@/components/ui/PhosphorIcon";
import { getResumeSource } from "@/lib/resume";
import ResumeEditor from "./ResumeEditor";

export default async function AdminResumePage() {
  const { markdown, fromSupabase } = await getResumeSource();

  return (
    <div className="flex min-h-screen flex-col font-sans">
      <main className="flex flex-1 flex-col items-center px-4 py-16 sm:px-8 sm:py-24 lg:px-8">
        <div className="w-full max-w-[1400px]">
          <Link href="/admin" className="inline-flex items-center gap-2 text-sm text-gray-500 transition-colors hover:text-gray-800">
            <PhosphorIcon name="arrow-left" size={16} />
            <span>Admin</span>
          </Link>

          <div className="mt-6 mb-8 border-b border-line pb-5">
            <h1 className="text-3xl font-semibold text-mauve-500">Resume</h1>
            <p className="mt-1 text-sm text-gray-500">
              Edit the Markdown behind <Link href="/resume" className="text-blue-900 underline-offset-2 hover:underline">/resume</Link>.
              {" "}
              {fromSupabase
                ? "Saved in Supabase."
                : "Not saved to Supabase yet, so this is the copy in content/resume.md. Saving stores it in Supabase."}
            </p>
          </div>

          <ResumeEditor initialMarkdown={markdown} />
        </div>
      </main>
      <Footer />
    </div>
  );
}
