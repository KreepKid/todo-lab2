"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import type { Priority, Status, TaskShape } from "@/lib/types";

// ─── Task include (used in every query returning a task) ──────────────────────
const TASK_INCLUDE = {
  project:  true,
  tags:     { include: { tag: true } },
  children: {
    include: {
      tags:     { include: { tag: true } },
      children: true,
      project:  true,
    },
  },
} as const;

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Record a field change in TaskHistory (append-only, never deleted) */
async function recordHistory(
  taskId:   string,
  field:    string,
  oldValue: string | null | undefined,
  newValue: string | null | undefined,
) {
  if (String(oldValue ?? "") === String(newValue ?? "")) return;
  await prisma.taskHistory.create({
    data: {
      taskId,
      field,
      oldValue: oldValue != null ? String(oldValue) : null,
      newValue: newValue != null ? String(newValue) : null,
    },
  });
}

// ─── Read ─────────────────────────────────────────────────────────────────────

export async function getTasks({
  archived = false,
  projectId,
}: {
  archived?:  boolean;
  projectId?: string;
} = {}) {
  return prisma.task.findMany({
    where: {
      archived,
      parentId: null, // top-level tasks only; children come via the include
      ...(projectId ? { projectId } : {}),
    },
    include: TASK_INCLUDE,
    orderBy: { createdAt: "desc" },
  }) as unknown as Promise<TaskShape[]>;
}

export async function getTask(id: string) {
  return prisma.task.findUnique({
    where:   { id },
    include: { ...TASK_INCLUDE, history: { orderBy: { changedAt: "desc" } } },
  }) as unknown as Promise<TaskShape | null>;
}

export async function getAllTags() {
  return prisma.tag.findMany({ orderBy: { name: "asc" } });
}

export async function getAllProjects() {
  return prisma.project.findMany({
    orderBy: { name: "asc" },
    include: { tasks: { where: { archived: false } } },
  });
}

// ─── Create ───────────────────────────────────────────────────────────────────

