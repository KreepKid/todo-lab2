"use client";

import { useState } from "react";
import { Plus, CheckSquare, ChevronUp, ChevronDown } from "lucide-react";
import styles from "./TaskList.module.css";
import { TaskCard } from "./TaskCard";
import { TaskForm } from "./TaskForm";
import { isOverdue, PRIORITY_WEIGHT } from "@/lib/types";
import type { TaskShape, TagShape, ProjectShape, SortField, SortDir } from "@/lib/types";

interface TaskListProps {
  tasks:    TaskShape[];
  tags:     TagShape[];
  projects: ProjectShape[];
}

const SORT_OPTIONS: { field: SortField; label: string }[] = [
  { field: "dueDate",   label: "Due Date" },
  { field: "topic",     label: "Topic" },
  { field: "status",    label: "Status" },
  { field: "priority",  label: "Priority" },
];

const STATUS_ORDER: Record<string, number> = {
  TODO: 0, IN_PROGRESS: 1, COMPLETE: 2,
};

export function TaskList({ tasks, tags, projects }: TaskListProps) {
  const [sortField, setSortField] = useState<SortField>("dueDate");
  const [sortDir,   setSortDir]   = useState<SortDir>("asc");
  const [editTask,  setEditTask]  = useState<TaskShape | null>(null);
  const [showForm,  setShowForm]  = useState(false);

  function toggleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("asc");
    }
  }

  const sorted = [...tasks].sort((a, b) => {
    let cmp = 0;
    switch (sortField) {
      case "dueDate":
        cmp = new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
        break;
      case "topic":
        cmp = a.topic.localeCompare(b.topic);
        break;
      case "status":
        cmp = (STATUS_ORDER[a.status] ?? 0) - (STATUS_ORDER[b.status] ?? 0);
        break;
      case "priority":
        cmp = PRIORITY_WEIGHT[a.priority as import("@/lib/types").Priority]
            - PRIORITY_WEIGHT[b.priority as import("@/lib/types").Priority];
        break;
    }
    return sortDir === "asc" ? cmp : -cmp;
  });

  const allTasksFlat = tasks.map((t) => ({ id: t.id, title: t.title }));

  function openCreate() {
    setEditTask(null);
    setShowForm(true);
  }

  function openEdit(task: TaskShape) {
    setEditTask(task);
    setShowForm(true);
  }

  return (
    <>
      {/* ── Page header ───────────────────────────────────── */}
      <header className={styles.pageHeader}>
        <div style={{ display: "flex", alignItems: "baseline", gap: "0" }}>
          <h1 className={styles.pageTitle}>All Tasks</h1>
          <span className={styles.pageCount}>
            {tasks.length} task{tasks.length !== 1 ? "s" : ""}
          </span>
        </div>
        <button type="button" className={styles.addBtn} onClick={openCreate}>
          <Plus size={16} aria-hidden="true" />
          New Task
        </button>
      </header>

      {/* ── Sort toolbar ──────────────────────────────────── */}
      <div role="toolbar" aria-label="Sort tasks" className={styles.toolbar}>
        <span className={styles.toolbarLabel}>Sort:</span>
        <div className={styles.sortGroup}>
          {SORT_OPTIONS.map(({ field, label }) => {
            const active = sortField === field;
            return (
              <button
                key={field}
                type="button"
                className={`${styles.sortBtn} ${active ? styles.active : ""}`}
                onClick={() => toggleSort(field)}
                aria-pressed={active}
                aria-label={`Sort by ${label} ${active ? (sortDir === "asc" ? "ascending" : "descending") : ""}`}
              >
                {label}
                {active && (sortDir === "asc"
                  ? <ChevronUp  size={12} aria-hidden="true" />
                  : <ChevronDown size={12} aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── List ──────────────────────────────────────────── */}
      <section className={styles.listArea} aria-label="Task list">
        {sorted.length === 0 ? (
          <div className={styles.empty} role="status">
            <CheckSquare className={styles.emptyIcon} aria-hidden="true" />
            <p className={styles.emptyTitle}>No tasks yet</p>
            <p className={styles.emptyText}>
              Click <strong>New Task</strong> to create your first one.
            </p>
          </div>
        ) : (
          <ul className={styles.list}>
            {sorted.map((task) => (
              <li key={task.id}>
                <TaskCard task={task} onEdit={openEdit} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ── Task form modal ───────────────────────────────── */}
      {showForm && (
        <TaskForm
          onClose={() => setShowForm(false)}
          editTask={editTask}
          tags={tags}
          projects={projects}
          allTasks={allTasksFlat}
        />
      )}
    </>
  );
}
