export interface CliFlags {
  clearCache: boolean;
  clearCacheDir: string;
  resetConfig: boolean;
  help: boolean;
}

const HELP_TEXT = `Uso: choom [opciones]

Sin opciones, inicia el flujo interactivo de auditoría.

Opciones:
  --clear-cache[=<dir>]   Borra .choom-cache.json en <dir> (por defecto: directorio actual) y sale.
  --reset-config          Borra las preferencias guardadas (ej. uso de GPU) y sale.
  -h, --help              Muestra esta ayuda.
`;

export function parseArgs(argv: string[]): CliFlags {
  const flags: CliFlags = {
    clearCache: false,
    clearCacheDir: ".",
    resetConfig: false,
    help: false,
  };

  for (const arg of argv) {
    if (arg === "-h" || arg === "--help") {
      flags.help = true;
    } else if (arg === "--clear-cache") {
      flags.clearCache = true;
    } else if (arg.startsWith("--clear-cache=")) {
      flags.clearCache = true;
      flags.clearCacheDir = arg.slice("--clear-cache=".length) || ".";
    } else if (arg === "--reset-config") {
      flags.resetConfig = true;
    }
  }

  return flags;
}

export function printHelp(): void {
  console.log(HELP_TEXT);
}
