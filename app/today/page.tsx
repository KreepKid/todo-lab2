import { getTasks, getAllTags, getAllProjects } from "@/app/actions/tasks";
import { TodayView } from "@/app/components/TodayView";

export const metadata = { title: "Today — TaskFlow" };

export default async function TodayPage() {
  const [tasks, tags, projectsRaw] = await Promise.all([
    getTasks({ archived: false }),
    getAllTags(),
    getAllProjects(),
  ]);

  const projects = projectsRaw.map((p) => ({
    id: p.id, name: p.name, description: p.description,
  }));

  return <TodayView tasks={tasks} tags={tags} projects={projects} />;
}
