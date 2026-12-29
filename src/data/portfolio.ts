import {
  ProjectsSchema,
  ProjectSchema,
  ProjectDetailSchema,
  type Project,
  type ProjectDetail,
} from "./project.js";

import {
  ProfileSchema,
  ProfileDetailSchema,
  type ProfileDetail,
} from "./profile.js";

const PORTFOLIO_BASE_URL = "https://wizai.fr";

const REQUEST_TIMEOUT = 10_000;

// -----------------------------------------------------------------------------
// Data fetching
// -----------------------------------------------------------------------------

/**
 * Fetches a page from the portfolio.
 *
 * @param url - Absolute URL of the page to retrieve.
 * @returns The raw HTML content.
 * @throws If the request fails or returns a non-success status.
 */
async function fetchPage(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: {
      Accept: "text/html",
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT),
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch ${url}: HTTP ${response.status}`);
  }

  return response.text();
}

async function fetchAboutPage(): Promise<string> {
  return fetchPage(`${PORTFOLIO_BASE_URL}/about`);
}

async function fetchProjectsPage(): Promise<string> {
  return fetchPage(`${PORTFOLIO_BASE_URL}/projects`);
}

async function fetchProjectPage(slug: string): Promise<string> {
  return fetchPage(`${PORTFOLIO_BASE_URL}/projects/${slug}`);
}

/**
 * Retrieves the detailed portfolio documentation.
 *
 * The llms-full.txt file provides contextual information
 * that complements the structured JSON-LD data.
 */
async function fetchLlmsFull(): Promise<string> {
  const url = `${PORTFOLIO_BASE_URL}/llms-full.txt`;

  const response = await fetch(url, {
    headers: {
      Accept: "text/plain",
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT),
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch llms-full.txt: HTTP ${response.status}`);
  }

  return response.text();
}

// -----------------------------------------------------------------------------
// JSON-LD extraction
// -----------------------------------------------------------------------------

/**
 * Extracts JSON-LD scripts from an HTML document.
 *
 * Throws an explicit error if a JSON-LD block cannot be parsed.
 *
 * @param html - Raw HTML document.
 * @returns An array containing the parsed JSON-LD objects.
 * @throws If a JSON-LD block contains invalid JSON.
 */
function extractJsonLd(html: string): unknown[] {
  const scriptRegex =
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;

  const results: unknown[] = [];
  let match: RegExpExecArray | null;

  while ((match = scriptRegex.exec(html)) !== null) {
    try {
      const data: unknown = JSON.parse(match[1]);
      results.push(data);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unknown parsing error";

      throw new Error(`Invalid JSON-LD detected: ${message}`);
    }
  }

  return results;
}

/**
 * Retrieves the profile entity from the About page JSON-LD.
 */
async function getPortfolioProfile(): Promise<unknown> {
  const html = await fetchAboutPage();
  const jsonLd = extractJsonLd(html);

  const profilePage = jsonLd.find(
    (item) =>
      typeof item === "object" &&
      item !== null &&
      "@type" in item &&
      item["@type"] === "ProfilePage",
  );

  if (
    typeof profilePage !== "object" ||
    profilePage === null ||
    !("mainEntity" in profilePage)
  ) {
    throw new Error("Portfolio profile not found");
  }

  return profilePage.mainEntity;
}

/**
 * Retrieves the project collection from the Projects page JSON-LD.
 */
async function getPortfolioProjects(): Promise<unknown> {
  const html = await fetchProjectsPage();
  const jsonLd = extractJsonLd(html);

  const collection = jsonLd.find(
    (item) =>
      typeof item === "object" &&
      item !== null &&
      "@type" in item &&
      item["@type"] === "CollectionPage",
  );

  if (
    typeof collection !== "object" ||
    collection === null ||
    !("hasPart" in collection)
  ) {
    throw new Error("Portfolio projects collection not found");
  }

  return collection.hasPart;
}

/**
 * Retrieves an individual project entity from its page JSON-LD.
 *
 * @param slug - Unique project URL slug.
 */
async function getPortfolioProject(slug: string): Promise<unknown> {
  const html = await fetchProjectPage(slug);
  const jsonLd = extractJsonLd(html);

  const projectPage = jsonLd.find(
    (item) =>
      typeof item === "object" &&
      item !== null &&
      "@type" in item &&
      item["@type"] === "WebPage",
  );

  if (
    typeof projectPage !== "object" ||
    projectPage === null ||
    !("mainEntity" in projectPage)
  ) {
    throw new Error(`Portfolio project not found: ${slug}`);
  }

  return projectPage.mainEntity;
}

// -----------------------------------------------------------------------------
// Project documentation extraction
// -----------------------------------------------------------------------------

/**
 * Extracts a project's documentation from llms-full.txt.
 *
 * The extraction starts at the matching project heading and stops
 * at the next project or top-level section.
 *
 * @param content - Full llms-full.txt content.
 * @param projectName - Project name used to locate its section.
 * @returns The Markdown documentation for the requested project.
 * @throws If the Selected Projects section or project is missing.
 */
