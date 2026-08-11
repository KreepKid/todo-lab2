import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import { getAllTags } from "@/app/actions/tasks";
import { TaskList } from "@/app/components/TaskList";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const project = await prisma.project.findUnique({ where: { id } });
  return { title: project ? `${project.name} — TaskFlow` : "Project — TaskFlow" };
}

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [project, tags] = await Promise.all([
    prisma.project.findUnique({
      where:   { id },
      include: {
        tasks: {
          where:   { archived: false, parentId: null },
          include: {
            project:  true,
            tags:     { include: { tag: true } },
            children: {
              include: {
                tags:     { include: { tag: true } },
                children: true,
                project:  true,
              },
            },
          },
          orderBy: { createdAt: "desc" },
        },
      },
    }),
    getAllTags(),
  ]);

  if (!project) notFound();

  const total    = project.tasks.length;
  const complete = project.tasks.filter((t) => t.status === "COMPLETE").length;
  const pct      = total > 0 ? Math.round((complete / total) * 100) : 0;

  return (
    <div>
      <header style={{
        padding: "1.5rem 2rem",
        borderBottom: "1px solid var(--color-border)",
        backgroundColor: "var(--color-bg-surface)",
        position: "sticky",
        top: 0,
        zIndex: 10,
      }}>
        <h1 style={{
          fontSize: "var(--text-2xl)",
          fontWeight: 700,
          letterSpacing: "-0.02em",
          color: "var(--color-text-primary)",
          marginBottom: "0.5rem",
        }}>
          {project.name}
        </h1>
        {project.description && (
          <p style={{ fontSize: "var(--text-sm)", color: "var(--color-text-secondary)" }}>
            {project.description}
          </p>
        )}
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginTop: "0.75rem" }}>
          <div style={{
            flex: 1,
            maxWidth: 240,
            height: 6,
            backgroundColor: "var(--color-bg-elevated)",
            borderRadius: "9999px",
            overflow: "hidden",
          }}
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${pct}% complete`}
          >
            <div style={{
              height: "100%",
              width: `${pct}%`,
              backgroundColor: pct === 100 ? "var(--color-success)" : "var(--color-blue)",
              borderRadius: "9999px",
              transition: "width 0.3s ease",
            }} />
          </div>
          <span style={{ fontSize: "var(--text-sm)", color: "var(--color-text-muted)", fontWeight: 600 }}>
            {pct}% · {complete}/{total} tasks
          </span>
        </div>
      </header>

      {/* Reuse TaskList for the project's tasks */}
      <TaskList
        tasks={project.tasks as unknown as import("@/lib/types").TaskShape[]}
        tags={tags}
        projects={[{ id: project.id, name: project.name, description: project.description }]}
      />
    </div>
  );
}
