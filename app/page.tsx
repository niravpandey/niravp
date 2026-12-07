import { getPublishedPosts } from "@/lib/blog";
import { getProjects } from "@/lib/projects";
import { getExperiences } from "@/lib/experience";
import { getHomeBlogLimit } from "@/lib/site-settings";
import { getHeadshotUrls } from "@/lib/headshots";
import HomeClient from "@/components/HomeClient";

export default async function Home() {
  const [posts, projects, experiences, homeBlogLimit, headshots] = await Promise.all([
    getPublishedPosts(),
    getProjects(),
    getExperiences(),
    getHomeBlogLimit(),
    getHeadshotUrls(),
  ]);

  return (
    <HomeClient
      // One extra: the newest is featured, so the list under it still shows the configured number.
      posts={posts.slice(0, homeBlogLimit + 1)}
      projects={projects}
      experiences={experiences}
      headshots={headshots}
    />
  );
}
