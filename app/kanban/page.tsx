import { getTasks, getAllTags, getAllProjects } from "@/app/actions/tasks";
import { KanbanBoard } from "@/app/components/KanbanBoard";

export const metadata = { title: "Kanban — TaskFlow" };

export default async function KanbanPage() {
  const [tasks, tags, projectsRaw] = await Promise.all([
    getTasks({ archived: false }),
    getAllTags(),
    getAllProjects(),
  ]);

  const projects = projectsRaw.map((p) => ({
    id: p.id, name: p.name, description: p.description,
  }));

  return <KanbanBoard tasks={tasks} tags={tags} projects={projects} />;
}
