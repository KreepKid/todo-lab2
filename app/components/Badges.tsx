import styles from "./Badges.module.css";
import type { Status, Priority } from "@/lib/types";
import { isOverdue } from "@/lib/types";

// ─── StatusBadge ──────────────────────────────────────────────────────────────

const STATUS_MAP: Record<Status, { label: string; cls: string }> = {
  TODO:        { label: "Todo",        cls: styles.todo },
  IN_PROGRESS: { label: "In Progress", cls: styles.inProgress },
  COMPLETE:    { label: "Complete",    cls: styles.complete },
};

interface StatusBadgeProps {
  status:  Status;
  dueDate: Date | string;
}

export function StatusBadge({ status, dueDate }: StatusBadgeProps) {
  const overdue = isOverdue({ status, dueDate });

  if (overdue) {
    return (
      <span className={`${styles.badge} ${styles.overdue}`} aria-label="Overdue">
        Overdue
      </span>
    );
  }

  const { label, cls } = STATUS_MAP[status];
  return (
    <span className={`${styles.badge} ${cls}`}>
      {label}
    </span>
  );
}

// ─── PriorityBadge ────────────────────────────────────────────────────────────

const PRIORITY_MAP: Record<Priority, { label: string; cls: string }> = {
  P0: { label: "P0", cls: styles.p0 },
  P1: { label: "P1", cls: styles.p1 },
  P2: { label: "P2", cls: styles.p2 },
  P3: { label: "P3", cls: styles.p3 },
};

export function PriorityBadge({ priority }: { priority: Priority }) {
  const { label, cls } = PRIORITY_MAP[priority];
  return (
    <span className={`${styles.priorityBadge} ${cls}`} aria-label={`Priority ${priority}`}>
      {label}
    </span>
  );
}

// ─── TagBadge ─────────────────────────────────────────────────────────────────

interface TagBadgeProps {
  name:  string;
  color: string;
}

export function TagBadge({ name, color }: TagBadgeProps) {
  return (
    <span
      className={styles.tagBadge}
      style={{ backgroundColor: `${color}22`, borderColor: `${color}44` }}
    >
      <span className={styles.tagDot} style={{ backgroundColor: color }} aria-hidden="true" />
      {name}
    </span>
  );
}