export async function createTask(formData: FormData) {
  const title       = String(formData.get("title")       ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  const dueDate     = String(formData.get("dueDate")     ?? "");
  const topic       = String(formData.get("topic")       ?? "").trim();
  const status      = (formData.get("status")   as Status)   || "TODO";
  const priority    = (formData.get("priority") as Priority) || "P2";
  const effortRaw   = formData.get("effort");
  const effort      = effortRaw ? Number(effortRaw) : null;
  const projectId   = String(formData.get("projectId") ?? "").trim() || null;
  const parentId    = String(formData.get("parentId")  ?? "").trim() || null;
  const tagIds      = formData.getAll("tagIds").map(String).filter(Boolean);

  if (!title || !dueDate || !topic) {
    throw new Error("title, dueDate and topic are required");
  }

  await prisma.task.create({
    data: {
      title,
      description,
      dueDate:   new Date(dueDate),
      topic,
      status,
      priority,
      effort,
      projectId,
      parentId,
      tags: tagIds.length
        ? { create: tagIds.map((tagId) => ({ tagId })) }
        : undefined,
    },
  });

  revalidatePath("/");
  revalidatePath("/today");
  revalidatePath("/kanban");
  if (projectId) revalidatePath(`/projects/${projectId}`);
}

// ─── Update ───────────────────────────────────────────────────────────────────

export async function updateTask(formData: FormData) {
  const id          = String(formData.get("id") ?? "");
  const title       = String(formData.get("title")       ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  const dueDate     = String(formData.get("dueDate")     ?? "");
  const topic       = String(formData.get("topic")       ?? "").trim();
  const status      = (formData.get("status")   as Status)   || "TODO";
  const priority    = (formData.get("priority") as Priority) || "P2";
  const effortRaw   = formData.get("effort");
  const effort      = effortRaw ? Number(effortRaw) : null;
  const projectId   = String(formData.get("projectId") ?? "").trim() || null;
  const parentId    = String(formData.get("parentId")  ?? "").trim() || null;
  const tagIds      = formData.getAll("tagIds").map(String).filter(Boolean);

  if (!id || !title || !dueDate || !topic) {
    throw new Error("id, title, dueDate and topic are required");
  }

  // Fetch current values so we can diff them into history
  const existing = await prisma.task.findUniqueOrThrow({ where: { id } });

  const updates: Record<string, unknown> = {
    title, description, topic, status, priority, effort, projectId, parentId,
    dueDate: new Date(dueDate),
  };

  await prisma.$transaction(async (tx) => {
    await tx.task.update({ where: { id }, data: updates });

    // Replace tag set
    await tx.taskTag.deleteMany({ where: { taskId: id } });
    if (tagIds.length) {
      await tx.taskTag.createMany({
        data: tagIds.map((tagId) => ({ taskId: id, tagId })),
      });
    }

    // Record history for every changed field
    const fields: Array<[string, unknown, unknown]> = [
      ["title",       existing.title,       title],
      ["description", existing.description, description],
      ["dueDate",     existing.dueDate.toISOString(), new Date(dueDate).toISOString()],
      ["topic",       existing.topic,       topic],
      ["status",      existing.status,      status],
      ["priority",    existing.priority,    priority],
      ["effort",      existing.effort,      effort],
      ["projectId",   existing.projectId,   projectId],
      ["parentId",    existing.parentId,    parentId],
    ];
    for (const [field, oldVal, newVal] of fields) {
      if (String(oldVal ?? "") !== String(newVal ?? "")) {
        await tx.taskHistory.create({
          data: {
            taskId:   id,
            field,
            oldValue: oldVal != null ? String(oldVal) : null,
            newValue: newVal != null ? String(newVal) : null,
          },
        });
      }
    }
  });

  revalidatePath("/");
  revalidatePath("/today");
  revalidatePath("/kanban");
  revalidatePath(`/tasks/${id}`);
  if (projectId)           revalidatePath(`/projects/${projectId}`);
  if (existing.projectId)  revalidatePath(`/projects/${existing.projectId}`);
}

// ─── Archive (never DELETE) ───────────────────────────────────────────────────

export async function archiveTask(id: string) {
  const existing = await prisma.task.findUniqueOrThrow({ where: { id } });

  await prisma.$transaction(async (tx) => {
    await tx.task.update({ where: { id }, data: { archived: true } });
    await tx.taskHistory.create({
      data: { taskId: id, field: "archived", oldValue: "false", newValue: "true" },
    });
  });

  revalidatePath("/");
  revalidatePath("/today");
  revalidatePath("/kanban");
  revalidatePath("/archive");
  if (existing.projectId) revalidatePath(`/projects/${existing.projectId}`);
}

// ─── Status change (e.g. Kanban column drop) ─────────────────────────────────

export async function updateTaskStatus(id: string, status: Status) {
  const existing = await prisma.task.findUniqueOrThrow({ where: { id } });
  if (existing.status === status) return;

  await prisma.$transaction(async (tx) => {
    await tx.task.update({ where: { id }, data: { status } });
    await tx.taskHistory.create({
      data: { taskId: id, field: "status", oldValue: existing.status, newValue: status },
    });
  });

  revalidatePath("/");
  revalidatePath("/today");
  revalidatePath("/kanban");
  if (existing.projectId) revalidatePath(`/projects/${existing.projectId}`);
}

// ─── Tags ─────────────────────────────────────────────────────────────────────

export async function createTag(name: string, color: string) {
  await prisma.tag.create({ data: { name: name.trim(), color } });
  revalidatePath("/");
}

export async function updateTag(id: string, name: string, color: string) {
  await prisma.tag.update({ where: { id }, data: { name: name.trim(), color } });
  revalidatePath("/");
}

export async function deleteTag(id: string) {
  // Cascades via TaskTag due to FK, but TaskTag has no cascade — delete manually
  await prisma.$transaction([
    prisma.taskTag.deleteMany({ where: { tagId: id } }),
    prisma.tag.delete({ where: { id } }),
  ]);
  revalidatePath("/");
}

// ─── Projects ─────────────────────────────────────────────────────────────────

export async function createProject(name: string, description?: string) {
  const project = await prisma.project.create({
    data: { name: name.trim(), description: description?.trim() || null },
  });
  revalidatePath("/projects");
  return project;
}

export async function updateProject(
  id: string, name: string, description?: string,
) {
  await prisma.project.update({
    where: { id },
    data: { name: name.trim(), description: description?.trim() || null },
  });
  revalidatePath("/projects");
  revalidatePath(`/projects/${id}`);
}
