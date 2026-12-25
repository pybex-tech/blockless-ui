"use client";

import { useQuery } from "@tanstack/react-query";
import { Archive, ArchiveRestore, ClipboardList, Ellipsis, ListPlus, Pencil, UserMinus, UserPlus } from "lucide-react";
import Link from "next/link";
import { use, useState } from "react";
import { api, type Member, type Project, type Task, type TaskPage, type TaskStatus } from "@/lib/api";
import { count, ROLE } from "@/lib/format";
import { useAction, useFilters, useList, useMe, usePeople } from "@/lib/hooks";
import { canEditProject, canSeeTeam, isAdmin, managesPeople } from "@/lib/permissions";
import { Avatar, PageHeader, ProjectTile, Section, Tag } from "@/components/bits";
import { More } from "@/components/more";
import { PeopleChecklist } from "@/components/people-checklist";
import { Button, ButtonLink, IconButton } from "@/components/ui/button";
import { Confirm, Dialog, useOpen } from "@/components/ui/dialog";
import { FilterSelect, SelectField, TextArea, TextField } from "@/components/ui/field";
import { Menu } from "@/components/ui/menu";
import { Empty, Failed, FormError, Loading } from "@/components/ui/states";
import { TaskRow } from "../tasks/task-row";

export function ProjectPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = use(params);
  const project = useQuery({ queryKey: ["projects", projectId], queryFn: () => api.projects.get(projectId) });
  if (project.isPending) return <Loading />;
  if (!project.data) return <Failed error={project.error} onRetry={project.refetch} />;
  return <Details project={project.data} />;
}

function Details({ project }: { project: Project }) {
  const me = useMe();
  const [editing, setEditing] = useOpen();
  const [archiving, setArchiving] = useOpen();
  const mayEdit = canEditProject(me, project);
  const active = project.status === "ACTIVE";
  const setStatus = useAction(() => api.projects.change(project.id, project.version, { status: active ? "ARCHIVED" : "ACTIVE" }), {
    done: (saved) => (saved.status === "ARCHIVED" ? "Project archived" : "Project is active again"), quiet: active, onDone: () => setArchiving(false),
  });

  return (
    <>
      <PageHeader title={project.name} lead={<ProjectTile project={project} className="size-14 rounded-[18px] text-xl" />}
        about={<span className="flex flex-wrap items-center gap-2">Managed by {project.manager.id === me.id ? "you" : project.manager.name} · {count(project.memberCount, "person", "people")}{!active && <Tag look="yellow">Archived</Tag>}</span>}
        actions={<>
          {active && <ButtonLink href={`/tasks/new?project=${project.id}`} icon={ListPlus}>New task</ButtonLink>}
          {canSeeTeam(me) && <ButtonLink href={`/updates?project=${project.id}`} look="secondary">See updates</ButtonLink>}
          {mayEdit && (
            <Menu trigger={<IconButton icon={Ellipsis} label="More" className="size-12 bg-white ring-1 ring-line ring-inset" />} items={[
              { label: "Edit project", icon: Pencil, onSelect: () => setEditing(true) },
              active ? { label: "Archive project", icon: Archive, onSelect: () => setArchiving(true) } : { label: "Make active again", icon: ArchiveRestore, onSelect: () => setStatus.mutate() },
            ]} />
          )}
        </>} />
      {project.description && <p className="mb-6 max-w-3xl whitespace-pre-line">{project.description}</p>}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <Tasks project={project} />
        <Members project={project} mayEdit={mayEdit && active} />
      </div>

      <Dialog open={editing} onOpenChange={setEditing} title="Edit project"><EditForm project={project} onDone={() => setEditing(false)} /></Dialog>
      <Confirm open={archiving} onOpenChange={setArchiving} title={`Archive ${project.name}?`} action="Archive project" busy={setStatus.isPending} onConfirm={() => setStatus.mutate()} error={<FormError error={setStatus.error} />}>
        <p>Nobody can add tasks, updates or comments to it any more. Everything stays readable, and you can make it active again.</p>
      </Confirm>
    </>
  );
}

