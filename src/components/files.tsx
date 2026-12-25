"use client";

import { useQuery } from "@tanstack/react-query";
import { FileText, FileX2, ImageIcon, LoaderCircle, Paperclip, RotateCw, ShieldAlert, ShieldCheck, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { api, type FileInfo } from "@/lib/api";
import { cn } from "@/lib/cn";
import { fileSize } from "@/lib/format";
import { newId } from "@/lib/new-id";
import { Dialog, useOpen } from "./ui/dialog";
import { messageOf } from "./ui/states";

const TYPES = ["image/jpeg", "image/png", "image/heic", "application/pdf"];
const MOST_BYTES = 10 * 1024 * 1024;
export const MOST_FILES = 10;

type Attachment = {
  key: string;
  file: File;
  projectId: string;
  fileId: string | null;
  stage: "SENDING" | "CHECKING" | "READY" | "FAILED";
  problem: string | null;
  canRetry: boolean;
};

const PROBLEMS: Record<NonNullable<FileInfo["problem"]>, string> = {
  VIRUS_FOUND: "A virus was found in this file",
  NOT_WHAT_IT_CLAIMS: "This file isn't the type its name says",
};

/** Sends picked files straight away, then waits until the backend has checked them. */
export function useAttachments(projectId: string | null) {
  const [items, setItems] = useState<Attachment[]>([]);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  const update = (key: string, change: Partial<Attachment>) =>
    setItems((all) => all.map((one) => (one.key === key ? { ...one, ...change } : one)));

  async function send({ key, file, projectId: project }: Pick<Attachment, "key" | "file" | "projectId">) {
    try {
      const upload = await api.files.start({ projectId: project, name: file.name, contentType: file.type, sizeBytes: file.size });
      update(key, { fileId: upload.id });
      await api.files.send(upload, file);
      let info = await api.files.complete(upload.id);
      update(key, { stage: "CHECKING" });
      while (alive.current && info.status === "SCANNING") {
        await new Promise((resolve) => setTimeout(resolve, 900));
        info = await api.files.get(upload.id);
      }
      update(key, info.status === "READY" ? { stage: "READY" } : { stage: "FAILED", canRetry: false, problem: info.problem ? PROBLEMS[info.problem] : "This file can't be attached" });
    } catch (error) {
      update(key, { stage: "FAILED", canRetry: true, problem: messageOf(error) });
    }
  }

  function add(files: File[]) {
    if (!projectId) return;
    const added = files.slice(0, MOST_FILES - items.length).map((file): Attachment => {
      const problem = !TYPES.includes(file.type) ? "Only JPEG, PNG, HEIC and PDF files can be attached" : file.size > MOST_BYTES ? "Files can be up to 10 MB" : null;
      return { key: newId(), file, projectId, fileId: null, stage: problem ? "FAILED" : "SENDING", problem, canRetry: false };
    });
    setItems((all) => [...all, ...added]);
    added.filter((one) => one.stage === "SENDING").forEach(send);
  }

  return {
    items,
    add,
    retry: (item: Attachment) => { update(item.key, { stage: "SENDING", problem: null }); void send(item); },
    remove: (item: Attachment) => {
      setItems((all) => all.filter((one) => one.key !== item.key));
      if (item.fileId) api.files.remove(item.fileId).catch(() => undefined); // left files are cleaned up by the backend
    },
    clear: () => setItems([]),
    fileIds: items.filter((one) => one.stage === "READY").map((one) => one.fileId!),
    busy: items.some((one) => one.stage === "SENDING" || one.stage === "CHECKING"),
    failed: items.some((one) => one.stage === "FAILED"),
    full: items.length >= MOST_FILES,
  };
}

export type Attachments = ReturnType<typeof useAttachments>;

export function AttachButton({ attachments, disabled, children, className }: { attachments: Attachments; disabled?: boolean; children?: ReactNode; className?: string }) {
  const off = disabled || attachments.full;
  return (
    <label title={children ? undefined : "Add photo or file"} className={cn(
      "inline-flex min-h-12 items-center justify-center gap-2 rounded-control font-semibold transition-colors has-focus-visible:outline-3 has-focus-visible:outline-blue-mid",
      off ? "opacity-50" : "hover:bg-page", className)}>
      <Paperclip aria-hidden className="size-5" />
      {children ?? <span className="sr-only">Add photo or file</span>}
      <input type="file" multiple disabled={off} accept={TYPES.join(",")} className="sr-only"
        onChange={(event) => { attachments.add([...(event.target.files ?? [])]); event.target.value = ""; }} />
    </label>
  );
}

const STAGE = { SENDING: "Sending", CHECKING: "Checking for viruses", READY: "Ready" };

export function AttachmentList({ attachments }: { attachments: Attachments }) {
  if (!attachments.items.length) return null;
  return (
    <ul className="flex flex-col gap-2" aria-live="polite">
      {attachments.items.map((item) => (
        <li key={item.key} className={cn("flex items-center gap-3 rounded-control py-2 pr-1.5 pl-3", item.stage === "FAILED" ? "bg-coral-tint" : "bg-page")}>
          {item.stage === "FAILED" ? <ShieldAlert aria-hidden className="size-5 shrink-0 text-red" />
            : item.stage === "READY" ? <ShieldCheck aria-hidden className="size-5 shrink-0 text-green" />
              : <LoaderCircle aria-hidden className="size-5 shrink-0 text-blue motion-safe:animate-spin" />}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] font-medium">{item.file.name}</span>
            <span className={cn("block text-sm", item.stage === "FAILED" ? "text-red" : "text-muted")}>
              {item.stage === "FAILED" ? item.problem : `${fileSize(item.file.size)} · ${STAGE[item.stage]}`}
            </span>
          </span>
          {item.canRetry && item.stage === "FAILED" && (
            <button type="button" aria-label={`Send ${item.file.name} again`} onClick={() => attachments.retry(item)} className="flex size-10 items-center justify-center rounded-chip hover:bg-white"><RotateCw aria-hidden className="size-4.5" /></button>
          )}
          <button type="button" aria-label={`Remove ${item.file.name}`} onClick={() => attachments.remove(item)} className="flex size-10 items-center justify-center rounded-chip hover:bg-white"><X aria-hidden className="size-4.5" /></button>
        </li>
      ))}
    </ul>
  );
}

