import { readFile } from "node:fs/promises";
import pLimit from "p-limit";
import { OllamaService } from "../services/ollama.service.js";
import { buildSystemPrompt, buildFullPrompt } from "../prompts/builder.js";
import { detectLanguage } from "./language.js";
import { ChoomCache } from "./cache.js";
import type { AnalysisDimension, AuditConfig, FileAnalysis } from "./types.js";

export async function runAudit(
  files: string[],
  config: AuditConfig,
  cache: ChoomCache,
  onResult?: (analysis: FileAnalysis, completed: number, total: number) => void
): Promise<FileAnalysis[]> {
  const ollama = new OllamaService(config.model);
  const limit = pLimit(config.concurrency);

  const pairs = files.flatMap((filePath) =>
    config.dimensions.map((dimension) => ({ filePath, dimension }))
  );
  const total = pairs.length;
  let completed = 0;

  const tasks = pairs.map(({ filePath, dimension }) =>
    limit(async () => {
      const analysis = await analyzeOne(filePath, dimension, ollama, cache);
      completed++;
      onResult?.(analysis, completed, total);
      return analysis;
    })
  );

  return Promise.all(tasks);
}

async function analyzeOne(
  filePath: string,
  dimension: AnalysisDimension,
  ollama: OllamaService,
  cache: ChoomCache
): Promise<FileAnalysis> {
  try {
    const content = await readFile(filePath, "utf-8");

    const cached = cache.get(filePath, dimension, content);
    if (cached) {
      return { filePath, dimension, result: cached, fromCache: true };
    }

    const language = detectLanguage(filePath);
    const systemPrompt = buildSystemPrompt(dimension, language);
    const fullPrompt = buildFullPrompt(systemPrompt, filePath, content);

    const result = await ollama.analyze(fullPrompt);
    await cache.set(filePath, dimension, content, result);

    return { filePath, dimension, result };
  } catch (err) {
    return { filePath, dimension, result: null, error: (err as Error).message };
  }
}
