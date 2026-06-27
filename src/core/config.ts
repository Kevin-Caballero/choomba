import { readFile, writeFile, mkdir, rm } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";

export interface ChoombaConfig {
  useGpu: boolean;
}

const CONFIG_DIR = path.join(homedir(), ".choomba-audit");
const CONFIG_PATH = path.join(CONFIG_DIR, "config.json");

export const CONFIG_PATH_DISPLAY = CONFIG_PATH;

export async function loadConfig(): Promise<ChoombaConfig | null> {
  try {
    const raw = await readFile(CONFIG_PATH, "utf-8");
    return JSON.parse(raw) as ChoombaConfig;
  } catch {
    return null;
  }
}

export async function saveConfig(config: ChoombaConfig): Promise<void> {
  await mkdir(CONFIG_DIR, { recursive: true });
  await writeFile(CONFIG_PATH, JSON.stringify(config, null, 2), "utf-8");
}

/** Borra las preferencias guardadas (ej. GPU). No falla si no existían. */
export async function resetConfig(): Promise<void> {
  await rm(CONFIG_PATH, { force: true });
}
