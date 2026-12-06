import packageJson from "../package.json" with { type: "json" };

/**
 * 选择板的版本号，只在 server/package.json 里改。
 * 工具服务和界面打包时各自带上一份；插件清单 .cursor-plugin/plugin.json 由构建脚本照它改写。
 */
export const VERSION: string = packageJson.version;

/**
 * 交来打开结果的工具服务是不是还没换成这一版。
 * 界面每次打开都从磁盘读最新的，工具服务却要等 Cursor 重新加载窗口才换；没带版本号的是加上版本号之前的旧服务。
 */
export function isStaleServer(serverVersion: string | null): boolean {
  return serverVersion !== VERSION;
}
