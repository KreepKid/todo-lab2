import { NextResponse } from "next/server";

const spec = {
  openapi: "3.0.3",
  info: {
    title: "TaskFlow API",
    version: "1.0.0",
    description:
      "REST API for TaskFlow — a local-first task management application. " +
      "Tasks are never deleted, only archived. " +
      "Three fixed statuses: TODO, IN_PROGRESS, COMPLETE. " +
      "Overdue is derived from dueDate, never stored.",
  },
  servers: [{ url: "http://localhost:3000", description: "Local dev" }],
  tags: [
    { name: "Tasks",    description: "Task CRUD operations" },
    { name: "Projects", description: "Project management" },
    { name: "Tags",     description: "Tag management" },
  ],
  paths: {
    "/api/tasks": {
      get: {
        tags: ["Tasks"],
        summary: "List tasks",
        parameters: [
          { name: "archived",  in: "query", schema: { type: "boolean" }, description: "Include archived tasks (default: false)" },
          { name: "projectId", in: "query", schema: { type: "string" } },
          { name: "status",    in: "query", schema: { type: "string", enum: ["TODO", "IN_PROGRESS", "COMPLETE"] } },
          { name: "priority",  in: "query", schema: { type: "string", enum: ["P0", "P1", "P2", "P3"] } },
        ],
        responses: {
          "200": { description: "Array of tasks", content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/Task" } } } } },
        },
      },
      post: {
        tags: ["Tasks"],
        summary: "Create a task",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/TaskInput" },
              example: {
                title: "Submit report",
                dueDate: "2026-08-20",
                topic: "coms3011",
                status: "TODO",
                priority: "P1",
                description: "Final submission",
                effort: 4,
              },
            },
          },
        },
        responses: {
          "201": { description: "Created task", content: { "application/json": { schema: { $ref: "#/components/schemas/Task" } } } },
          "400": { description: "Validation error" },
        },
      },
    },
    "/api/tasks/{id}": {
      get: {
        tags: ["Tasks"],
        summary: "Get a task by ID",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": { description: "Task with history", content: { "application/json": { schema: { $ref: "#/components/schemas/Task" } } } },
          "404": { description: "Not found" },
        },
      },
      patch: {
        tags: ["Tasks"],
        summary: "Update a task (partial). To archive, send { archived: true }",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          content: { "application/json": { schema: { $ref: "#/components/schemas/TaskPatch" } } },
        },
        responses: {
          "200": { description: "Updated task" },
          "404": { description: "Not found" },
        },
      },
      delete: {
        tags: ["Tasks"],
        summary: "NOT ALLOWED — tasks cannot be deleted, only archived",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "405": { description: "Method not allowed. Use PATCH { archived: true } instead." },
        },
      },
    },
    "/api/projects": {
      get:  { tags: ["Projects"], summary: "List projects", responses: { "200": { description: "Array of projects" } } },
      post: {
        tags: ["Projects"],
        summary: "Create a project",
        requestBody: { required: true, content: { "application/json": { schema: { type: "object", properties: { name: { type: "string" }, description: { type: "string" } }, required: ["name"] } } } },
        responses: { "201": { description: "Created project" }, "400": { description: "Validation error" } },
      },
    },
    "/api/tags": {
      get:    { tags: ["Tags"], summary: "List all tags", responses: { "200": { description: "Array of tags" } } },
      post:   { tags: ["Tags"], summary: "Create a tag",  requestBody: { required: true, content: { "application/json": { schema: { type: "object", properties: { name: { type: "string" }, color: { type: "string" } }, required: ["name"] } } } }, responses: { "201": { description: "Created tag" } } },
      patch:  { tags: ["Tags"], summary: "Rename or recolour a tag — updates all tasks carrying it", requestBody: { required: true, content: { "application/json": { schema: { type: "object", properties: { id: { type: "string" }, name: { type: "string" }, color: { type: "string" } }, required: ["id"] } } } }, responses: { "200": { description: "Updated tag" } } },
      delete: { tags: ["Tags"], summary: "Delete a tag (removes from all tasks)", requestBody: { required: true, content: { "application/json": { schema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] } } } }, responses: { "200": { description: "Deleted" } } },
    },
  },
  components: {
    schemas: {
      Task: {
        type: "object",
        properties: {
          id:          { type: "string" },
          title:       { type: "string" },
          description: { type: "string", nullable: true },
          dueDate:     { type: "string", format: "date-time" },
          topic:       { type: "string" },
          status:      { type: "string", enum: ["TODO", "IN_PROGRESS", "COMPLETE"] },
          archived:    { type: "boolean", description: "Tasks are never deleted — only archived" },
          priority:    { type: "string", enum: ["P0", "P1", "P2", "P3"] },
          effort:      { type: "integer", nullable: true, description: "Estimated hours" },
          overdue:     { type: "boolean", description: "Derived from dueDate — never stored" },
          projectId:   { type: "string", nullable: true },
          parentId:    { type: "string", nullable: true, description: "Set to make this a subtask" },
          createdAt:   { type: "string", format: "date-time" },
          updatedAt:   { type: "string", format: "date-time" },
          tags:        { type: "array", items: { type: "object", properties: { tag: { type: "object", properties: { id: { type: "string" }, name: { type: "string" }, color: { type: "string" } } } } } },
          children:    { type: "array", items: { $ref: "#/components/schemas/Task" }, description: "Subtasks" },
          history:     { type: "array", items: { $ref: "#/components/schemas/HistoryEntry" } },
        },
      },
      TaskInput: {
        type: "object",
        required: ["title", "dueDate", "topic"],
        properties: {
          title:       { type: "string" },
          description: { type: "string" },
          dueDate:     { type: "string", format: "date" },
          topic:       { type: "string" },
          status:      { type: "string", enum: ["TODO", "IN_PROGRESS", "COMPLETE"], default: "TODO" },
          priority:    { type: "string", enum: ["P0", "P1", "P2", "P3"], default: "P2" },
          effort:      { type: "integer" },
          projectId:   { type: "string" },
          parentId:    { type: "string" },
          tagIds:      { type: "array", items: { type: "string" } },
        },
      },
      TaskPatch: {
        type: "object",
        properties: {
          title:       { type: "string" },
          description: { type: "string" },
          dueDate:     { type: "string", format: "date" },
          topic:       { type: "string" },
          status:      { type: "string", enum: ["TODO", "IN_PROGRESS", "COMPLETE"] },
          archived:    { type: "boolean", description: "Set true to archive — tasks cannot be deleted" },
          priority:    { type: "string", enum: ["P0", "P1", "P2", "P3"] },
          effort:      { type: "integer" },
          projectId:   { type: "string" },
          parentId:    { type: "string" },
          tagIds:      { type: "array", items: { type: "string" } },
        },
      },
      HistoryEntry: {
        type: "object",
        properties: {
          id:        { type: "string" },
          field:     { type: "string" },
          oldValue:  { type: "string", nullable: true },
          newValue:  { type: "string", nullable: true },
          changedAt: { type: "string", format: "date-time" },
        },
      },
    },
  },
};

export function GET() {
  return NextResponse.json(spec);
}
