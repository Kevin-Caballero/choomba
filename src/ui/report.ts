import Table from "cli-table3";
import boxen from "boxen";
import { theme } from "./theme.js";
import type { FileAnalysis } from "../core/types.js";

function formatDimension(a: FileAnalysis): string {
  return a.fromCache ? `${a.dimension} ${theme.accent("(caché)")}` : a.dimension;
}

export function renderReport(analyses: FileAnalysis[]): void {
  const table = new Table({
    head: [
      theme.primary.bold("Archivo"),
      theme.primary.bold("Dimensión"),
      theme.primary.bold("Estado"),
      theme.primary.bold("Detalle"),
    ],
    colWidths: [28, 18, 10, 46],
    wordWrap: true,
    style: { border: ["blue"] },
  });

  let okCount = 0;
  let failCount = 0;
  let errorCount = 0;
  let cacheHits = 0;

  for (const a of analyses) {
    if (a.fromCache) cacheHits++;

    if (a.error) {
      errorCount++;
      table.push([
        theme.dim(a.filePath),
        theme.dim(formatDimension(a)),
        theme.fail("△ ERROR"),
        theme.fail(a.error),
      ]);
      continue;
    }

    if (!a.result) continue;

    if (a.result.cumple) {
      okCount++;
      // Los resultados OK no se listan fila por fila, solo cuentan en el resumen.
    } else {
      failCount++;
      table.push([
        theme.dim(a.filePath),
        theme.dim(formatDimension(a)),
        theme.fail("✗ FALLO"),
        `${theme.secondary(a.result.detalles)}\n${theme.dim("→ ")}${theme.accent(a.result.sugerencia)}`,
      ]);
    }
  }

  if (failCount > 0 || errorCount > 0) {
    console.log(table.toString());
  } else {
    console.log(theme.ok("✓ Sin hallazgos. Todo el código auditado cumple."));
  }

  const summary = [
    `${theme.ok("✓ OK")} ${okCount}`,
    `${theme.fail("✗ Fallos")} ${failCount}`,
    `${theme.dim("△ Errores")} ${errorCount}`,
    `${theme.accent("» Caché")} ${cacheHits}`,
  ].join("   ");

  console.log(
    boxen(summary, {
      title: "RESUMEN DE AUDITORÍA",
      titleAlignment: "center",
      padding: 1,
      margin: { top: 1, bottom: 1, left: 0, right: 0 },
      borderColor: "blue",
      borderStyle: "round",
    })
  );
}
