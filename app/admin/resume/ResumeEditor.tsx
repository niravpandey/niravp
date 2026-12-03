"use client";

import { useEffect, useEffectEvent, useState, useTransition } from "react";
import { MDXRemote, type MDXRemoteSerializeResult } from "next-mdx-remote";
import { RESUME_SHEET_CLASS, resumeComponents } from "@/components/resume/resumeComponents";
import { compileResumePreview, saveResumeAction } from "./actions";

const PREVIEW_DELAY_MS = 500;

export default function ResumeEditor({ initialMarkdown }: { initialMarkdown: string }) {
  const [markdown, setMarkdown] = useState(initialMarkdown);
  const [savedMarkdown, setSavedMarkdown] = useState(initialMarkdown);
  const [preview, setPreview] = useState<MDXRemoteSerializeResult | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [status, setStatus] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [saving, startSaving] = useTransition();
  const dirty = markdown !== savedMarkdown;

  // Re-render the preview once typing pauses.
  useEffect(() => {
    let cancelled = false;
    const timeoutId = window.setTimeout(() => {
      compileResumePreview(markdown)
        .then((compiled) => {
          if (cancelled) return;
          setPreview(compiled);
          setPreviewError(null);
        })
        .catch((cause: unknown) => {
          if (!cancelled) setPreviewError(cause instanceof Error ? cause.message : "Could not render the preview.");
        });
    }, PREVIEW_DELAY_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [markdown]);

  function save() {
    if (saving || !dirty) return;
    const toSave = markdown;
    setStatus(null);
    startSaving(async () => {
      try {
        await saveResumeAction(toSave);
        setSavedMarkdown(toSave);
        setStatus({ kind: "success", text: "Saved. /resume is updated." });
      } catch (cause: unknown) {
        setStatus({ kind: "error", text: cause instanceof Error ? cause.message : "Could not save the resume." });
      }
    });
  }

  // Cmd/Ctrl+S saves.
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
      event.preventDefault();
      save();
    }
  });
  useEffect(() => {
    const handler = (event: KeyboardEvent) => onKeyDown(event);
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const handler = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={save}
          disabled={saving || !dirty}
          className="border border-line bg-white/60 px-3 py-1.5 text-sm text-gray-700 transition-colors hover:bg-white/80 disabled:opacity-40"
        >
          {saving ? "Saving..." : "Save"}
        </button>
        <button
          type="button"
          onClick={() => {
            setMarkdown(savedMarkdown);
            setStatus(null);
          }}
          disabled={saving || !dirty}
          className="text-sm text-gray-500 underline-offset-2 hover:underline disabled:opacity-40 disabled:hover:no-underline"
        >
          Discard changes
        </button>
        <span className="text-xs text-gray-400">{dirty ? "Unsaved changes · Cmd/Ctrl+S saves" : "All changes saved"}</span>
        {status && (
          <span className={status.kind === "error" ? "text-xs text-red-500" : "text-xs text-green-600"}>{status.text}</span>
        )}
      </div>

      <p className="text-xs text-gray-400">
        # name · ## section · ### Entry | dates (text after &quot; | &quot; sits on the right) · - bullet · **bold** · *italic*
      </p>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_auto]">
        <textarea
          value={markdown}
          onChange={(event) => setMarkdown(event.target.value)}
          spellCheck
          aria-label="Resume Markdown"
          className="h-[297mm] min-h-96 w-full resize-y border border-line bg-white/70 p-4 font-mono text-[13px] leading-6 text-gray-900 focus:outline-none"
        />

        <div className="min-w-0 overflow-x-auto">
          {previewError ? (
            <p className="text-sm text-red-500">{previewError}</p>
          ) : preview ? (
            <article className={RESUME_SHEET_CLASS}>
              <MDXRemote {...preview} components={resumeComponents} />
            </article>
          ) : (
            <p className="text-sm text-gray-400">Rendering preview...</p>
          )}
        </div>
      </div>
    </div>
  );
}
