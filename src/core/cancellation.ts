type Cleanup = () => void;

const cleanups: Cleanup[] = [];

const SHOW_CURSOR = `${String.fromCharCode(27)}[?25h`;

/** Registra una función de limpieza a correr si el usuario cancela con Ctrl+C. Devuelve un unregister. */
export function registerCleanup(fn: Cleanup): () => void {
  cleanups.push(fn);
  return () => {
    const index = cleanups.indexOf(fn);
    if (index !== -1) cleanups.splice(index, 1);
  };
}

export function installSigintHandler(): void {
  process.on("SIGINT", () => {
    process.stdout.write(`${SHOW_CURSOR}\n`);
    console.log("Operación cancelada por el usuario.");

    for (const cleanup of cleanups.splice(0)) {
      try {
        cleanup();
      } catch {
        // best-effort, no bloquear la salida por un cleanup roto
      }
    }

    process.exit(130);
  });
}
