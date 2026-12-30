# Portfolio MCP Server

A remote **Model Context Protocol (MCP) server** that allows AI assistants to explore my portfolio through structured, read-only tools.

The server retrieves portfolio data from my website, using JSON-LD structured data and Markdown documentation.

## Features

The server exposes four tools:

- `get_profile` — Retrieve my professional profile and skills.
- `list_projects` — List portfolio projects.
- `search_projects` — Search projects by keyword or technology.
- `get_project_details` — Retrieve detailed information about a project.

## Tech Stack

- Node.js & TypeScript
- Model Context Protocol (MCP)
- Streamable HTTP
- Zod
- Render

## Live Endpoint

`https://portfolio-mcp-server-ocgw.onrender.com/mcp`

## Technical Case Study

[Read the case study](#) — *Coming soon.*

## License

MIT
