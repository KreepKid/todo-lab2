"use client";

import { useTransition } from "react";
import { Pencil, Archive, Clock, Tag as TagIcon, Layers } from "lucide-react";
import styles from "./TaskCard.module.css";
import { StatusBadge, PriorityBadge, TagBadge } from "./Badges";
import { archiveTask } from "@/app/actions/tasks";
import { isOverdue, formatDate, subtaskProgress } from "@/lib/types";
import type { TaskShape, Priority } from "@/lib/types";

const PRIORITY_COLORS: Record<Priority, string> = {
  P0: "var(--color-p0)",
  P1: "var(--color-p1)",
  P2: "var(--color-p2)",
  P3: "var(--color-p3)",
};

interface TaskCardProps {
  task:     TaskShape;
  onEdit:   (task: TaskShape) => void;
}

export function TaskCard({ task, onEdit }: TaskCardProps) {
  const [pending, startTransition] = useTransition();
  const overdue  = isOverdue(task);
  const progress = subtaskProgress(task.children);
  const hasSubs  = progress >= 0;
  const doneSubs = hasSubs
    ? task.children.filter((c) => c.status === "COMPLETE").length
    : 0;

  function handleArchive() {
    if (!confirm(`Archive "${task.title}"? It will no longer appear in the active list but is never deleted.`)) return;
    startTransition(() => archiveTask(task.id));
  }

  return (
    <article
      className={[
        styles.card,
        overdue           ? styles.overdue  : "",
        task.status === "COMPLETE" ? styles.complete : "",
      ].join(" ")}
      aria-label={`Task: ${task.title}`}
    >
      {/* Priority accent bar */}
      <span
        className={styles.priorityBar}
        style={{ backgroundColor: PRIORITY_COLORS[task.priority as Priority] }}
        aria-hidden="true"
      />

      {/* Header */}
      <header className={styles.header}>
        <div className={styles.titleArea}>
          <h3 className={`${styles.title} ${task.status === "COMPLETE" ? styles.struck : ""}`}>
            {task.title}
          </h3>
          {task.description && (
            <p className={styles.description}>{task.description}</p>
          )}
        </div>

        {/* Quick actions — visible on hover */}
        <div className={styles.actions} role="group" aria-label="Task actions">
          <button
            type="button"
            className={styles.actionBtn}
            onClick={() => onEdit(task)}
            aria-label={`Edit "${task.title}"`}
            disabled={pending}
          >
            <Pencil size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={`${styles.actionBtn} ${styles.danger}`}
            onClick={handleArchive}
            aria-label={`Archive "${task.title}"`}
            disabled={pending}
          >
            <Archive size={14} aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Meta row */}
      <footer className={styles.meta}>
        {/* Status */}
        <StatusBadge status={task.status as import("@/lib/types").Status} dueDate={task.dueDate} />

        {/* Priority */}
        <PriorityBadge priority={task.priority as Priority} />

        {/* Due date */}
        <span className={`${styles.metaItem} ${overdue ? styles.overdue : ""}`}>
          <Clock className={styles.metaIcon} aria-hidden="true" />
          <time dateTime={new Date(task.dueDate).toISOString()}>
            {formatDate(task.dueDate)}
          </time>
        </span>

        {/* Topic */}
        <span className={styles.metaItem}>
          <TagIcon className={styles.metaIcon} aria-hidden="true" />
          {task.topic}
        </span>

        {/* Effort */}
        {task.effort != null && (
          <span className={styles.metaItem}>
            {task.effort}h
          </span>
        )}

        {/* Project */}
        {task.project && (
          <span className={styles.metaItem}>
            <Layers className={styles.metaIcon} aria-hidden="true" />
            {task.project.name}
          </span>
        )}
      </footer>

      {/* Tags */}
      {task.tags.length > 0 && (
        <div className={styles.tags} role="list" aria-label="Tags">
          {task.tags.map(({ tag }) => (
            <span key={tag.id} role="listitem">
              <TagBadge name={tag.name} color={tag.color} />
            </span>
          ))}
        </div>
      )}

      {/* Subtask progress */}
      {hasSubs && (
        <div className={styles.subtaskRow}>
          <div
            className={styles.progressBar}
            role="progressbar"
            aria-valuenow={Math.round(progress * 100)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Subtask progress"
          >
            <div
              className={`${styles.progressFill} ${progress === 1 ? styles.done : ""}`}
              style={{ width: `${progress * 100}%` }}
            />
          </div>
          <span className={styles.subtaskLabel}>
            {doneSubs}/{task.children.length} subtasks
          </span>
        </div>
      )}
    </article>
  );
}
