import { exec } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import path from "node:path";
import axios from "axios";
import { registerCleanup } from "../core/cancellation.js";

const execAsync = promisify(exec);

const CONTAINER_NAME = "choomba-ollama";
const OLLAMA_HEALTH_URL = "http://localhost:11434";
const MAX_HEALTH_RETRIES = 30;
const HEALTH_RETRY_DELAY_MS = 1000;

// Modelo fijo: ligero (~4.7GB), especializado en código, sigue bien instrucciones de formato JSON estricto.
export const DEFAULT_MODEL = "qwen2.5-coder:7b";

// dist/services/docker.service.js -> raíz del paquete (donde vive docker-compose.yml)
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PACKAGE_ROOT = path.resolve(__dirname, "..", "..");

export class DockerService {
  /**
   * Chequeo rápido y barato: ¿el host tiene un driver NVIDIA instalado?
   * No garantiza que Docker pueda usarla — solo decide si vale la pena preguntarle al usuario.
   */
  async hostHasGpu(): Promise<boolean> {
    try {
      await execAsync("nvidia-smi");
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Prueba real: levanta un contenedor descartable con --gpus all y corre nvidia-smi DENTRO.
   * Esto es lo único que confirma que el nvidia-container-toolkit está instalado y Docker
   * puede mapear el driver al contenedor (el host puede tener GPU sin que Docker la vea).
   */
  async verifyDockerGpuAccess(): Promise<boolean> {
    try {
      await execAsync(
        "docker run --rm --gpus all --entrypoint nvidia-smi ollama/ollama:latest",
        { timeout: 30_000 }
      );
      return true;
    } catch {
      return false;
    }
  }

  async ensureOllamaRunning(useGpu: boolean): Promise<void> {
    await this.assertDockerAvailable();

    const status = await this.getContainerStatus();
    const needsRecreate = status !== "absent" && (await this.hasGpuReservation()) !== useGpu;

    if (needsRecreate) {
      await execAsync(`docker rm -f ${CONTAINER_NAME}`);
      await this.buildAndRun(useGpu);
    } else if (status === "running") {
      return;
    } else if (status === "stopped") {
      await execAsync(`docker start ${CONTAINER_NAME}`);
    } else {
      await this.buildAndRun(useGpu);
    }

    await this.waitForHealthy();
  }

  private async hasGpuReservation(): Promise<boolean> {
    try {
      const { stdout } = await execAsync(
        `docker inspect -f "{{json .HostConfig.DeviceRequests}}" ${CONTAINER_NAME}`
      );
      const requests = JSON.parse(stdout.trim() || "null");
      return Array.isArray(requests) && requests.length > 0;
    } catch {
      return false;
    }
  }

  async ensureModelPulled(
    model: string,
    onProgress?: (percent: number, raw: string) => void
  ): Promise<void> {
    if (await this.isModelPresent(model)) {
      return;
    }

    const handleChunk = (chunk: Buffer) => {
      const raw = chunk.toString();
      const match = raw.match(/(\d+)\s*%/);
      if (match) {
        onProgress?.(Number(match[1]), raw.trim());
      }
    };

    await new Promise<void>((resolve, reject) => {
      const child = exec(`docker exec ${CONTAINER_NAME} ollama pull ${model}`);
      const unregister = registerCleanup(() => child.kill());

      child.stdout?.on("data", handleChunk);
      child.stderr?.on("data", handleChunk);

      child.on("error", reject);
      child.on("exit", (code) => {
        unregister();
        if (code === 0) resolve();
        else reject(new Error(`docker exec ollama pull salió con código ${code}`));
      });
    });
  }

  private async isModelPresent(model: string): Promise<boolean> {
    try {
      const { data } = await axios.get<{ models: Array<{ name: string }> }>(
        `${OLLAMA_HEALTH_URL}/api/tags`
      );
      return data.models.some((m) => m.name === model);
    } catch {
      return false;
    }
  }

  private async assertDockerAvailable(): Promise<void> {
    try {
      await execAsync("docker info");
    } catch {
      throw new Error(
        "Docker no está corriendo o no está instalado. Iniciá Docker Desktop e intentá de nuevo."
      );
    }
  }

  private async getContainerStatus(): Promise<"running" | "stopped" | "absent"> {
    try {
      const { stdout } = await execAsync(
        `docker inspect -f "{{.State.Running}}" ${CONTAINER_NAME}`
      );
      return stdout.trim() === "true" ? "running" : "stopped";
    } catch {
      return "absent";
    }
  }

  private async buildAndRun(useGpu: boolean): Promise<void> {
    const composeFiles = useGpu
      ? "-f docker-compose.yml -f docker-compose.gpu.yml"
      : "-f docker-compose.yml";

    await execAsync(`docker compose ${composeFiles} build`, { cwd: PACKAGE_ROOT });
    await execAsync(`docker compose ${composeFiles} up -d`, { cwd: PACKAGE_ROOT });
  }

  private async waitForHealthy(): Promise<void> {
    for (let attempt = 0; attempt < MAX_HEALTH_RETRIES; attempt++) {
      try {
        await axios.get(OLLAMA_HEALTH_URL, { timeout: 2000 });
        return;
      } catch {
        await new Promise((resolve) => setTimeout(resolve, HEALTH_RETRY_DELAY_MS));
      }
    }
    throw new Error(
      `Ollama no respondió en ${OLLAMA_HEALTH_URL} tras ${MAX_HEALTH_RETRIES} intentos.`
    );
  }
}
