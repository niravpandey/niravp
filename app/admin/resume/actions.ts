"use server";

import { revalidatePath } from "next/cache";
import { serialize } from "next-mdx-remote/serialize";
import { isAdminEmail } from "@/lib/auth/admin";
import { MAX_RESUME_BYTES, RESUME_BUCKET, RESUME_OBJECT_PATH, resumeMdxOptions } from "@/lib/resume";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !isAdminEmail(user.email)) throw new Error("You are not authorized to edit the resume.");
}

/** Compiles resume Markdown for the editor's live preview. */
export async function compileResumePreview(markdown: string) {
  await requireAdmin();
  return serialize(markdown, { mdxOptions: resumeMdxOptions });
}

/** Saves the resume Markdown to Supabase storage and refreshes the public /resume page. */
export async function saveResumeAction(markdown: string) {
  await requireAdmin();

  if (!markdown.trim()) throw new Error("The resume is empty.");
  const bytes = new TextEncoder().encode(markdown);
  if (bytes.byteLength > MAX_RESUME_BYTES) throw new Error(`The resume must be under ${MAX_RESUME_BYTES / 1024}KB.`);

  const admin = createAdminClient();
  const { error } = await admin.storage.from(RESUME_BUCKET).upload(RESUME_OBJECT_PATH, bytes, {
    contentType: "text/markdown; charset=utf-8",
    cacheControl: "0",
    upsert: true,
  });
  if (error) throw new Error(`Could not save the resume: ${error.message}`);

  revalidatePath("/resume");
  revalidatePath("/admin/resume");
}
