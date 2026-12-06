// 构建第一步：把 server/package.json 的版本号写进插件清单 .cursor-plugin/plugin.json。
// 版本号只在 package.json 里改；清单只换 "version" 的值，别的排版不动。
import fs from "node:fs/promises";

const packageUrl = new URL("../package.json", import.meta.url);
const manifestUrl = new URL("../../.cursor-plugin/plugin.json", import.meta.url);
const versionField = /("version"\s*:\s*")[^"]*(")/;

const { version } = JSON.parse(await fs.readFile(packageUrl, "utf8"));
const manifest = await fs.readFile(manifestUrl, "utf8");
if (!versionField.test(manifest)) throw new Error("插件清单里找不到 version 字段");

const updated = manifest.replace(versionField, (_match, head, tail) => `${head}${version}${tail}`);
if (JSON.parse(updated).version !== version) throw new Error("插件清单改写后版本号对不上");

if (updated === manifest) {
  console.log(`插件清单的版本号已是 ${version}`);
} else {
  await fs.writeFile(manifestUrl, updated, "utf8");
  console.log(`插件清单的版本号改成了 ${version}`);
}
