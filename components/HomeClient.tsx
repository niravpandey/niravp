"use client";

import BlogSection from "@/components/home/BlogSection";
import ExperienceSection from "@/components/home/ExperienceSection";
import GallerySection from "@/components/home/GallerySection";
import HeroSection from "@/components/home/HeroSection";
import ProjectSection from "@/components/home/ProjectSection";
import Footer from "@/components/layout/Footer";
import type { PostSummary } from "@/lib/blog";
import type { Experience } from "@/lib/experience";
import type { Project } from "@/lib/projects";

type HomeClientProps = {
  posts: PostSummary[];
  projects: Project[];
  experiences: Experience[];
  headshots: string[];
};

export default function HomeClient({ posts, projects, experiences, headshots }: HomeClientProps) {
  return (
    <div className="home-dreamy-bg flex min-h-screen flex-1 flex-col items-center font-sans">
      <main className="flex w-full flex-col items-center px-4 pt-8 pb-6 sm:items-start sm:px-8 sm:pt-12 sm:pb-8 lg:px-16">
        {/* From xl up, both rows share one pair of columns (subgrid), so Projects and My Writing start at the same
            x. Column one is sized to the hero (too wide for a half column); column two takes the rest. Below xl the
            rows lay out on their own: the first stacks, the second splits in two from lg. The old Skills grid is
            retired; each project shows the logos of the skills it uses instead. The full skill list stays in the
            database (admin → Skills) and components/home/SkillSection.tsx, for later. */}
        <div className="grid w-full grid-cols-1 xl:grid-cols-[auto_minmax(0,1fr)] xl:gap-x-20">
          <div className="grid grid-cols-1 gap-y-8 border-b border-line pb-5 xl:col-span-2 xl:grid-cols-subgrid [&>*]:min-w-0">
            <HeroSection headshots={headshots} />
            <ProjectSection projects={projects} />
          </div>

          <div className="grid grid-cols-1 gap-y-8 lg:grid-cols-2 lg:gap-x-20 xl:col-span-2 xl:grid-cols-subgrid [&>*]:min-w-0">
            {/* contain: inline-size: Experience fills column one but its long lines don't widen it (the hero sets
                the width). */}
            <div className="xl:[contain:inline-size]">
              <ExperienceSection experiences={experiences} />
            </div>
            <BlogSection posts={posts} />
          </div>
        </div>
      </main>

      {/* Gallery strip at the very end: a reward for scrolling all the way down. */}
      <div className="w-full pt-2 pb-6 sm:pb-8">
        <GallerySection />
      </div>
      {/* Spacer: on very tall screens the leftover space goes here, so the gallery stays right after the content. */}
      <div className="flex-1" />
      <Footer />
    </div>
  );
}
