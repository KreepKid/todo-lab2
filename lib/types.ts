// ─── Core domain types ────────────────────────────────────────────────────────
// These mirror the Prisma schema. Status strings kept as literals so they're
// comparable at runtime without importing the Prisma enum.

export type Status   = "TODO" | "IN_PROGRESS" | "COMPLETE";
export type Priority = "P0"   | "P1"          | "P2" | "P3";

export const STATUS_LABELS: Record<Status, string> = {
  TODO:        "Todo",
  IN_PROGRESS: "In Progress",
  COMPLETE:    "Complete",
};

export const PRIORITY_LABELS: Record<Priority, string> = {
  P0: "P0 — Critical",
  P1: "P1 — High",
  P2: "P2 — Medium",
  P3: "P3 — Low",
};

export const STATUSES: Status[]     = ["TODO", "IN_PROGRESS", "COMPLETE"];
export const PRIORITIES: Priority[] = ["P0", "P1", "P2", "P3"];

// ─── Sort options (CA4) ───────────────────────────────────────────────────────
export type SortField = "dueDate" | "topic" | "status" | "priority" | "createdAt";
export type SortDir   = "asc" | "desc";

export interface SortConfig {
  field: SortField;
  dir:   SortDir;
}

// ─── Shaped types (what Prisma queries return with includes) ──────────────────
export interface TagShape {
  id:    string;
  name:  string;
  color: string;
}

export interface ProjectShape {
  id:          string;
  name:        string;
  description: string | null;
}

export interface TaskHistoryShape {
  id:        string;
  field:     string;
  oldValue:  string | null;
  newValue:  string | null;
  changedAt: Date | string;
}

export interface TaskShape {
  id:          string;
  title:       string;
  description: string | null;
  dueDate:     Date | string;
  topic:       string;
  status:      Status;
  archived:    boolean;
  priority:    Priority;
  effort:      number | null;
  projectId:   string | null;
  parentId:    string | null;
  createdAt:   Date | string;
  updatedAt:   Date | string;
  project:     ProjectShape | null;
  tags:        { tag: TagShape }[];
  children:    TaskShape[];
  history?:    TaskHistoryShape[];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Overdue is derived — never stored — and only applies to incomplete tasks */
export function isOverdue(task: Pick<TaskShape, "dueDate" | "status">): boolean {
  if (task.status === "COMPLETE") return false;
  const due = new Date(task.dueDate);
  const now = new Date();
  // Compare at day granularity using the local timezone
  return (
    due.getFullYear() < now.getFullYear() ||
    (due.getFullYear() === now.getFullYear() &&
      due.getMonth() < now.getMonth()) ||
    (due.getFullYear() === now.getFullYear() &&
      due.getMonth() === now.getMonth() &&
      due.getDate() < now.getDate())
  );
}

/** True if task is due today (local date) */
export function isDueToday(task: Pick<TaskShape, "dueDate">): boolean {
  const due = new Date(task.dueDate);
  const now = new Date();
  return (
    due.getFullYear() === now.getFullYear() &&
    due.getMonth()    === now.getMonth()    &&
    due.getDate()     === now.getDate()
  );
}

/** Compute subtask progress as a fraction [0, 1] */
export function subtaskProgress(children: TaskShape[]): number {
  if (children.length === 0) return -1; // no subtasks
  const done = children.filter((c) => c.status === "COMPLETE").length;
  return done / children.length;
}

/** Format a Date or ISO string as a short readable date */
export function formatDate(value: Date | string): string {
  const d = new Date(value);
  return d.toLocaleDateString(undefined, {
    year:  "numeric",
    month: "short",
    day:   "numeric",
  });
}

/** Priority sort weight: P0 = highest urgency = lowest number */
export const PRIORITY_WEIGHT: Record<Priority, number> = {
  P0: 0,
  P1: 1,
  P2: 2,
  P3: 3,
};
