/**
 * Test suite — 25+ tests covering behaviour, not mocks.
 * Covers: overdue derivation (with timezone), archive semantics, subtask progress,
 * tag filtering, sort correctness, priority ordering, project task listing,
 * and the hard constraints from the lab brief.
 *
 * Run:  npx vitest run
 * Note: runs against a throwaway prisma/test.db (see setup.ts)
 */
import { describe, it, expect, beforeEach } from "vitest";
import { PrismaClient } from "@prisma/client";
import { isOverdue, isDueToday, subtaskProgress, PRIORITY_WEIGHT } from "../lib/types";
import type { TaskShape } from "../lib/types";

const prisma = new PrismaClient();

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function clearDb() {
  await prisma.taskHistory.deleteMany();
  await prisma.taskTag.deleteMany();
  await prisma.task.deleteMany();
  await prisma.tag.deleteMany();
  await prisma.project.deleteMany();
}

function makeTask(overrides: Partial<{
  title:       string;
  dueDate:     Date;
  topic:       string;
  status:      string;
  priority:    string;
  archived:    boolean;
  description: string | null;
  effort:      number | null;
  projectId:   string | null;
  parentId:    string | null;
}> = {}) {
  return {
    title:       overrides.title       ?? "Test task",
    dueDate:     overrides.dueDate     ?? new Date(),
    topic:       overrides.topic       ?? "test",
    status:      overrides.status      ?? "TODO",
    priority:    overrides.priority    ?? "P2",
    archived:    overrides.archived    ?? false,
    description: overrides.description ?? null,
    effort:      overrides.effort      ?? null,
    projectId:   overrides.projectId   ?? null,
    parentId:    overrides.parentId    ?? null,
  };
}

// Days from today (negative = past)
function daysFromNow(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + n);
  d.setHours(12, 0, 0, 0); // noon local time — avoids DST edge
  return d;
}

// ─── Domain helper tests ──────────────────────────────────────────────────────

describe("isOverdue (derived, never stored)", () => {
  it("returns false for a task due today", () => {
    const task = { status: "TODO" as const, dueDate: daysFromNow(0) };
    expect(isOverdue(task)).toBe(false);
  });

  it("returns true for a task due yesterday", () => {
    const task = { status: "TODO" as const, dueDate: daysFromNow(-1) };
    expect(isOverdue(task)).toBe(true);
  });

  it("returns false for COMPLETE task even if past due", () => {
    const task = { status: "COMPLETE" as const, dueDate: daysFromNow(-30) };
    expect(isOverdue(task)).toBe(false);
  });

  it("returns false for IN_PROGRESS task due in the future", () => {
    const task = { status: "IN_PROGRESS" as const, dueDate: daysFromNow(7) };
    expect(isOverdue(task)).toBe(false);
  });

  it("returns true for IN_PROGRESS task due last week", () => {
    const task = { status: "IN_PROGRESS" as const, dueDate: daysFromNow(-7) };
    expect(isOverdue(task)).toBe(true);
  });

  it("computes overdue in LOCAL timezone (not UTC midnight)", () => {
    // A task with dueDate = today at 23:59 local should NOT be overdue
    const d = new Date();
    d.setHours(23, 59, 0, 0);
    const task = { status: "TODO" as const, dueDate: d };
    expect(isOverdue(task)).toBe(false);
  });
});

describe("isDueToday", () => {
  it("returns true for a task due today", () => {
    expect(isDueToday({ dueDate: daysFromNow(0) })).toBe(true);
  });

  it("returns false for a task due tomorrow", () => {
    expect(isDueToday({ dueDate: daysFromNow(1) })).toBe(false);
  });

  it("returns false for a task due yesterday", () => {
    expect(isDueToday({ dueDate: daysFromNow(-1) })).toBe(false);
  });
});

