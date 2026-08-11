"use client";

import { useTransition, useRef } from "react";
import { X } from "lucide-react";
import styles from "./TaskForm.module.css";
import { createTask, updateTask } from "@/app/actions/tasks";
import { STATUSES, PRIORITIES, STATUS_LABELS, PRIORITY_LABELS } from "@/lib/types";
import { TagBadge } from "./Badges";
import type { TaskShape, TagShape, ProjectShape } from "@/lib/types";

interface TaskFormProps {
  onClose:   () => void;
  editTask?: TaskShape | null;
  tags:      TagShape[];
  projects:  ProjectShape[];
  allTasks:  { id: string; title: string }[];
}

export function TaskForm({
  onClose,
  editTask,
  tags,
  projects,
  allTasks,
}: TaskFormProps) {
  const [pending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const isEditing = Boolean(editTask);

  const activeTaskIds = editTask
    ? editTask.tags.map((t) => t.tag.id)
    : [];

  // Format a Date for <input type="date"> (YYYY-MM-DD)
  function toDateInput(d: Date | string | null | undefined): string {
    if (!d) return "";
    const date = new Date(d);
    return date.toISOString().slice(0, 10);
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      if (isEditing) {
        await updateTask(fd);
      } else {
        await createTask(fd);
      }
      onClose();
    });
  }

  return (
    <div
      className={styles.backdrop}
      role="presentation"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <dialog
        open
        className={styles.dialog}
        aria-labelledby="task-form-title"
        aria-modal="true"
      >
        {/* Header */}
        <header className={styles.dialogHeader}>
          <h2 id="task-form-title" className={styles.dialogTitle}>
            {isEditing ? "Edit Task" : "New Task"}
          </h2>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Close"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        {/* Form */}
        <form ref={formRef} onSubmit={handleSubmit} className={styles.form} noValidate>
          {isEditing && (
            <input type="hidden" name="id" value={editTask!.id} />
          )}

          {/* Title */}
          <div className={styles.field}>
            <label htmlFor="task-title" className={styles.label}>
              Title<span className={styles.required} aria-hidden="true">*</span>
            </label>
            <input
              id="task-title"
              name="title"
              type="text"
              required
              defaultValue={editTask?.title ?? ""}
              placeholder="Task title"
              className={styles.input}
              autoFocus
            />
          </div>

          {/* Description */}
          <div className={styles.field}>
            <label htmlFor="task-desc" className={styles.label}>
              Description
            </label>
            <textarea
              id="task-desc"
              name="description"
              defaultValue={editTask?.description ?? ""}
              placeholder="Optional description"
              className={styles.textarea}
            />
          </div>

          {/* Due Date + Topic */}
          <div className={styles.row}>
            <div className={styles.field}>
              <label htmlFor="task-due" className={styles.label}>
                Due Date<span className={styles.required} aria-hidden="true">*</span>
              </label>
              <input
                id="task-due"
                name="dueDate"
                type="date"
                required
                defaultValue={toDateInput(editTask?.dueDate)}
                className={styles.input}
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="task-topic" className={styles.label}>
                Topic<span className={styles.required} aria-hidden="true">*</span>
              </label>
              <input
                id="task-topic"
                name="topic"
                type="text"
                required
                defaultValue={editTask?.topic ?? ""}
                placeholder="e.g. coms3011"
                className={styles.input}
              />
            </div>
          </div>

          {/* Status + Priority */}
          <div className={styles.row}>
            <div className={styles.field}>
              <label htmlFor="task-status" className={styles.label}>Status</label>
              <select
                id="task-status"
                name="status"
                defaultValue={editTask?.status ?? "TODO"}
                className={styles.select}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{STATUS_LABELS[s]}</option>
                ))}
              </select>
            </div>
            <div className={styles.field}>
              <label htmlFor="task-priority" className={styles.label}>Priority</label>
              <select
                id="task-priority"
                name="priority"
                defaultValue={editTask?.priority ?? "P2"}
                className={styles.select}
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Effort + Project */}
          <div className={styles.row}>
            <div className={styles.field}>
              <label htmlFor="task-effort" className={styles.label}>
                Effort (hours)
              </label>
              <input
                id="task-effort"
                name="effort"
                type="number"
                min="0"
                step="0.5"
                defaultValue={editTask?.effort ?? ""}
                placeholder="e.g. 4"
                className={styles.input}
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="task-project" className={styles.label}>Project</label>
              <select
                id="task-project"
                name="projectId"
                defaultValue={editTask?.projectId ?? ""}
                className={styles.select}
              >
                <option value="">— None —</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Parent task (subtasks) */}
          <div className={styles.field}>
            <label htmlFor="task-parent" className={styles.label}>
              Parent task <span style={{ fontWeight: 400, color: "var(--color-text-muted)" }}>(makes this a subtask)</span>
            </label>
            <select
              id="task-parent"
              name="parentId"
              defaultValue={editTask?.parentId ?? ""}
              className={styles.select}
            >
              <option value="">— None —</option>
              {allTasks
                .filter((t) => t.id !== editTask?.id)
                .map((t) => (
                  <option key={t.id} value={t.id}>{t.title}</option>
                ))}
            </select>
          </div>

          {/* Tags */}
          {tags.length > 0 && (
            <fieldset style={{ border: "none", padding: 0 }}>
              <legend className={styles.label}>Tags</legend>
              <div className={styles.tagGrid}>
                {tags.map((tag) => (
                  <label key={tag.id} className={styles.tagCheck}>
                    <input
                      type="checkbox"
                      name="tagIds"
                      value={tag.id}
                      defaultChecked={activeTaskIds.includes(tag.id)}
                    />
                    <TagBadge name={tag.name} color={tag.color} />
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          {/* Footer */}
          <footer className={styles.dialogFooter}>
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={onClose}
              disabled={pending}
            >
              Cancel
            </button>
            <button
              type="submit"
              className={styles.btnPrimary}
              disabled={pending}
            >
              {pending ? "Saving…" : isEditing ? "Save Changes" : "Create Task"}
            </button>
          </footer>
        </form>
      </dialog>
    </div>
  );
}