function extractProjectDocumentation(
  content: string,
  projectName: string,
): string {
  const selectedProjectsIndex = content.indexOf("# Selected Projects");

  if (selectedProjectsIndex === -1) {
    throw new Error("Selected Projects section not found");
  }

  const lines = content.slice(selectedProjectsIndex).split(/\r?\n/);

  const startIndex = lines.findIndex(
    (line) =>
      line.startsWith("## ") &&
      line.slice(3).trim().toLowerCase() === projectName.toLowerCase(),
  );

  if (startIndex === -1) {
    throw new Error(`Project documentation not found: ${projectName}`);
  }

  const endIndex = lines.findIndex(
    (line, index) =>
      index > startIndex && (line.startsWith("## ") || line.startsWith("# ")),
  );

  return lines
    .slice(startIndex, endIndex === -1 ? undefined : endIndex)
    .join("\n")
    .trim();
}

/**
 * Extracts the technology list from a project's Markdown documentation.
 *
 * @param documentation - Project documentation in Markdown format.
 * @returns A list of technology names.
 * @throws If the Technologies field is missing.
 */
function extractProjectTechnologies(documentation: string): string[] {
  const match = documentation.match(/^\*\*Technologies:\*\*\s*(.+)$/m);

  if (!match) {
    throw new Error("Project technologies not found");
  }

  return match[1]
    .split(",")
    .map((technology) => technology.trim())
    .filter((technology) => technology.length > 0);
}

/**
 * Extracts a top-level section from a Markdown document.
 *
 * The extraction starts at the requested heading and stops
 * at the next heading of the same or higher level.
 *
 * @param content - Full Markdown document.
 * @param sectionTitle - Heading text without Markdown markers.
 * @returns The extracted section, including its heading.
 * @throws If the requested section does not exist.
 */
function extractMarkdownSection(content: string, sectionTitle: string): string {
  const lines = content.split(/\r?\n/);
  const heading = `# ${sectionTitle}`;

  const startIndex = lines.findIndex((line) => line.trim() === heading);

  if (startIndex === -1) {
    throw new Error(`Markdown section not found: ${sectionTitle}`);
  }

  const endIndex = lines.findIndex(
    (line, index) => index > startIndex && /^# /.test(line),
  );

  return lines
    .slice(startIndex, endIndex === -1 ? undefined : endIndex)
    .join("\n")
    .trim();
}

// -----------------------------------------------------------------------------
// Public data access functions
// -----------------------------------------------------------------------------

/**
 * Retrieves and enriches the professional profile.
 *
 * Combines structured JSON-LD data with detailed documentation
 * covering the professional profile, experience and technical skills.
 *
 * JSON-LD remains the source for structured profile fields,
 * while llms-full.txt provides additional editorial context.
 *
 * @returns The validated and enriched professional profile.
 */
export async function getProfile(): Promise<ProfileDetail> {
  const [data, llmsFull] = await Promise.all([
    getPortfolioProfile(),
    fetchLlmsFull(),
  ]);

  const profile = ProfileSchema.parse(data);

  const documentationSections = [
    "Professional Profile",
    "Professional Experience",
    "Technical Skills",
  ];

  const documentation = documentationSections
    .map((section) => extractMarkdownSection(llmsFull, section))
    .join("\n\n");

  return ProfileDetailSchema.parse({
    ...profile,
    documentation,
  });
}

/**
 * Retrieves and validates the portfolio project collection.
 *
 * Returns the basic project information available in JSON-LD.
 *
 * @returns The validated list of projects.
 */
export async function getProjects(): Promise<Project[]> {
  const data = await getPortfolioProjects();

  return ProjectsSchema.parse(data);
}

/**
 * Retrieves and enriches a specific project.
 *
 * Combines structured JSON-LD data with the detailed documentation
 * and technology list extracted from llms-full.txt.
 *
 * @param slug - Unique project URL slug.
 * @param llmsFull - Optional preloaded portfolio documentation.
 * @returns The validated project details.
 */
export async function getProject(
  slug: string,
  llmsFull?: string,
): Promise<ProjectDetail> {
  const [data, documentationContent] = await Promise.all([
    getPortfolioProject(slug),
    llmsFull ? Promise.resolve(llmsFull) : fetchLlmsFull(),
  ]);

  const project = ProjectSchema.parse(data);

  const documentation = extractProjectDocumentation(
    documentationContent,
    project.name,
  );

  const technologies = extractProjectTechnologies(documentation);

  return ProjectDetailSchema.parse({
    ...project,
    technologies,
    documentation,
  });
}

/**
 * Retrieves detailed information for every portfolio project.
 *
 * Downloads llms-full.txt only once and reuses its content
 * when enriching each project.
 *
 * @returns The list of enriched and validated projects.
 */
export async function getAllProjectDetails(): Promise<ProjectDetail[]> {
  const [projects, llmsFull] = await Promise.all([
    getProjects(),
    fetchLlmsFull(),
  ]);

  return Promise.all(
    projects.map((project) => {
      const slug = new URL(project.url).pathname.split("/").pop();

      if (!slug) {
        throw new Error(`Invalid project URL: ${project.url}`);
      }

      return getProject(slug, llmsFull);
    }),
  );
}