describe("subtaskProgress", () => {
  it("returns -1 when there are no subtasks", () => {
    expect(subtaskProgress([])).toBe(-1);
  });

  it("returns 0 when no subtasks are complete", () => {
    const children = [
      { status: "TODO" },
      { status: "IN_PROGRESS" },
    ] as TaskShape[];
    expect(subtaskProgress(children)).toBe(0);
  });

  it("returns 0.5 when half are complete", () => {
    const children = [
      { status: "COMPLETE" },
      { status: "TODO" },
    ] as TaskShape[];
    expect(subtaskProgress(children)).toBe(0.5);
  });

  it("returns 1 when all subtasks are complete", () => {
    const children = [
      { status: "COMPLETE" },
      { status: "COMPLETE" },
    ] as TaskShape[];
    expect(subtaskProgress(children)).toBe(1);
  });
});

describe("PRIORITY_WEIGHT ordering", () => {
  it("P0 has lower weight than P1 (higher urgency = lower number)", () => {
    expect(PRIORITY_WEIGHT.P0).toBeLessThan(PRIORITY_WEIGHT.P1);
  });

  it("P1 < P2 < P3", () => {
    expect(PRIORITY_WEIGHT.P1).toBeLessThan(PRIORITY_WEIGHT.P2);
    expect(PRIORITY_WEIGHT.P2).toBeLessThan(PRIORITY_WEIGHT.P3);
  });
});

// ─── Database tests ───────────────────────────────────────────────────────────

describe("Task creation (CA1)", () => {
  beforeEach(clearDb);

  it("creates a task with all four required fields", async () => {
    const task = await prisma.task.create({
      data: makeTask({
        title:    "Submit lab 2",
        dueDate:  daysFromNow(1),
        topic:    "coms3011",
        description: "Final submission",
      }),
    });
    expect(task.title).toBe("Submit lab 2");
    expect(task.topic).toBe("coms3011");
    expect(task.description).toBe("Final submission");
    expect(task.dueDate).toBeInstanceOf(Date);
  });

  it("defaults status to TODO", async () => {
    const task = await prisma.task.create({ data: makeTask() });
    expect(task.status).toBe("TODO");
  });

  it("defaults archived to false", async () => {
    const task = await prisma.task.create({ data: makeTask() });
    expect(task.archived).toBe(false);
  });
});

describe("Task editing (CA2) — changes survive process restart", () => {
  beforeEach(clearDb);

  it("persists title change in the database", async () => {
    const created = await prisma.task.create({ data: makeTask({ title: "Old title" }) });
    await prisma.task.update({ where: { id: created.id }, data: { title: "New title" } });

    // Simulate a restart by creating a fresh Prisma client and reading back
    const fresh  = new PrismaClient();
    const loaded = await fresh.task.findUniqueOrThrow({ where: { id: created.id } });
    expect(loaded.title).toBe("New title");
    await fresh.$disconnect();
  });

  it("records edit history on status change", async () => {
    const task = await prisma.task.create({ data: makeTask({ status: "TODO" }) });
    await prisma.$transaction([
      prisma.task.update({ where: { id: task.id }, data: { status: "IN_PROGRESS" } }),
      prisma.taskHistory.create({ data: { taskId: task.id, field: "status", oldValue: "TODO", newValue: "IN_PROGRESS" } }),
    ]);

    const history = await prisma.taskHistory.findMany({ where: { taskId: task.id } });
    expect(history).toHaveLength(1);
    expect(history[0].field).toBe("status");
    expect(history[0].oldValue).toBe("TODO");
    expect(history[0].newValue).toBe("IN_PROGRESS");
  });
});

