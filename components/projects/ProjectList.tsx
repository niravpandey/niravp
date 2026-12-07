import Image from "next/image";
import PhosphorIcon from "@/components/ui/PhosphorIcon";
import type { Project } from "@/lib/projects";
import { cn } from "@/lib/utils";

/** Projects as a divided list, each with its image, description and the logos of the skills it uses. */
export default function ProjectList({ projects, className }: { projects: Project[]; className?: string }) {
  return (
    <div className={cn("divide-y divide-line/50", className)}>
      {projects.map((project) => {
        // Linked skills carry their logo; projects without links fall back to their plain-text tags.
        const skills =
          project.skills.length > 0
            ? project.skills.map((skill) => ({ name: skill.name, iconUrl: skill.icon_url }))
            : project.tags.map((tag) => ({ name: tag, iconUrl: null }));

        return (
          <article key={project.id} className="flex gap-4 py-4 first:pt-0">
            {project.image_url && (
              <div className="relative h-20 w-20 shrink-0 overflow-hidden border border-line bg-gray-100">
                <Image
                  src={project.image_url}
                  alt={project.image_alt || `${project.title} preview`}
                  fill
                  sizes="80px"
                  className="object-cover"
                />
              </div>
            )}

            <div className="min-w-0 flex-1">
              <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
                <a
                  href={project.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-center gap-1 font-medium hover:underline"
                >
                  {project.title}
                  <PhosphorIcon
                    name="arrow-square-out"
                    size={14}
                    className="opacity-0 transition-opacity duration-150 group-hover:opacity-100"
                  />
                </a>
                <span className="shrink-0 text-sm text-gray-500">{project.org}</span>
              </div>
              <p className="mt-1 text-sm text-gray-600">{project.description}</p>

              {skills.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {skills.map((skill) => (
                    <span
                      key={skill.name}
                      className="inline-flex items-center gap-1.5 rounded-full border border-line px-2 py-0.5 text-xs text-gray-600"
                    >
                      {skill.iconUrl && (
                        <Image src={skill.iconUrl} alt="" width={14} height={14} unoptimized className="h-3.5 w-3.5 object-contain" />
                      )}
                      {skill.name}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
