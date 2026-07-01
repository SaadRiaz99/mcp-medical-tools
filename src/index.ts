// MCP server entry point. Boots the server, loads seed data, and connects
// the stdio transport.
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createServer } from "./server.js";

async function main(): Promise<void> {
  const { server } = await createServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  // Use stderr for our own log so it doesn't interfere with stdio JSON-RPC.
  console.error("MCP healthcare server started on stdio transport.");
}

main().catch((err) => {
  console.error("Fatal error starting MCP server:", err);
  process.exit(1);
});
