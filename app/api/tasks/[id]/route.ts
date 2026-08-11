import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const TASK_INCLUDE = {
  project:  true,
  tags:     { include: { tag: true } },
  children: { include: { tags: { include: { tag: true } }, children: true, project: true } },
  history:  { orderBy: { changedAt: "desc" as const } },
} as const;

// ─── GET /api/tasks/[id] ──────────────────────────────────────────────────────
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const task = await prisma.task.findUnique({ where: { id }, include: TASK_INCLUDE });
  if (!task) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(task);
}

// ─── PATCH /api/tasks/[id] ────────────────────────────────────────────────────
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const body = await req.json();

  const existing = await prisma.task.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { title, description, dueDate, topic, status, priority, effort, projectId, parentId, tagIds } = body;

  await prisma.$transaction(async (tx) => {
    await tx.task.update({
      where: { id },
      data: {
        ...(title       !== undefined ? { title }                         : {}),
        ...(description !== undefined ? { description }                   : {}),
        ...(dueDate     !== undefined ? { dueDate: new Date(dueDate) }    : {}),
        ...(topic       !== undefined ? { topic }                         : {}),
        ...(status      !== undefined ? { status }                        : {}),
        ...(priority    !== undefined ? { priority }                      : {}),
        ...(effort      !== undefined ? { effort }                        : {}),
        ...(projectId   !== undefined ? { projectId }                     : {}),
        ...(parentId    !== undefined ? { parentId }                      : {}),
      },
    });

    // Replace tags if provided
    if (Array.isArray(tagIds)) {
      await tx.taskTag.deleteMany({ where: { taskId: id } });
      if (tagIds.length) {
        await tx.taskTag.createMany({ data: (tagIds as string[]).map((tagId) => ({ taskId: id, tagId })) });
      }
    }

    // Record history for changed fields
    const fields: Array<[string, unknown, unknown]> = [
      ["title",       existing.title,       title],
      ["description", existing.description, description],
      ["topic",       existing.topic,       topic],
      ["status",      existing.status,      status],
      ["priority",    existing.priority,    priority],
      ["effort",      existing.effort,      effort],
      ["archived",    existing.archived,    body.archived],
    ];
    for (const [field, oldVal, newVal] of fields) {
      if (newVal !== undefined && String(oldVal ?? "") !== String(newVal ?? "")) {
        await tx.taskHistory.create({
          data: { taskId: id, field, oldValue: oldVal != null ? String(oldVal) : null, newValue: String(newVal) },
        });
      }
    }
  });

  const updated = await prisma.task.findUnique({ where: { id }, include: TASK_INCLUDE });
  return NextResponse.json(updated);
}

// ─── DELETE /api/tasks/[id] — FORBIDDEN: tasks are only archived, never deleted
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return NextResponse.json(
    { error: "Tasks cannot be deleted. Use PATCH { archived: true } to archive instead.", taskId: id },
    { status: 405 },
  );
}
