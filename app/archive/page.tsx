import { getTasks, getAllTags, getAllProjects } from "@/app/actions/tasks";
import { TaskList } from "@/app/components/TaskList";
import { Archive } from "lucide-react";

export const metadata = { title: "Archive — TaskFlow" };

export default async function ArchivePage() {
  const [tasks, tags, projectsRaw] = await Promise.all([
    getTasks({ archived: true }),
    getAllTags(),
    getAllProjects(),
  ]);

  const projects = projectsRaw.map((p) => ({
    id: p.id, name: p.name, description: p.description,
  }));

  return (
    <div>
      <header style={{
        display: "flex",
        alignItems: "center",
        gap: "0.5rem",
        padding: "1.5rem 2rem",
        borderBottom: "1px solid var(--color-border)",
        backgroundColor: "var(--color-bg-surface)",
        position: "sticky",
        top: 0,
        zIndex: 10,
      }}>
        <Archive size={22} style={{ color: "var(--color-text-muted)" }} aria-hidden="true" />
        <h1 style={{
          fontSize: "var(--text-2xl)",
          fontWeight: 700,
          letterSpacing: "-0.02em",
          color: "var(--color-text-secondary)",
        }}>
          Archive
        </h1>
        <span style={{
          marginLeft: "0.75rem",
          fontSize: "var(--text-sm)",
          color: "var(--color-text-muted)",
        }}>
          {tasks.length} archived task{tasks.length !== 1 ? "s" : ""}
        </span>
      </header>
      <TaskList tasks={tasks} tags={tags} projects={projects} />
    </div>
  );
}
