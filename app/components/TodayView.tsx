"use client";

import { useState } from "react";
import { Plus, Sun } from "lucide-react";
import styles from "./TodayView.module.css";
import { TaskCard } from "./TaskCard";
import { TaskForm } from "./TaskForm";
import { isOverdue, isDueToday } from "@/lib/types";
import type { TaskShape, TagShape, ProjectShape } from "@/lib/types";

interface TodayViewProps {
  tasks:    TaskShape[];
  tags:     TagShape[];
  projects: ProjectShape[];
}

export function TodayView({ tasks, tags, projects }: TodayViewProps) {
  const [showForm, setShowForm] = useState(false);
  const [editTask, setEditTask] = useState<TaskShape | null>(null);

  // CA5: overdue is derived — only non-complete tasks that are past due
  const overdue    = tasks.filter((t) => isOverdue(t) && !t.archived);
  const dueToday   = tasks.filter((t) => isDueToday(t) && !isOverdue(t) && t.status !== "COMPLETE" && !t.archived);
  const inProgress = tasks.filter((t) => t.status === "IN_PROGRESS" && !isDueToday(t) && !isOverdue(t) && !t.archived);

  const total = overdue.length + dueToday.length + inProgress.length;
  const allTasksFlat = tasks.map((t) => ({ id: t.id, title: t.title }));

  function openEdit(task: TaskShape) {
    setEditTask(task);
    setShowForm(true);
  }

  return (
    <>
      <header className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>
            <Sun size={22} className={styles.titleIcon} aria-hidden="true" />
            Today
          </h1>
          <p className={styles.subtitle}>
            {total === 0
              ? "You're all caught up."
              : `${total} task${total !== 1 ? "s" : ""} need attention`}
          </p>
        </div>
        <button type="button" className={styles.addBtn} onClick={() => { setEditTask(null); setShowForm(true); }}>
          <Plus size={16} aria-hidden="true" />
          New Task
        </button>
      </header>

      <div className={styles.content}>
        {total === 0 ? (
          <section className={styles.empty} aria-label="Nothing to do today">
            <div className={styles.emptyIcon} aria-hidden="true">🎉</div>
            <p className={styles.emptyTitle}>All clear for today</p>
            <p className={styles.emptyText}>No overdue, due-today, or in-progress tasks.</p>
          </section>
        ) : (
          <>
            {/* 1. Overdue first — most urgent */}
            {overdue.length > 0 && (
              <section aria-labelledby="today-overdue">
                <h2 id="today-overdue" className={`${styles.sectionTitle} ${styles.danger}`}>
                  Overdue
                  <span className={styles.sectionCount}>{overdue.length}</span>
                </h2>
                <ul className={styles.list}>
                  {overdue.map((t) => (
                    <li key={t.id}><TaskCard task={t} onEdit={openEdit} /></li>
                  ))}
                </ul>
              </section>
            )}

            {/* 2. Due today */}
            {dueToday.length > 0 && (
              <section aria-labelledby="today-due">
                <h2 id="today-due" className={`${styles.sectionTitle} ${styles.amber}`}>
                  Due Today
                  <span className={styles.sectionCount}>{dueToday.length}</span>
                </h2>
                <ul className={styles.list}>
                  {dueToday.map((t) => (
                    <li key={t.id}><TaskCard task={t} onEdit={openEdit} /></li>
                  ))}
                </ul>
              </section>
            )}

            {/* 3. In progress — already started */}
            {inProgress.length > 0 && (
              <section aria-labelledby="today-progress">
                <h2 id="today-progress" className={styles.sectionTitle}>
                  In Progress
                  <span className={styles.sectionCount}>{inProgress.length}</span>
                </h2>
                <ul className={styles.list}>
                  {inProgress.map((t) => (
                    <li key={t.id}><TaskCard task={t} onEdit={openEdit} /></li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </div>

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
