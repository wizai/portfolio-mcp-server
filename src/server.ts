import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";

import {
  getProfile,
  getProjects,
  getProject,
  getAllProjectDetails,
} from "./data/portfolio.js";

/**
 * Executes an MCP tool operation and standardizes its error response.
 *
 * @param operation - Asynchronous operation executed by the tool.
 * @returns The operation result or a standardized MCP error response.
 */
async function executeTool<T>(operation: () => Promise<T>): Promise<{
  content: [{ type: "text"; text: string }];
  isError?: boolean;
}> {
  try {
    const result = await operation();

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";

    console.error("MCP tool execution failed:", message);

    return {
      content: [
        {
          type: "text",
          text: `Failed to execute tool: ${message}`,
        },
      ],
      isError: true,
    };
  }
}

/**
 * Creates and configures the MCP server.
 *
 * Registers the tools that allow AI assistants to access
 * professional profile information and portfolio projects.
 *
 * @returns A configured MCP server instance.
 */
export function createServer(): McpServer {
  const server = new McpServer({
    name: "portfolio-mcp-server",
    version: "1.0.0",
  });

  /**
   * Returns the professional profile.
   *
   * Includes the job title, description, technologies,
   * work experience and education.
   */
  server.registerTool(
    "get_profile",
    {
      description:
        "Get the professional profile, including job title, description, technologies, work experience and education.",
      inputSchema: z.object({}),
    },
    async () => executeTool(() => getProfile()),
  );

  /**
   * Lists all portfolio projects.
   *
   * Returns the basic information available in the portfolio's
   * JSON-LD structured data.
   */
  server.registerTool(
    "list_projects",
    {
      description:
        "List all projects from William Nisole's portfolio, including their names, descriptions, types and URLs.",
      inputSchema: z.object({}),
    },
    async () => executeTool(() => getProjects()),
  );

  /**
   * Searches portfolio projects by technology or project name.
   *
   * Retrieves detailed project information before applying
   * the requested filters.
   */
  server.registerTool(
    "search_projects",
    {
      description: "Search portfolio projects by technology or project name.",
      inputSchema: z.object({
        technology: z
          .string()
          .optional()
          .describe("Technology used by the project, for example React"),
        name: z
          .string()
          .optional()
          .describe("Project name, for example Watchr"),
      }),
    },
    async ({ technology, name }) =>
      executeTool(async () => {
        const projects = await getAllProjectDetails();

        const results = projects.filter((project) => {
          const matchesTechnology =
            !technology ||
            project.technologies.some((item) =>
              item.toLowerCase().includes(technology.toLowerCase()),
            );

          const matchesName =
            !name || project.name.toLowerCase().includes(name.toLowerCase());

          return matchesTechnology && matchesName;
        });

        return {
          count: results.length,
          message:
            results.length === 0
              ? "No projects match the provided filters."
              : "Projects found successfully.",
          results,
        };
      }),
  );

  /**
   * Returns detailed information about a specific project.
   *
   * The project is identified by its unique URL slug.
   * Errors are returned as MCP tool errors when retrieval fails.
   */
  server.registerTool(
    "get_project_details",
    {
      description:
        "Get detailed information about a specific portfolio project using its slug.",
      inputSchema: z.object({
        slug: z
          .string()
          .regex(/^[a-z0-9-]+$/)
          .describe("The unique project slug, for example watchr"),
      }),
    },
    async ({ slug }) => executeTool(() => getProject(slug)),
  );

  return server;
}
