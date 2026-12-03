import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import remarkGfm from "remark-gfm";
import { createAdminClient } from "@/lib/supabase/admin";

/** The resume Markdown lives in the Assets bucket so it can be edited from /admin/resume. */
export const RESUME_BUCKET = "Assets";
export const RESUME_OBJECT_PATH = "resume.md";
export const MAX_RESUME_BYTES = 200 * 1024;

/** Used until a resume has been saved to Supabase. */
const FALLBACK_PATH = path.join(process.cwd(), "content", "resume.md");

/** Parse as plain Markdown, not MDX, so characters like < and { in the text are safe. */
export const resumeMdxOptions = {
  format: "md" as const,
  remarkPlugins: [remarkGfm],
};

export type ResumeSource = { markdown: string; fromSupabase: boolean };

/**
 * Reads the resume Markdown from Supabase storage, falling back to content/resume.md when it has
 * never been saved there. Uses the service-role client (no cookies), so /resume stays prerendered;
 * saving calls revalidatePath("/resume").
 */
export async function getResumeSource(): Promise<ResumeSource> {
  const admin = createAdminClient();
  const { data, error } = await admin.storage.from(RESUME_BUCKET).download(RESUME_OBJECT_PATH);

  if (!error && data) {
    const markdown = await data.text();
    if (markdown.trim()) return { markdown, fromSupabase: true };
  }

  return { markdown: await fs.readFile(FALLBACK_PATH, "utf8"), fromSupabase: false };
}
