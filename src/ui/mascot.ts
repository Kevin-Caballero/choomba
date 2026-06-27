export type MascotExpression = "neutral" | "squint" | "happy" | "error";

// Cada cara ocupa exactamente 9 caracteres, para mantener el ancho de fila consistente.
const FACES: Record<MascotExpression, string> = {
  neutral: " ══ █ ══ ",
  squint: " >═ █ ═< ",
  happy: " ‾‾ █ ‾‾ ",
  error: " ╳═ █ ═╳ ",
};

export function buildMascotRows(
  expression: MascotExpression = "neutral",
): string[] {
  const face = FACES[expression];

  return [
    "     ▄▄▄███████▄▄▄     ",
    "   ▄███████████████▄   ",
    "  █████▀▀▀▀▀▀▀▀▀█████  ",
    ` ▐████▌${face}▐████▌ `,
    "  █████▄▄▄▄▄▄▄▄▄█████  ",
    "   ▀███████████████▀   ",
    "     ▀▀▀███████▀▀▀     ",
  ];
}

export const MASCOT_ROWS = buildMascotRows("neutral");

// Versión compacta de una línea para íconos inline (barras de progreso, spinners).
export function mascotIcon(expression: MascotExpression = "neutral"): string {
  return `[${FACES[expression].trim()}]`;
}

/** Elige la expresión de la mascota según el avance (0-100) de una barra de progreso. */
export function expressionForProgress(percent: number): MascotExpression {
  if (percent >= 100) return "happy";
  if (percent >= 33) return "squint";
  return "neutral";
}
