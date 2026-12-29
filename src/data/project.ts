import { z } from "zod/v4";

export const ProjectSchema = z.object({
  "@type": z.enum(["SoftwareApplication", "CreativeWork"]),
  name: z.string().min(1),
  description: z.string(),
  url: z.string().url(),
  image: z.string().url().optional(),
});

export const ProjectsSchema = z.array(ProjectSchema);

export const ProjectDetailSchema = ProjectSchema.extend({
  featureList: z.array(z.string()).optional(),
  technologies: z.array(z.string()),
  documentation: z.string().min(1),
});

export type Project = z.infer<typeof ProjectSchema>;

export type ProjectDetail = z.infer<typeof ProjectDetailSchema>;
