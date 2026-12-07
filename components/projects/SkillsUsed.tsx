import Image from "next/image";
import type { Project } from "@/lib/projects";
import { cn } from "@/lib/utils";

type SkillUse = { name: string; iconUrl: string | null; count: number };

/** How many skills the panel shows: the most used, ties broken A–Z. */
const TOP_SKILLS = 5;

/** Every skill across the projects, with how many projects use it (most used first, then A–Z). */
function collectSkills(projects: Project[]): SkillUse[] {
  const byName = new Map<string, SkillUse>();
  for (const project of projects) {
    // Same rule as the project list: linked skills (with logos), else the project's plain-text tags.
    const skills =
      project.skills.length > 0
        ? project.skills.map((skill) => ({ name: skill.name, iconUrl: skill.icon_url }))
        : project.tags.map((tag) => ({ name: tag, iconUrl: null }));
    for (const skill of skills) {
      const existing = byName.get(skill.name);
      if (existing) {
        existing.count += 1;
        existing.iconUrl ??= skill.iconUrl;
      } else byName.set(skill.name, { ...skill, count: 1 });
    }
  }
  return [...byName.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** "Skills used": the top few skills' logos and names, with a bar for how many projects use each. */
export default function SkillsUsed({ projects, className }: { projects: Project[]; className?: string }) {
  const allSkills = collectSkills(projects);
  if (allSkills.length === 0) return null;
  const skills = allSkills.slice(0, TOP_SKILLS);
  const most = skills[0].count;

  return (
    <section aria-labelledby="skills-used" className={cn("text-sm", className)}>
      <h2 id="skills-used" className="border-b border-line pb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">
        Top skills used
      </h2>
      <ul className="mt-2.5 flex flex-col gap-1.5">
        {skills.map((skill) => (
          <li key={skill.name} className="flex items-center gap-2.5">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center">
              {skill.iconUrl ? (
                <Image src={skill.iconUrl} alt="" width={18} height={18} unoptimized className="h-[18px] w-[18px] object-contain" />
              ) : (
                <span className="h-1.5 w-1.5 rounded-full bg-gray-300" />
              )}
            </span>
            <span className="w-24 shrink-0 truncate text-gray-700" title={skill.name}>
              {skill.name}
            </span>
            {/* Bar: share of projects using this skill, relative to the most used one. */}
            <span className="h-1.5 flex-1 bg-gray-100">
              <span className="block h-full bg-accent-2" style={{ width: `${(skill.count / most) * 100}%` }} />
            </span>
            <span className="w-4 shrink-0 text-right text-xs tabular-nums text-gray-500">{skill.count}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2.5 text-xs text-gray-400">
        Top {skills.length} of {allSkills.length} skills across {projects.length} project{projects.length === 1 ? "" : "s"}
      </p>
    </section>
  );
}
