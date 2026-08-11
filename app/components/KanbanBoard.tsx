"use client";

import { useState, useOptimistic, useTransition } from "react";
import { Plus, LayoutGrid } from "lucide-react";
import styles from "./KanbanBoard.module.css";
import { TaskForm } from "./TaskForm";
import { StatusBadge, PriorityBadge, TagBadge } from "./Badges";
import { updateTaskStatus, archiveTask } from "@/app/actions/tasks";
import { isOverdue, formatDate } from "@/lib/types";
import type { TaskShape, TagShape, ProjectShape, Status } from "@/lib/types";

interface KanbanBoardProps {
  tasks:    TaskShape[];
  tags:     TagShape[];
  projects: ProjectShape[];
}

const COLUMNS: { status: Status; label: string }[] = [
  { status: "TODO",        label: "Todo" },
  { status: "IN_PROGRESS", label: "In Progress" },
  { status: "COMPLETE",    label: "Complete" },
];

export function KanbanBoard({ tasks, tags, projects }: KanbanBoardProps) {
  const [showForm,  setShowForm]  = useState(false);
  const [editTask,  setEditTask]  = useState<TaskShape | null>(null);
  const [dragging,  setDragging]  = useState<string | null>(null);
  const [, startTransition] = useTransition();

  // Optimistic status map: taskId → Status
  const [optimisticStatuses, updateOptimistic] = useOptimistic(
    {} as Record<string, Status>,
  );

  function getStatus(task: TaskShape): Status {
    return (optimisticStatuses[task.id] as Status) ?? (task.status as Status);
  }

  function handleDragStart(e: React.DragEvent, taskId: string) {
    setDragging(taskId);
    e.dataTransfer.setData("taskId", taskId);
    e.dataTransfer.effectAllowed = "move";
  }

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  }

  function handleDrop(e: React.DragEvent, targetStatus: Status) {
    e.preventDefault();
    const taskId = e.dataTransfer.getData("taskId");
    if (!taskId) return;

    const task = tasks.find((t) => t.id === taskId);
    if (!task || getStatus(task) === targetStatus) return;

    startTransition(async () => {
      updateOptimistic((prev) => ({ ...prev, [taskId]: targetStatus }));
      await updateTaskStatus(taskId, targetStatus);
    });
    setDragging(null);
  }

  const allTasksFlat = tasks.map((t) => ({ id: t.id, title: t.title }));

  return (
    <>
      <header className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>
          <LayoutGrid size={22} className={styles.titleIcon} aria-hidden="true" />
          Kanban Board
        </h1>
        <button
          type="button"
          className={styles.addBtn}
          onClick={() => { setEditTask(null); setShowForm(true); }}
        >
          <Plus size={16} aria-hidden="true" />
          New Task
        </button>
      </header>

      {/* Board */}
      <div className={styles.board} role="region" aria-label="Kanban board">
        {COLUMNS.map(({ status, label }) => {
          const colTasks = tasks
            .filter((t) => getStatus(t) === status)
            .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());

          return (
            <section
              key={status}
              className={styles.column}
              aria-labelledby={`col-${status}`}
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, status)}
            >
              {/* Column header */}
              <header className={styles.columnHeader}>
                <h2 id={`col-${status}`} className={styles.columnTitle}>
                  {label}
                </h2>
                <span className={styles.columnCount} aria-label={`${colTasks.length} tasks`}>
                  {colTasks.length}
                </span>
              </header>

              {/* Cards */}
              <ul className={styles.cardList}>
                {colTasks.map((task) => {
                  const overdue = isOverdue(task);
                  return (
                    <li
                      key={task.id}
                      className={`${styles.kanbanCard} ${overdue ? styles.overdue : ""} ${dragging === task.id ? styles.dragging : ""}`}
                      draggable
                      onDragStart={(e) => handleDragStart(e, task.id)}
                      onDragEnd={() => setDragging(null)}
                      aria-label={`Task card: ${task.title}. Drag to move between columns.`}
                    >
                      {/* Title */}
                      <p className={styles.cardTitle}>{task.title}</p>

                      {/* Badges */}
                      <div className={styles.cardMeta}>
                        <StatusBadge status={getStatus(task)} dueDate={task.dueDate} />
                        <PriorityBadge priority={task.priority as import("@/lib/types").Priority} />
                      </div>

                      {/* Due date + topic */}
                      <div className={styles.cardFooter}>
                        <time
                          dateTime={new Date(task.dueDate).toISOString()}
                          className={`${styles.cardDate} ${overdue ? styles.overdueDate : ""}`}
                        >
                          {formatDate(task.dueDate)}
                        </time>
                        <span className={styles.cardTopic}>{task.topic}</span>
                      </div>

                      {/* Tags */}
                      {task.tags.length > 0 && (
                        <div className={styles.cardTags}>
                          {task.tags.slice(0, 3).map(({ tag }) => (
                            <TagBadge key={tag.id} name={tag.name} color={tag.color} />
                          ))}
                        </div>
                      )}

                      {/* Edit button */}
                      <button
                        type="button"
                        className={styles.cardEditBtn}
                        onClick={() => { setEditTask(task); setShowForm(true); }}
                        aria-label={`Edit "${task.title}"`}
                      >
                        Edit
                      </button>
                    </li>
                  );
                })}

                {colTasks.length === 0 && (
                  <li className={styles.emptyCol} aria-label="No tasks in this column">
                    Drop tasks here
                  </li>
                )}
              </ul>
            </section>
          );
        })}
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
