import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createServer } from "./create-server.js";

async function main(): Promise<void> {
  const server = createServer();
  await server.connect(new StdioServerTransport());
  console.error("choice-board ready");
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
