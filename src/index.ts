#!/usr/bin/env node
import * as p from "@clack/prompts";
import chalk from "chalk";
import figlet from "figlet";
import { scanSourceFiles } from "./core/scanner.js";
import { runAudit } from "./core/runner.js";
import { ChoomCache } from "./core/cache.js";
import { renderReport } from "./ui/report.js";
import { createProgressBar } from "./ui/progress.js";
import { DockerService, DEFAULT_MODEL } from "./services/docker.service.js";
import { loadConfig, saveConfig, resetConfig, CONFIG_PATH_DISPLAY } from "./core/config.js";
import { clearCache, CACHE_FILENAME } from "./core/cache.js";
import { parseArgs, printHelp } from "./core/cli.js";
import { installSigintHandler } from "./core/cancellation.js";
import { brandGradient, theme } from "./ui/theme.js";
import { MASCOT_ROWS } from "./ui/mascot.js";
import { padVertical } from "./ui/ascii-scale.js";
import path from "node:path";
import type { AnalysisDimension, AuditConfig } from "./core/types.js";

installSigintHandler();

const MASCOT_GAP = "   ";

function buildBannerLines(): string[] {
  const figletLines = figlet.textSync("CHOOM", { font: "ANSI Shadow" }).split("\n");
  const letterWidth = figletLines[0].length;
  const rawLetterLines = [" ".repeat(letterWidth), ...figletLines];
  const mascotWidth = MASCOT_ROWS[0].length;

  const totalHeight = Math.max(rawLetterLines.length, MASCOT_ROWS.length);
  const letterLines = padVertical(rawLetterLines, totalHeight, letterWidth);
  const mascotRows = padVertical(MASCOT_ROWS, totalHeight, mascotWidth);

  return letterLines.map((line, i) => line + MASCOT_GAP + (mascotRows[i] ?? ""));
}

function printBanner(): void {
  console.log(brandGradient.multiline(buildBannerLines().join("\n")));
  console.log(theme.dim("        Auditoría de código asistida por IA local (Ollama)\n"));
}

async function resolveGpuPreference(docker: DockerService): Promise<boolean> {
  const existing = await loadConfig();
  if (existing) {
    return existing.useGpu;
  }

  const hostHasGpu = await docker.hostHasGpu();
  if (!hostHasGpu) {
    await saveConfig({ useGpu: false });
    return false;
  }

  const wantsGpu = await p.confirm({
    message: "Se detectó una GPU NVIDIA en este equipo. ¿Querés usarla para acelerar el análisis?",
    initialValue: true,
  });

  if (p.isCancel(wantsGpu) || !wantsGpu) {
    await saveConfig({ useGpu: false });
    return false;
  }

  const checkSpinner = p.spinner();
  checkSpinner.start("Verificando que Docker pueda acceder a la GPU...");
  const dockerCanUseGpu = await docker.verifyDockerGpuAccess();

  if (!dockerCanUseGpu) {
    checkSpinner.stop("Docker no puede acceder a la GPU (falta nvidia-container-toolkit).");
    p.log.warn(
      chalk.yellow(
        "Instalá nvidia-container-toolkit y reiniciá Docker para habilitar GPU. Por ahora corremos en CPU."
      )
    );
    await saveConfig({ useGpu: false });
    return false;
  }

  checkSpinner.stop("GPU accesible desde Docker.");
  await saveConfig({ useGpu: true });
  return true;
}