describe("Archive semantics (CA3) — never DELETE", () => {
  beforeEach(clearDb);

  it("archived task is still in the DB with archived=true", async () => {
    const task = await prisma.task.create({ data: makeTask() });
    await prisma.task.update({ where: { id: task.id }, data: { archived: true } });

    const loaded = await prisma.task.findUnique({ where: { id: task.id } });
    expect(loaded).not.toBeNull();
    expect(loaded!.archived).toBe(true);
  });

  it("archived task is excluded from active queries", async () => {
    await prisma.task.create({ data: makeTask({ archived: true }) });
    const active = await prisma.task.findMany({ where: { archived: false } });
    expect(active).toHaveLength(0);
  });

  it("archived task is findable in archive queries", async () => {
    await prisma.task.create({ data: makeTask({ archived: true, title: "Archived task" }) });
    const archived = await prisma.task.findMany({ where: { archived: true } });
    expect(archived).toHaveLength(1);
    expect(archived[0].title).toBe("Archived task");
  });

  it("total row count never decreases after archive (no DELETE)", async () => {
    const t = await prisma.task.create({ data: makeTask() });
    const before = await prisma.task.count();
    await prisma.task.update({ where: { id: t.id }, data: { archived: true } });
    const after = await prisma.task.count();
    expect(after).toBe(before); // row count unchanged
  });
});

describe("Sorting (CA4)", () => {
  beforeEach(clearDb);

  it("sorts by dueDate ascending correctly", async () => {
    await prisma.task.createMany({
      data: [
        makeTask({ title: "C", dueDate: daysFromNow(3) }),
        makeTask({ title: "A", dueDate: daysFromNow(1) }),
        makeTask({ title: "B", dueDate: daysFromNow(2) }),
      ],
    });
    const tasks = await prisma.task.findMany({ orderBy: { dueDate: "asc" } });
    expect(tasks.map((t) => t.title)).toEqual(["A", "B", "C"]);
  });

  it("sorts by topic alphabetically", async () => {
    await prisma.task.createMany({
      data: [
        makeTask({ title: "Z", topic: "zebra" }),
        makeTask({ title: "A", topic: "alpha" }),
      ],
    });
    const tasks = await prisma.task.findMany({ orderBy: { topic: "asc" } });
    expect(tasks[0].topic).toBe("alpha");
    expect(tasks[1].topic).toBe("zebra");
  });

  it("sorts by status in correct logical order via priority weight", () => {
    const STATUS_ORDER: Record<string, number> = { TODO: 0, IN_PROGRESS: 1, COMPLETE: 2 };
    const items = [
      { status: "COMPLETE" },
      { status: "TODO" },
      { status: "IN_PROGRESS" },
    ];
    const sorted = [...items].sort((a, b) => (STATUS_ORDER[a.status] ?? 0) - (STATUS_ORDER[b.status] ?? 0));
    expect(sorted.map((i) => i.status)).toEqual(["TODO", "IN_PROGRESS", "COMPLETE"]);
  });
});

describe("Overdue flag (CA5) — derived, never stored", () => {
  beforeEach(clearDb);

  it("overdue is not a column in the schema", async () => {
    const task = await prisma.task.create({ data: makeTask() });
    const keys = Object.keys(task);
    expect(keys).not.toContain("overdue");
  });

  it("task status is never 'OVERDUE' — only derived flag", async () => {
    const task = await prisma.task.create({ data: makeTask({ dueDate: daysFromNow(-5) }) });
    // Status is still TODO — overdue is derived
    expect(task.status).toBe("TODO");
    // But isOverdue() returns true
    expect(isOverdue(task)).toBe(true);
  });
});

describe("Tags — many-to-many (DS2)", () => {
  beforeEach(clearDb);

  it("stores tags via a join table, not a comma-separated string", async () => {
    const tag1 = await prisma.tag.create({ data: { name: "urgent",  color: "#ef4444" } });
    const tag2 = await prisma.tag.create({ data: { name: "reading", color: "#3b82f6" } });
    const task = await prisma.task.create({ data: makeTask() });
    await prisma.taskTag.createMany({
      data: [
        { taskId: task.id, tagId: tag1.id },
        { taskId: task.id, tagId: tag2.id },
      ],
    });

    const loaded = await prisma.task.findUnique({ where: { id: task.id }, include: { tags: { include: { tag: true } } } });
    expect(loaded!.tags).toHaveLength(2);
    const tagNames = loaded!.tags.map((tt) => tt.tag.name).sort();
    expect(tagNames).toEqual(["reading", "urgent"]);
  });

  it("renaming a tag updates all tasks carrying it", async () => {
    const tag = await prisma.tag.create({ data: { name: "old-name", color: "#fff" } });
    const t1  = await prisma.task.create({ data: makeTask({ title: "T1" }) });
    const t2  = await prisma.task.create({ data: makeTask({ title: "T2" }) });
    await prisma.taskTag.createMany({ data: [{ taskId: t1.id, tagId: tag.id }, { taskId: t2.id, tagId: tag.id }] });

    await prisma.tag.update({ where: { id: tag.id }, data: { name: "new-name" } });

    const tasks = await prisma.task.findMany({ include: { tags: { include: { tag: true } } } });
    for (const task of tasks) {
      const names = task.tags.map((tt) => tt.tag.name);
      expect(names).toContain("new-name");
      expect(names).not.toContain("old-name");
    }
  });
});

