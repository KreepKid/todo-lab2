import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { Status, Priority } from "@/lib/types";

const TASK_INCLUDE = {
  project:  true,
  tags:     { include: { tag: true } },
  children: { include: { tags: { include: { tag: true } }, children: true, project: true } },
} as const;

function taskToJson(t: Record<string, unknown>) {
  return {
    ...t,
    // overdue is derived — never stored
    overdue: t.status !== "COMPLETE"
      ? new Date(t.dueDate as string) < new Date(new Date().toDateString())
      : false,
  };
}

// ─── GET /api/tasks ───────────────────────────────────────────────────────────
export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const archived  = searchParams.get("archived") === "true";
  const projectId = searchParams.get("projectId") ?? undefined;
  const status    = searchParams.get("status") as Status | null;
  const priority  = searchParams.get("priority") as Priority | null;

  const tasks = await prisma.task.findMany({
    where: {
      archived,
      parentId: null,
      ...(projectId ? { projectId } : {}),
      ...(status   ? { status }   : {}),
      ...(priority ? { priority } : {}),
    },
    include: TASK_INCLUDE,
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(tasks.map(taskToJson));
}

// ─── POST /api/tasks ──────────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  const body = await req.json();
  const { title, description, dueDate, topic, status, priority, effort, projectId, parentId, tagIds } = body;

  if (!title || !dueDate || !topic) {
    return NextResponse.json(
      { error: "title, dueDate, and topic are required" },
      { status: 400 },
    );
  }

  const task = await prisma.task.create({
    data: {
      title,
      description: description ?? null,
      dueDate:     new Date(dueDate),
      topic,
      status:   status   ?? "TODO",
      priority: priority ?? "P2",
      effort:   effort   ?? null,
      projectId: projectId ?? null,
      parentId:  parentId  ?? null,
      tags: (tagIds?.length)
        ? { create: (tagIds as string[]).map((tagId) => ({ tagId })) }
        : undefined,
    },
    include: TASK_INCLUDE,
  });

  return NextResponse.json(taskToJson(task as unknown as Record<string, unknown>), { status: 201 });
}
