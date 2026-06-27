import { readFile, writeFile, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import type { AnalysisDimension, AuditResult } from "./types.js";

interface CacheEntry {
  hash: string;
  result: AuditResult;
}

type CacheStore = Record<string, CacheEntry>;

export const CACHE_FILENAME = ".choom-cache.json";

/** Borra el archivo de caché de un directorio. No falla si no existía. */
export async function clearCache(rootDir: string): Promise<void> {
  await rm(path.join(rootDir, CACHE_FILENAME), { force: true });
}

function buildKey(filePath: string, dimension: AnalysisDimension): string {
  return `${filePath}::${dimension}`;
}

function hashContent(content: string): string {
  return createHash("sha256").update(content).digest("hex");
}

export class ChoomCache {
  private readonly cachePath: string;
  private store: CacheStore = {};
  private loaded = false;

  constructor(rootDir: string) {
    this.cachePath = path.join(rootDir, CACHE_FILENAME);
  }

  async load(): Promise<void> {
    try {
      const raw = await readFile(this.cachePath, "utf-8");
      this.store = JSON.parse(raw) as CacheStore;
    } catch {
      this.store = {};
    }
    this.loaded = true;
  }

  /** CACHE HIT si la clave existe y el hash del contenido actual coincide con el guardado. */
  get(filePath: string, dimension: AnalysisDimension, content: string): AuditResult | null {
    if (!this.loaded) {
      throw new Error("ChoomCache.load() debe llamarse antes de usar la caché.");
    }

    const entry = this.store[buildKey(filePath, dimension)];
    if (!entry) return null;

    return entry.hash === hashContent(content) ? entry.result : null;
  }

  /** Guarda el resultado y persiste la caché en disco de forma asíncrona (best-effort). */
  async set(
    filePath: string,
    dimension: AnalysisDimension,
    content: string,
    result: AuditResult
  ): Promise<void> {
    this.store[buildKey(filePath, dimension)] = { hash: hashContent(content), result };

    try {
      await writeFile(this.cachePath, JSON.stringify(this.store, null, 2), "utf-8");
    } catch {
      // best-effort: un fallo de escritura de caché no debe interrumpir la auditoría
    }
  }
}
