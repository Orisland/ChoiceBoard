import type { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { fileURLToPath } from "node:url";

/** 从宿主给的 roots 里取第一个本机目录，决策记录写在它下面。 */
export function pickWorkspaceRoot(roots: ReadonlyArray<{ uri: string }>): string | null {
  for (const root of roots) {
    if (!root.uri.startsWith("file:")) continue;
    try {
      return fileURLToPath(root.uri);
    } catch {
      // 不是本机路径，看下一个。
    }
  }
  return null;
}

/** 向宿主要工作区路径。宿主不支持 roots 或没回应时返回 null。 */
export async function askWorkspaceRoot(server: Server): Promise<string | null> {
  if (!server.getClientCapabilities()?.roots) return null;
  try {
    const { roots } = await server.listRoots(undefined, { timeout: 5000 });
    return pickWorkspaceRoot(roots);
  } catch (error) {
    console.error("choice-board: 读不到工作区路径", error);
    return null;
  }
}
