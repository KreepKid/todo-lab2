import { getTasks, getAllTags, getAllProjects } from "@/app/actions/tasks";
import { TaskList } from "@/app/components/TaskList";

export default async function HomePage() {
  const [tasks, tags, projectsRaw] = await Promise.all([
    getTasks({ archived: false }),
    getAllTags(),
    getAllProjects(),
  ]);

  // Shape projects to ProjectShape (strip the tasks relation for the form)
  const projects = projectsRaw.map((p) => ({
    id:          p.id,
    name:        p.name,
    description: p.description,
  }));

  return (
    <TaskList
      tasks={tasks}
      tags={tags}
      projects={projects}
    />
  );
}
