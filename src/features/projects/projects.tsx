"use client";

import { FolderPlus, FolderSearch } from "lucide-react";
import Link from "next/link";
import { api, type ProjectStatus, type ProjectSummary } from "@/lib/api";
import { count } from "@/lib/format";
import { useFilters, useList, useMe, useSearch } from "@/lib/hooks";
import { canCreateProjects } from "@/lib/permissions";
import { Avatars, PageHeader, ProjectTile, Tag } from "@/components/bits";
import { More } from "@/components/more";
import { ButtonLink } from "@/components/ui/button";
import { Chips, SearchBox } from "@/components/ui/field";
import { Empty, Failed, Loading } from "@/components/ui/states";

export function Projects() {
  const me = useMe();
  const [filters, setFilters] = useFilters("status");
  const { typed, setTyped, search } = useSearch();
  const status: ProjectStatus = filters.status === "ARCHIVED" ? "ARCHIVED" : "ACTIVE";
  const list = useList(["projects", "list", status, search], (cursor) => api.projects.list({ status, q: search || undefined, cursor }));
  const mayCreate = canCreateProjects(me);

  return (
    <>
      <PageHeader title="Projects" actions={mayCreate && <ButtonLink href="/projects/new" icon={FolderPlus}>New project</ButtonLink>} />
      <div className="mb-5 flex flex-wrap gap-2">
        <SearchBox label="Search projects" value={typed} onChange={setTyped} className="w-full sm:w-80" />
        <Chips label="Status" value={status} onChange={(value) => setFilters({ status: value === "ACTIVE" ? "" : value })} choices={[{ value: "ACTIVE", label: "Active" }, { value: "ARCHIVED", label: "Archived" }]} />
      </div>
      {list.isPending ? <Loading /> : !list.items ? <Failed error={list.error} onRetry={list.refetch} />
        : list.items.length ? <ul className="grid gap-4 md:grid-cols-2">{list.items.map((project) => <ProjectCard key={project.id} project={project} mine={me.role === "EMPLOYEE"} />)}</ul>
          : (
            <Empty icon={FolderSearch} title={search ? "No project has that name" : status === "ARCHIVED" ? "Nothing is archived" : "No projects yet"}
              action={!search && status === "ACTIVE" && mayCreate && <ButtonLink href="/projects/new" look="secondary">New project</ButtonLink>}>
              {search ? "Check the spelling, or look in the archived ones." : status === "ARCHIVED" ? "Archived projects stay readable here." : mayCreate ? "Create one, then add people and tasks." : "Your manager adds you to projects."}
            </Empty>
          )}
      <More list={list} />
    </>
  );
}

function ProjectCard({ project, mine }: { project: ProjectSummary; mine: boolean }) {
  return (
    <li className="card relative flex flex-col gap-4 p-5 transition-shadow hover:shadow-float">
      <div className="flex items-center gap-3.5">
        <ProjectTile project={project} className="size-12 rounded-[15px] text-lg" />
        <div className="min-w-0 flex-1">
          <Link href={`/projects/${project.id}`} className="block truncate text-lg font-bold tracking-tight after:absolute after:inset-0">{project.name}</Link>
          <p className="text-[15px] text-muted">{count(project.openTasks, "open task")}{mine && project.myOpenTasks > 0 && `, ${project.myOpenTasks} yours`}</p>
        </div>
        {project.status === "ARCHIVED" && <Tag>Archived</Tag>}
      </div>
      <div className="flex min-h-8 items-center justify-between gap-3">
        <Avatars people={project.members} />
        {project.status === "ACTIVE" && <Tag look={project.updatesToday ? "blue" : "plain"}>{project.updatesToday ? count(project.updatesToday, "update") : "No updates"} today</Tag>}
      </div>
    </li>
  );
}
