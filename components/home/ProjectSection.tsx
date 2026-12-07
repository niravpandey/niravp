import ProjectList from "@/components/projects/ProjectList";
import SectionHeading from "@/components/ui/SectionHeading";
import ViewAllLink from "@/components/ui/ViewAllLink";
import type { Project } from "@/lib/projects";

/** Projects shown on the home page: the first few by their admin order; the rest live on /projects. */
const HOME_PROJECT_LIMIT = 3;

export default function ProjectSection({ projects }: { projects: Project[] }) {
  return (
    <div>
      {/* Heading with a boxed "View all" button on the right. */}
      <div className="flex items-center justify-between gap-4">
        <SectionHeading>Projects</SectionHeading>
        <ViewAllLink href="/projects">View all</ViewAllLink>
      </div>

      {projects.length === 0 ? (
        <p className="mt-4 text-sm text-gray-500">No projects published yet.</p>
      ) : (
        <ProjectList projects={projects.slice(0, HOME_PROJECT_LIMIT)} className="mt-4" />
      )}
    </div>
  );
}
