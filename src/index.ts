import { createServer as createHttpServer } from "node:http";
import { createMcpHandler } from "@modelcontextprotocol/server";
import {
  hostHeaderValidation,
  originValidation,
  toNodeHandler,
} from "@modelcontextprotocol/node";

import { createServer } from "./server.js";

const mcpHandler = createMcpHandler(createServer);

const nodeHandler = toNodeHandler(mcpHandler);

const validateHost = hostHeaderValidation([
  "portfolio-mcp-server-ocgw.onrender.com",
  "127.0.0.1",
  "localhost",
]);

const validateOrigin = originValidation([
  "portfolio-mcp-server-ocgw.onrender.com",
  "127.0.0.1",
  "localhost",
]);

const port = Number(process.env.PORT ?? 3000);

const httpServer = createHttpServer((req, res) => {
  if (req.url?.split("?")[0] !== "/mcp") {
    res.writeHead(404);
    res.end("Not Found");
    return;
  }

  if (!validateHost(req, res) || !validateOrigin(req, res)) {
    return;
  }

  void nodeHandler(req, res);
});

httpServer.listen(port, "0.0.0.0", () => {
  console.error(`Portfolio MCP server running on port ${port}`);
});
