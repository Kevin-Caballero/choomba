/** Diccionario de extensiones soportadas -> nombre formal del lenguaje. */
const LANGUAGE_BY_EXTENSION: Record<string, string> = {
  ".ts": "TypeScript",
  ".tsx": "TypeScript (React)",
  ".js": "JavaScript",
  ".jsx": "JavaScript (React)",
  ".py": "Python",
  ".go": "Go",
  ".java": "Java",
  ".rb": "Ruby",
  ".php": "PHP",
  ".cs": "C#",
};

export const SUPPORTED_EXTENSIONS = Object.keys(LANGUAGE_BY_EXTENSION);

/** Patrón glob que cubre todas las extensiones soportadas dentro de un directorio. */
export function buildGlobPattern(targetDir: string): string {
  const normalizedDir = targetDir.replace(/\\/g, "/").replace(/\/+$/, "");
  const extensions = SUPPORTED_EXTENSIONS.map((ext) => ext.slice(1)).join(",");
  return `${normalizedDir}/**/*.{${extensions}}`;
}

/** Detecta el lenguaje formal a partir de la extensión del archivo. Lanza si no es soportada. */
export function detectLanguage(filePath: string): string {
  const match = filePath.match(/\.[^./\\]+$/);
  const extension = match?.[0]?.toLowerCase();

  if (!extension || !(extension in LANGUAGE_BY_EXTENSION)) {
    throw new Error(`Extensión no soportada: "${filePath}"`);
  }

  return LANGUAGE_BY_EXTENSION[extension];
}
