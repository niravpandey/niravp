import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * How resume Markdown renders. Shared by the public /resume page and the admin editor's preview,
 * so the preview matches the real page.
 */

/** Classes for the A4 sheet. `resume-sheet` hooks the print stylesheet in app/globals.css. */
export const RESUME_SHEET_CLASS =
  "resume-sheet w-full max-w-[210mm] border border-line bg-white px-5 py-6 text-[8.5pt] leading-[1.25] text-gray-900 shadow-[0_8px_30px_color-mix(in_oklab,var(--ink)_12%,transparent)] sm:min-h-[297mm] sm:px-[16mm] sm:py-[14mm]";

/** Splits "Left | Right" heading text so the right part (dates, places) sits on the right. */
function splitEntry(children: ReactNode) {
  if (typeof children !== "string" || !children.includes(" | ")) return { left: children, right: null };
  const [left, ...rest] = children.split(" | ");
  return { left, right: rest.join(" | ") };
}

export const resumeComponents = {
  h1: ({ className, ...props }: ComponentPropsWithoutRef<"h1">) => (
    <h1 className={cn("font-serif text-[18pt] font-heading leading-tight text-heading", className)} {...props} />
  ),
  h2: ({ className, ...props }: ComponentPropsWithoutRef<"h2">) => (
    <h2
      className={cn(
        "mt-[5mm] border-b border-gray-300 pb-[1mm] font-serif text-[10pt] font-heading uppercase tracking-wide text-heading",
        className,
      )}
      {...props}
    />
  ),
  h3: ({ children, className, ...props }: ComponentPropsWithoutRef<"h3">) => {
    const { left, right } = splitEntry(children);
    return (
      <h3 className={cn("mt-[3mm] flex items-baseline justify-between gap-4 font-bold", className)} {...props}>
        <span>{left}</span>
        {right && <span className="shrink-0 font-normal text-gray-600">{right}</span>}
      </h3>
    );
  },
  p: ({ className, ...props }: ComponentPropsWithoutRef<"p">) => <p className={cn("mt-[1mm]", className)} {...props} />,
  ul: ({ className, ...props }: ComponentPropsWithoutRef<"ul">) => (
    <ul className={cn("mt-[1mm] list-disc space-y-0 pl-[5mm] marker:text-gray-400", className)} {...props} />
  ),
  em: ({ className, ...props }: ComponentPropsWithoutRef<"em">) => (
    <em className={cn("text-gray-700", className)} {...props} />
  ),
  a: ({ className, ...props }: ComponentPropsWithoutRef<"a">) => (
    <a className={cn("text-blue-900 underline-offset-2 hover:underline", className)} {...props} />
  ),
};
