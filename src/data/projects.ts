import { readFile } from "node:fs/promises";
import { z } from "zod/v4";

const ProjectSchema = z.object({
  slug: z.string().min(1),
  name: z.string().min(1),
  category: z.string().min(1),
  type: z.enum(["professional", "personal"]),
  period: z.string(),
  description: z.string(),
  technologies: z.array(z.string()),
  url: z.string().url(),
});

const ProjectsSchema = z.array(ProjectSchema);

export type Project = z.infer<typeof ProjectSchema>;

export async function getProjects(): Promise<Project[]> {
  const content = await readFile(
    new URL("../../src/data/projects.json", import.meta.url),
    "utf8",
  );

  const data: unknown = JSON.parse(content);

  return ProjectsSchema.parse(data);
}
