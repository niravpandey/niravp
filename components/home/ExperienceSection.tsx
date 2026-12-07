import Image from "next/image";
import PhosphorIcon from "@/components/ui/PhosphorIcon";
import SectionHeading from "@/components/ui/SectionHeading";
import type { Experience } from "@/lib/experience";

export default function ExperienceSection({ experiences }: { experiences: Experience[] }) {
  if (experiences.length === 0) return null;

  return (
    <section className="w-full py-8">
      <SectionHeading>Experience</SectionHeading>

      <div className="mt-5 divide-y divide-line/50">
        {experiences.map((experience) => {
          const meta = [experience.organization, experience.subtitle].filter(Boolean).join(" · ");

          return (
            <article key={experience.id} className="flex items-start gap-3 py-3 first:pt-0 sm:gap-4">
              {/* Same-size tile for every logo; its colour is set per experience in admin so each logo sits on a matching background. */}
              <div
                className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-md border border-line bg-white p-1"
                style={experience.logo_bg ? { backgroundColor: experience.logo_bg } : undefined}
              >
                {experience.logo_url ? (
                  <Image src={experience.logo_url} alt="" width={24} height={24} className="h-full w-full object-contain" />
                ) : (
                  <PhosphorIcon name="folder" size={16} className="text-mauve-500" />
                )}
              </div>

              {/* Role, organisation and description in one column... */}
              <div className="min-w-0 flex-1">
                <h3 className="text-sm text-gray-900">
                  <span className="font-medium">{experience.title}</span>
                  {meta && <span className="text-mauve-500"> · {meta}</span>}
                </h3>
                {experience.description && (
                  <p className="mt-0.5 text-sm leading-6 text-gray-600">{experience.description}</p>
                )}
              </div>

              {/* ...and the dates in their own fixed column on the right, so text never runs underneath them. */}
              {experience.date_range && (
                <p className="w-20 shrink-0 pt-0.5 text-right text-xs uppercase tracking-wide text-gray-400">
                  {experience.date_range}
                </p>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
