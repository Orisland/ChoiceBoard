import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { pathToFileURL } from "node:url";
import { pickWorkspaceRoot } from "./workspace-root.js";

describe("pickWorkspaceRoot", () => {
  it("取第一个本机目录，跳过别的协议", () => {
    const local = process.platform === "win32" ? "G:\\Project\\cursor plugin" : "/tmp/cursor plugin";
    const roots = [{ uri: "https://example.com/repo" }, { uri: pathToFileURL(local).href }];
    assert.equal(pickWorkspaceRoot(roots), local);
  });

  it("没有本机目录时返回 null", () => {
    assert.equal(pickWorkspaceRoot([]), null);
    assert.equal(pickWorkspaceRoot([{ uri: "vscode-remote://ssh/home" }]), null);
  });
});