/** The files of a posted update or comment. */
export function Files({ ids, className }: { ids: string[]; className?: string }) {
  if (!ids.length) return null;
  return <ul className={cn("flex flex-wrap gap-2", className)}>{ids.map((id) => <li key={id}><FileChip id={id} /></li>)}</ul>;
}

function FileChip({ id }: { id: string }) {
  const [open, setOpen] = useOpen();
  const file = useQuery({ queryKey: ["file", id], queryFn: () => api.files.get(id) });
  const ready = file.data?.status === "READY";
  // Links stop working after a few minutes, so ask for a new one before that
  const link = useQuery({ queryKey: ["file-link", id], queryFn: () => api.files.link(id), enabled: ready, staleTime: 120_000, refetchInterval: 240_000 });
  const box = "flex h-14 max-w-64 items-center gap-2.5 overflow-hidden rounded-control bg-white pr-3.5 text-left ring-1 ring-inset ring-line hover:bg-page";
  if (!file.data) return <span className={cn(box, "w-40 pl-3 text-sm text-muted")}>{file.isError ? "File not available" : "Loading file"}</span>;
  const label = (
    <span className="min-w-0">
      <span className="block truncate text-sm font-semibold text-ink">{file.data.name}</span>
      <span className="block text-sm text-muted">{ready ? fileSize(file.data.sizeBytes) : "Not available"}</span>
    </span>
  );
  if (!ready || !link.data) {
    const Icon = !ready || link.isError ? FileX2 : file.data.contentType.startsWith("image/") ? ImageIcon : FileText;
    return <span className={cn(box, "pl-3")}><Icon aria-hidden className="size-6 shrink-0 text-muted" />{label}</span>;
  }
  if (!file.data.contentType.startsWith("image/")) {
    return <a href={link.data.url} target="_blank" rel="noopener" className={cn(box, "pl-3")}><FileText aria-hidden className="size-6 shrink-0 text-blue" />{label}</a>;
  }
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={box}>
        {/* A private link that changes every few minutes, so there is nothing for next/image to keep */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={link.data.url} alt="" className="size-14 shrink-0 object-cover" />
        {label}
      </button>
      <Dialog open={open} onOpenChange={setOpen} title={file.data.name} className="sm:w-[min(52rem,calc(100vw-2rem))]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={link.data.url} alt={file.data.name} className="max-h-[70dvh] w-full rounded-control object-contain" />
      </Dialog>
    </>
  );
}
