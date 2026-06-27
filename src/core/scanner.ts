import { glob } from "glob";
import { buildGlobPattern } from "./language.js";

export async function scanSourceFiles(targetDir: string): Promise<string[]> {
  const pattern = buildGlobPattern(targetDir);
  return glob(pattern, {
    ignore: [
      "**/node_modules/**",
      "**/dist/**",
      "**/*.spec.*",
      "**/*.test.*",
      "**/*.min.*",
    ],
  });
}
