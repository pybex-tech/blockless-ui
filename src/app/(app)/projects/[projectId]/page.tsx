import type { Metadata } from "next";
import { ProjectPage } from "@/features/projects/project-page";

export const metadata: Metadata = { title: "Project" };

export default function Page({ params }: PageProps<"/projects/[projectId]">) {
  return <ProjectPage params={params} />;
}