function Tasks({ project }: { project: Project }) {
  const [filters, setFilters] = useFilters("status", "person");
  const members = useQuery({ queryKey: ["projects", project.id, "members"], queryFn: () => api.projects.members(project.id) });
  const list = useList<Task, TaskPage>(["tasks", "project", project.id, filters], (cursor) => api.tasks.list({
    projectId: project.id, status: (filters.status || undefined) as TaskStatus | undefined, assigneeId: filters.person || undefined, cursor,
  }));
  return (
    <Section title="Tasks" count={list.data?.pages[0].summary?.total}>
      <div className="flex flex-wrap gap-2">
        <FilterSelect label="Status" value={filters.status} onChange={(event) => setFilters({ status: event.target.value })} className="min-w-40 flex-1 sm:max-w-52">
          <option value="">All open</option>
          <option value="BLOCKED">Blocked</option><option value="ON_TRACK">On track</option><option value="PENDING">Pending</option><option value="COMPLETED">Completed</option><option value="CANCELLED">Cancelled</option>
        </FilterSelect>
        <FilterSelect label="Assigned to" value={filters.person} onChange={(event) => setFilters({ person: event.target.value })} className="min-w-40 flex-1 sm:max-w-52">
          <option value="">Everyone</option><option value="me">Me</option>
          {members.data?.items.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
        </FilterSelect>
      </div>
      {list.isPending ? <Loading /> : !list.items ? <Failed error={list.error} onRetry={list.refetch} />
        : list.items.length ? <ul className="card overflow-hidden">{list.items.map((task) => <TaskRow key={task.id} task={task} showProject={false} showAssignee />)}</ul>
          : <Empty icon={ClipboardList} title="No tasks here" action={project.status === "ACTIVE" && <ButtonLink href={`/tasks/new?project=${project.id}`} look="secondary">New task</ButtonLink>} />}
      <More list={list} />
    </Section>
  );
}

function Members({ project, mayEdit }: { project: Project; mayEdit: boolean }) {
  const me = useMe();
  const [adding, setAdding] = useOpen();
  const [leaving, setLeaving] = useState<Member | null>(null);
  const members = useQuery({ queryKey: ["projects", project.id, "members"], queryFn: () => api.projects.members(project.id) });
  const people = usePeople(canSeeTeam(me));
  const remove = useAction((member: Member) => api.projects.removeMember(project.id, member.id), { quiet: true, done: (_, member) => `${member.name} is off this project`, onDone: () => setLeaving(null) });

  return (
    <Section title="People" action={mayEdit && <Button look="quiet" size="sm" icon={UserPlus} onClick={() => setAdding(true)}>Add</Button>}>
      {members.isPending ? <Loading rows={2} /> : !members.data ? <Failed error={members.error} onRetry={members.refetch} /> : (
        <ul className="card px-4">
          {members.data.items.map((member) => {
            const mayOpen = isAdmin(me) || member.id === me.id || people.data?.some((person) => person.id === member.id);
            return (
              <li key={member.id} className="flex min-h-15 items-center gap-3 border-b border-line last:border-0">
                <Avatar person={member} />
                <span className="min-w-0 flex-1 truncate font-medium">
                  {mayOpen && canSeeTeam(me) ? <Link href={`/people/${member.id}`} className="hover:underline">{member.name}</Link> : member.name}
                </span>
                {member.projectManager ? <Tag look="blue">Manager</Tag> : managesPeople(member.role) && <Tag>{ROLE[member.role]}</Tag>}
                {mayEdit && !member.projectManager && <IconButton icon={UserMinus} label={`Take ${member.name} off this project`} onClick={() => { remove.reset(); setLeaving(member); }} className="-mr-2 size-10 text-muted" />}
              </li>
            );
          })}
        </ul>
      )}
      <Dialog open={adding} onOpenChange={setAdding} title="Add people" about={isAdmin(me) ? undefined : "You can add people from your own team."}>
        {people.data && members.data ? <AddMembers project={project} people={people.data.filter((person) => !members.data.items.some((member) => member.id === person.id))} onDone={() => setAdding(false)} /> : <Loading rows={2} />}
      </Dialog>
      <Confirm open={leaving !== null} onOpenChange={(open) => !open && setLeaving(null)} title={`Take ${leaving?.name ?? "them"} off this project?`} action="Take off" busy={remove.isPending} onConfirm={() => leaving && remove.mutate(leaving)}
        error={<FormError error={remove.error} />}>
        <p>They no longer see this project or its tasks. What they posted stays.</p>
      </Confirm>
    </Section>
  );
}

function AddMembers({ project, people, onDone }: { project: Project; people: Parameters<typeof PeopleChecklist>[0]["people"]; onDone: () => void }) {
  const [chosen, setChosen] = useState<string[]>([]);
  const add = useAction(async () => { for (const id of chosen) await api.projects.addMember(project.id, id); }, { quiet: true, done: () => `${count(chosen.length, "person", "people")} added`, onDone });
  return (
    <form className="flex flex-col gap-5" onSubmit={(event) => { event.preventDefault(); add.mutate(); }}>
      <PeopleChecklist label="People" people={people} chosen={chosen} onChange={setChosen} />
      <FormError error={add.error} />
      <Button type="submit" busy={add.isPending} disabled={!chosen.length}>{chosen.length ? `Add ${count(chosen.length, "person", "people")}` : "Add"}</Button>
    </form>
  );
}

function EditForm({ project, onDone }: { project: Project; onDone: () => void }) {
  const me = useMe();
  const people = usePeople(isAdmin(me));
  const [version, setVersion] = useState(project.version);
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description ?? "");
  const [managerId, setManagerId] = useState(project.manager.id);
  const save = useAction(() => api.projects.change(project.id, version, { name, description, managerId: isAdmin(me) ? managerId : undefined }), { quiet: true, done: "Project saved", onDone });
  const reload = useAction(() => api.projects.get(project.id), {
    onDone: (latest) => { setVersion(latest.version); setName(latest.name); setDescription(latest.description ?? ""); setManagerId(latest.manager.id); save.reset(); },
  });
  return (
    <form noValidate className="flex flex-col gap-5" onSubmit={(event) => { event.preventDefault(); if (name.trim()) save.mutate(); }}>
      <TextField label="Project name" value={name} maxLength={100} onChange={(event) => setName(event.target.value)} error={name.trim() ? undefined : "Give the project a name"} />
      <TextArea label="Description" optional rows={4} value={description} maxLength={2000} onChange={(event) => setDescription(event.target.value)} />
      {isAdmin(me) && (
        <SelectField label="Manager" value={managerId} onChange={(event) => setManagerId(event.target.value)}>
          {(people.data?.filter((person) => managesPeople(person.role)) ?? [project.manager]).map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
        </SelectField>
      )}
      <FormError error={save.error} onReload={() => reload.mutate()} />
      <Button type="submit" busy={save.isPending || reload.isPending}>Save</Button>
    </form>
  );
}
