#!/usr/bin/env node
/**
 * TaskFlow MCP Server (IP6)
 *
 * Exposes your todo database as tools over the Model Context Protocol.
 * Tools: list_tasks, create_task, update_task_status, archive_task, list_projects, list_tags
 *
 * Transport: stdio (for Qoder local connection)
 *
 * Connection: add to your Qoder MCP config:
 *   {
 *     "name": "taskflow",
 *     "command": "node",
 *     "args": ["<absolute-path-to-project>/mcp-server.mjs"]
 *   }
 */

import { PrismaClient } from "@prisma/client";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const prisma = new PrismaClient();

const server = new McpServer({
  name:    "taskflow",
  version: "1.0.0",
});

// ─── Helpers ──────────────────────────────────────────────────────────────────

const TASK_INCLUDE = {
  project:  true,
  tags:     { include: { tag: true } },
  children: { include: { tags: { include: { tag: true } }, children: true, project: true } },
};

function deriveOverdue(task: { status: string; dueDate: Date | string }) {
  if (task.status === "COMPLETE") return false;
  const due = new Date(task.dueDate);
  const now = new Date();
  return due.getFullYear() < now.getFullYear()
    || (due.getFullYear() === now.getFullYear() && due.getMonth() < now.getMonth())
    || (due.getFullYear() === now.getFullYear() && due.getMonth() === now.getMonth() && due.getDate() < now.getDate());
}

function formatTask(t: Record<string, unknown>) {
  return {
    id:          t.id,
    title:       t.title,
    topic:       t.topic,
    status:      t.status,
    priority:    t.priority,
    dueDate:     t.dueDate,
    archived:    t.archived,
    overdue:     deriveOverdue(t as { status: string; dueDate: Date }),
    description: t.description,
    effort:      t.effort,
    project:     (t.project as { name: string } | null)?.name ?? null,
    tags:        (t.tags as Array<{ tag: { name: string } }>).map((x) => x.tag.name),
    subtasks:    (t.children as unknown[]).length,
  };
}

// ─── Tools ────────────────────────────────────────────────────────────────────

server.tool(
  "list_tasks",
  "List tasks from the TaskFlow database. By default returns active (non-archived) tasks.",
  {
    archived: z.boolean().optional().describe("Include archived tasks (default: false)"),
    status:   z.enum(["TODO", "IN_PROGRESS", "COMPLETE"]).optional(),
    topic:    z.string().optional().describe("Filter by topic"),
  },
  async ({ archived = false, status, topic }) => {
    const tasks = await prisma.task.findMany({
      where: {
        archived,
        parentId: null,
        ...(status ? { status }          : {}),
        ...(topic  ? { topic: { contains: topic } } : {}),
      },
      include: TASK_INCLUDE,
      orderBy: { dueDate: "asc" },
    });

    if (tasks.length === 0) {
      return { content: [{ type: "text", text: "No tasks found." }] };
    }

    const formatted = tasks.map(formatTask as (t: unknown) => Record<string, unknown>);
    return {
      content: [{
        type: "text",
        text: JSON.stringify(formatted, null, 2),
      }],
    };
  },
);

server.tool(
  "create_task",
  "Create a new task in TaskFlow.",
  {
    title:       z.string().describe("Task title (required)"),
    dueDate:     z.string().describe("Due date as YYYY-MM-DD (required)"),
    topic:       z.string().describe("Topic / subject area (required)"),
    description: z.string().optional(),
    status:      z.enum(["TODO", "IN_PROGRESS", "COMPLETE"]).optional().default("TODO"),
    priority:    z.enum(["P0", "P1", "P2", "P3"]).optional().default("P2"),
    effort:      z.number().optional().describe("Estimated hours"),
  },
  async ({ title, dueDate, topic, description, status, priority, effort }) => {
    const task = await prisma.task.create({
      data: {
        title,
        dueDate:     new Date(dueDate),
        topic,
        description: description ?? null,
        status:      status   ?? "TODO",
        priority:    priority ?? "P2",
        effort:      effort   ?? null,
      },
      include: TASK_INCLUDE,
    });
    return {
      content: [{
        type: "text",
        text: `Created task "${task.title}" (id: ${task.id})\n${JSON.stringify(formatTask(task as unknown as Record<string, unknown>), null, 2)}`,
      }],
    };
  },
);

server.tool(
  "update_task_status",
  "Change the status of a task. Valid statuses: TODO, IN_PROGRESS, COMPLETE.",
  {
    id:     z.string().describe("Task ID"),
    status: z.enum(["TODO", "IN_PROGRESS", "COMPLETE"]),
  },
  async ({ id, status }) => {
    const existing = await prisma.task.findUnique({ where: { id } });
    if (!existing) {
      return { content: [{ type: "text", text: `Task with id "${id}" not found.` }], isError: true };
    }

    await prisma.$transaction(async (tx) => {
      await tx.task.update({ where: { id }, data: { status } });
      await tx.taskHistory.create({
        data: { taskId: id, field: "status", oldValue: existing.status, newValue: status },
      });
    });

    return {
      content: [{
        type: "text",
        text: `Updated task "${existing.title}" status: ${existing.status} → ${status}`,
      }],
    };
  },
);

server.tool(
  "archive_task",
  "Archive a task. Tasks in TaskFlow are NEVER deleted — only archived. The task remains in the database with archived=true.",
  {
    id: z.string().describe("Task ID to archive"),
  },
  async ({ id }) => {
    const existing = await prisma.task.findUnique({ where: { id } });
    if (!existing) {
      return { content: [{ type: "text", text: `Task with id "${id}" not found.` }], isError: true };
    }
    if (existing.archived) {
      return { content: [{ type: "text", text: `Task "${existing.title}" is already archived.` }] };
    }

    await prisma.$transaction(async (tx) => {
      await tx.task.update({ where: { id }, data: { archived: true } });
      await tx.taskHistory.create({
        data: { taskId: id, field: "archived", oldValue: "false", newValue: "true" },
      });
    });

    return {
      content: [{
        type: "text",
        text: `Archived task "${existing.title}" (id: ${id}). It is still in the database with archived=true.`,
      }],
    };
  },
);

server.tool(
  "list_projects",
  "List all projects with their task counts and completion percentages.",
  {},
  async () => {
    const projects = await prisma.project.findMany({
      include: { tasks: { where: { archived: false } } },
      orderBy: { name: "asc" },
    });
    if (projects.length === 0) {
      return { content: [{ type: "text", text: "No projects found." }] };
    }
    const formatted = projects.map((p) => {
      const total    = p.tasks.length;
      const complete = p.tasks.filter((t) => t.status === "COMPLETE").length;
      return { id: p.id, name: p.name, description: p.description, total, complete, pct: total > 0 ? Math.round((complete / total) * 100) : 0 };
    });
    return { content: [{ type: "text", text: JSON.stringify(formatted, null, 2) }] };
  },
);

server.tool(
  "list_tags",
  "List all tags.",
  {},
  async () => {
    const tags = await prisma.tag.findMany({ orderBy: { name: "asc" } });
    return { content: [{ type: "text", text: JSON.stringify(tags, null, 2) }] };
  },
);

// ─── Start ────────────────────────────────────────────────────────────────────
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  process.stderr.write("TaskFlow MCP server running on stdio\n");
}

main().catch((err) => {
  process.stderr.write(`MCP server error: ${err}\n`);
  process.exit(1);
});
