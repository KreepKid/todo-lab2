import Link from "next/link";
import { getAllProjects } from "@/app/actions/tasks";
import styles from "./projects.module.css";
import { FolderOpen } from "lucide-react";

export const metadata = { title: "Projects — TaskFlow" };

export default async function ProjectsPage() {
  const projects = await getAllProjects();

  return (
    <div>
      <header className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>
          <FolderOpen size={22} className={styles.titleIcon} aria-hidden="true" />
          Projects
        </h1>
      </header>

      <main className={styles.content}>
        {projects.length === 0 ? (
          <section className={styles.empty} aria-label="No projects">
            <p className={styles.emptyTitle}>No projects yet</p>
            <p className={styles.emptyText}>
              Create a project to group your tasks. You can assign a project when creating or editing a task.
            </p>
          </section>
        ) : (
          <ul className={styles.projectList}>
            {projects.map((project) => {
              const total    = project.tasks.length;
              const complete = project.tasks.filter((t) => t.status === "COMPLETE").length;
              const pct      = total > 0 ? Math.round((complete / total) * 100) : 0;

              return (
                <li key={project.id}>
                  <Link href={`/projects/${project.id}`} className={styles.projectCard}>
                    <header className={styles.cardHeader}>
                      <h2 className={styles.cardTitle}>{project.name}</h2>
                      <span className={styles.pct}>{pct}%</span>
                    </header>

                    {project.description && (
                      <p className={styles.cardDesc}>{project.description}</p>
                    )}

                    <footer className={styles.cardFooter}>
                      <div
                        className={styles.progressBar}
                        role="progressbar"
                        aria-valuenow={pct}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`${pct}% complete`}
                      >
                        <div
                          className={`${styles.progressFill} ${pct === 100 ? styles.done : ""}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className={styles.taskCount}>
                        {complete}/{total} tasks
                      </span>
                    </footer>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </div>
  );
}