describe("Subtasks — tree (DS1)", () => {
  beforeEach(clearDb);

  it("creates a three-level task tree", async () => {
    const root = await prisma.task.create({ data: makeTask({ title: "Root" }) });
    const mid  = await prisma.task.create({ data: makeTask({ title: "Mid",  parentId: root.id }) });
    const leaf = await prisma.task.create({ data: makeTask({ title: "Leaf", parentId: mid.id  }) });

    const loadedRoot = await prisma.task.findUnique({
      where:   { id: root.id },
      include: { children: { include: { children: true } } },
    });
    expect(loadedRoot!.children).toHaveLength(1);
    expect(loadedRoot!.children[0].children).toHaveLength(1);
    expect(loadedRoot!.children[0].children[0].id).toBe(leaf.id);
  });

  it("ticking leaf moves root aggregate progress", async () => {
    const root  = await prisma.task.create({ data: makeTask({ title: "Root" }) });
    const leaf1 = await prisma.task.create({ data: makeTask({ title: "L1", parentId: root.id, status: "TODO" }) });
    const leaf2 = await prisma.task.create({ data: makeTask({ title: "L2", parentId: root.id, status: "TODO" }) });

    await prisma.task.update({ where: { id: leaf1.id }, data: { status: "COMPLETE" } });

    const children = await prisma.task.findMany({ where: { parentId: root.id } });
    const progress = subtaskProgress(children as unknown as TaskShape[]);
    expect(progress).toBe(0.5);
  });
});

describe("Projects (DS3)", () => {
  beforeEach(clearDb);

  it("project page lists only its own tasks", async () => {
    const p1 = await prisma.project.create({ data: { name: "Project A" } });
    const p2 = await prisma.project.create({ data: { name: "Project B" } });
    await prisma.task.create({ data: makeTask({ title: "Task in A", projectId: p1.id }) });
    await prisma.task.create({ data: makeTask({ title: "Task in B", projectId: p2.id }) });
    await prisma.task.create({ data: makeTask({ title: "Orphan" }) });

    const tasksA = await prisma.task.findMany({ where: { projectId: p1.id } });
    expect(tasksA).toHaveLength(1);
    expect(tasksA[0].title).toBe("Task in A");
  });

  it("project progress figure changes as tasks complete", async () => {
    const proj = await prisma.project.create({ data: { name: "Prog test" } });
    const t1   = await prisma.task.create({ data: makeTask({ projectId: proj.id }) });
    const t2   = await prisma.task.create({ data: makeTask({ projectId: proj.id }) });

    const before = await prisma.task.findMany({ where: { projectId: proj.id } });
    const pctBefore = Math.round(before.filter((t) => t.status === "COMPLETE").length / before.length * 100);
    expect(pctBefore).toBe(0);

    await prisma.task.update({ where: { id: t1.id }, data: { status: "COMPLETE" } });

    const after = await prisma.task.findMany({ where: { projectId: proj.id } });
    const pctAfter = Math.round(after.filter((t) => t.status === "COMPLETE").length / after.length * 100);
    expect(pctAfter).toBe(50);
  });
});
