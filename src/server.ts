// Server factory: builds an McpServer, registers all tools, and wraps
// tool execution with audit logging.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { loadConfig } from "./config.js";
import { AuditLogger } from "./audit/logger.js";
import { PermissionError } from "./auth/rbac.js";
import { MemoryStore } from "./store/memoryStore.js";
import { allToolModules, buildContext, ToolContext } from "./tools/registry.js";
import { registerResources } from "./resources/registry.js";
import { registerPrompts } from "./prompts/registry.js";

export interface CreateServerResult {
  server: McpServer;
  audit: AuditLogger;
  store: MemoryStore;
}

export async function createServer(): Promise<CreateServerResult> {
  const config = loadConfig();
  const ctx: ToolContext = await buildContext(config.dataDir, config.logDir);
  const server = new McpServer(
    { name: "mco-healthcare-mcp", version: "0.2.0" },
    { capabilities: { tools: {}, resources: {}, prompts: {} } }
  );

  for (const register of allToolModules) {
    register(server, ctx);
  }

  registerResources(server, ctx);
  registerPrompts(server, ctx);

  // Audit hooks: McpServer doesn't expose a generic "after tool call" callback,
  // so each tool module logs via the AuditLogger it received. We add a process
  // exit flush so the last writes aren't lost.
  const flushAudit = async () => {
    try {
      await ctx.audit.flush();
    } catch {
      // best-effort
    }
  };
  process.on("beforeExit", flushAudit);
  process.on("SIGINT", () => {
    void flushAudit().then(() => process.exit(0));
  });
  process.on("SIGTERM", () => {
    void flushAudit().then(() => process.exit(0));
  });

  return { server, audit: ctx.audit, store: ctx.store };
}

// Re-export for callers that want to handle PermissionError specifically.
export { PermissionError };
