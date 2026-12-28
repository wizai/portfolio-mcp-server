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

  return server;
}
