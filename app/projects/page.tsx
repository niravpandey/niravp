import type { Metadata } from "next";
import Footer from "@/components/layout/Footer";
import ProjectList from "@/components/projects/ProjectList";
import SkillsUsed from "@/components/projects/SkillsUsed";
import { getProjects } from "@/lib/projects";

export const metadata: Metadata = {
  title: "Projects · Nirav Pandey",
  description: "Everything I've built, with the tools each one uses.",
};

/** Every project, in the order set in admin. The home page shows only the first few. */
export default async function ProjectsPage() {
  const projects = await getProjects();

  return (
    <div className="flex flex-1 flex-col font-sans">
      <main className="flex flex-1 flex-col items-center px-4 py-16 sm:px-8 sm:py-24 lg:px-16">
        <div className="mx-auto w-full max-w-4xl">
          {/* The page header: a dictionary entry for "project" (matching the blog page), with the "Skills used"
              panel beside it (below it on small screens). */}
          <header className="grid grid-cols-1 gap-8 border-b border-line pb-8 lg:grid-cols-[minmax(0,1fr)_17rem]">
            <div className="min-w-0">
              <h1 className="font-serif text-4xl font-heading leading-none tracking-heading text-heading sm:text-5xl">project</h1>
              <p className="mt-3 text-gray-600">
                <span className="font-serif italic">noun</span>
                <span className="mx-2 text-gray-400">|</span>
                <span>\ˈprä-ˌjekt\</span>
              </p>
              <div className="mt-4 flex max-w-2xl gap-3 text-gray-700">
                <span className="font-bold text-heading">1</span>
                <p>
                  a piece of planned work or an activity that is finished over a period of time and intended to achieve a
                  particular purpose
                </p>
              </div>
            </div>
            <SkillsUsed projects={projects} />
          </header>

          {projects.length === 0 ? (
            <p className="mt-8 text-sm text-gray-500">No projects published yet.</p>
          ) : (
            <ProjectList projects={projects} className="mt-8" />
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
