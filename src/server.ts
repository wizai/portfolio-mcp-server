import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { getProjects } from "./data/projects.js";

export function createServer() {
  const server = new McpServer({
    name: "portfolio-mcp-server",
    version: "1.0.0",
  });

  server.registerTool(
    "list_projects",
    {
      description:
        "List all projects available in William Nisole's portfolio, including their names, categories, types, technologies and URLs.",
      inputSchema: z.object({}),
    },
    async () => {
      const projects = await getProjects();

      const content: Array<{ type: "text"; text: string }> = [
        {
          type: "text",
          text: JSON.stringify(projects, null, 2),
        },
      ];

      return { content };
    },
  );

  server.registerTool(
    "get_project_details",
    {
      description:
        "Get detailed information about a specific portfolio project using its slug.",
      inputSchema: z.object({
        slug: z.string().min(1).describe("The unique slug of the project"),
      }),
    },
    async ({ slug }) => {
      const projects = await getProjects();

      const project = projects.find((item) => item.slug === slug);

      if (!project) {
        return {
          content: [
            {
              type: "text",
              text: `No project found with slug "${slug}".`,
            },
          ],
          isError: true,
        };
      }

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(project, null, 2),
          },
        ],
      };
    },
  );

  server.registerTool(
    "search_projects",
    {
      description:
        "Search portfolio projects by technology, category or project type.",
      inputSchema: z.object({
        technology: z
          .string()
          .optional()
          .describe("Technology used by the project, for example React"),
        category: z
          .string()
          .optional()
          .describe("Project category, for example Weather Application"),
        type: z
          .enum(["professional", "personal"])
          .optional()
          .describe("Project type"),
      }),
    },
    async ({ technology, category, type }) => {
      const projects = await getProjects();

      const results = projects.filter((project) => {
        const matchesTechnology =
          !technology ||
          project.technologies.some((item) =>
            item.toLowerCase().includes(technology.toLowerCase()),
          );

        const matchesCategory =
          !category ||
          project.category.toLowerCase().includes(category.toLowerCase());

        const matchesType = !type || project.type === type;

        return matchesTechnology && matchesCategory && matchesType;
      });

      const content: Array<{ type: "text"; text: string }> = [
        {
          type: "text",
          text: JSON.stringify(results, null, 2),
        },
      ];

      return { content };
    },
  );

  return server;
}