async function main() {
  const flags = parseArgs(process.argv.slice(2));

  if (flags.help) {
    printHelp();
    return;
  }

  if (flags.clearCache) {
    const dir = path.resolve(flags.clearCacheDir);
    await clearCache(dir);
    console.log(chalk.green(`✓ Caché borrada: ${path.join(dir, CACHE_FILENAME)}`));
    return;
  }

  if (flags.resetConfig) {
    await resetConfig();
    console.log(chalk.green(`✓ Configuración borrada: ${CONFIG_PATH_DISPLAY}`));
    return;
  }

  console.clear();
  printBanner();
  p.intro(chalk.bgBlue.black(" iniciando... "));

  const docker = new DockerService();
  const useGpu = await resolveGpuPreference(docker);

  const dockerSpinner = p.spinner();
  dockerSpinner.start(`Levantando motor de IA local (contenedor Ollama, ${useGpu ? "GPU" : "CPU"})...`);
  try {
    await docker.ensureOllamaRunning(useGpu);
    dockerSpinner.stop(`Ollama corriendo en localhost:11434 (${useGpu ? "GPU" : "CPU"}).`);
  } catch (err) {
    dockerSpinner.stop("Fallo al levantar Ollama.");
    p.cancel(chalk.red((err as Error).message));
    return;
  }

  console.log(theme.dim(`Verificando modelo ${DEFAULT_MODEL}...`));
  try {
    const pullState: { bar: ReturnType<typeof createProgressBar> | null } = { bar: null };

    await docker.ensureModelPulled(DEFAULT_MODEL, (percent) => {
      if (!pullState.bar) {
        pullState.bar = createProgressBar(`Descargando ${DEFAULT_MODEL}`, 100);
      }
      pullState.bar.update(percent, { status: theme.dim(`${percent}%`) });
    });

    if (pullState.bar) {
      pullState.bar.update(100, { status: theme.ok("completo") });
      pullState.bar.stop();
    }
    console.log(theme.ok(`✓ Modelo ${DEFAULT_MODEL} listo.\n`));
  } catch (err) {
    p.cancel(chalk.red((err as Error).message));
    return;
  }

  const targetDir = await p.text({
    message: "Directorio a escanear:",
    placeholder: "./src",
    defaultValue: "./src",
  });

  if (p.isCancel(targetDir)) {
    p.cancel("Operación cancelada.");
    return;
  }

  const dimensions = await p.multiselect({
    message: "Dimensiones de análisis:",
    options: [
      {
        value: "smells" as AnalysisDimension,
        label: "Code Smells, SOLID y Mantenibilidad",
        hint: "complejidad, nomenclatura, funciones largas, legibilidad, principios de diseño, TODOs/FIXMEs",
      },
      {
        value: "security" as AnalysisDimension,
        label: "Seguridad y Buenas Prácticas",
        hint: "fugas de secretos/credenciales, inyecciones, fallos lógicos",
      },
      {
        value: "performance" as AnalysisDimension,
        label: "Optimización de Rendimiento",
        hint: "operaciones bloqueantes, algoritmos ineficientes, gestión de recursos",
      },
    ],
    required: true,
  });

  if (p.isCancel(dimensions)) {
    p.cancel("Operación cancelada.");
    return;
  }

  const resolvedTargetDir = targetDir as string;

  const spinner = p.spinner();
  spinner.start("Escaneando archivos de código...");
  const files = await scanSourceFiles(resolvedTargetDir);
  spinner.stop(`${files.length} archivo(s) encontrados.`);

  if (files.length === 0) {
    p.outro(chalk.yellow("No se encontraron archivos soportados para auditar."));
    return;
  }

  const config: AuditConfig = {
    targetDir: resolvedTargetDir,
    model: DEFAULT_MODEL,
    dimensions: dimensions as AnalysisDimension[],
    concurrency: 3,
  };

  const cache = new ChoomCache(resolvedTargetDir);
  await cache.load();

  const totalTasks = files.length * config.dimensions.length;
  console.log(theme.dim(`\nProcesando ${totalTasks} análisis (concurrencia: ${config.concurrency})...\n`));

  const startedAt = Date.now();
  const auditBar = createProgressBar("Auditando", totalTasks);
  const results = await runAudit(files, config, cache, (analysis, completed, total) => {
    const icon = analysis.error ? "△" : analysis.result?.cumple ? "✓" : "✗";
    const cacheTag = analysis.fromCache ? " »" : "";
    auditBar.update(completed, {
      status: theme.dim(`${icon} ${analysis.filePath} [${analysis.dimension}]${cacheTag}`),
    });
    if (completed === total) auditBar.stop();
  });

  console.log(theme.dim(`\nAuditoría completa en ${((Date.now() - startedAt) / 1000).toFixed(1)}s.\n`));

  renderReport(results);

  p.outro(chalk.blue("Listo. Revisá los resultados arriba."));
}

main().catch((err) => {
  console.error(chalk.red("Error crítico:"), err);
  process.exit(1);
});
