import path from "node:path";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const serverRoot = process.cwd();

export default defineConfig({
  root: path.resolve(serverRoot, "ui"),
  plugins: [viteSingleFile()],
  build: {
    outDir: path.resolve(serverRoot, "dist"),
    emptyOutDir: true,
    cssCodeSplit: false,
    assetsInlineLimit: 100_000_000,
    rollupOptions: {
      input: path.resolve(serverRoot, "ui/choice-board.html"),
    },
  },
});
