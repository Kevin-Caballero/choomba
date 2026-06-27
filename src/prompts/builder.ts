import type { AnalysisDimension } from "../core/types.js";

const JSON_CONTRACT = `Responde ÚNICAMENTE con un objeto JSON válido, con esta estructura exacta:
{"cumple": boolean, "detalles": string, "sugerencia": string}

Reglas estrictas de formato:
- No incluyas texto introductorio ni de cierre.
- No envuelvas la respuesta en bloques markdown (\`\`\`json ni \`\`\`).
- No agregues explicaciones, comentarios ni texto de relleno antes o después del JSON.
- La respuesta debe ser el JSON puro, nada más.`;

const DIMENSION_INSTRUCTIONS: Record<AnalysisDimension, string> = {
  smells: `Audita code smells, mantenibilidad y principios SOLID: complejidad cognitiva, nomenclatura poco clara, funciones largas o con demasiadas responsabilidades, duplicación, acoplamiento excesivo y violaciones de SRP/OCP/LSP/ISP/DIP.
Además, revisa explícitamente la presencia de comentarios estilo "TODO" o "FIXME": representan deuda técnica acumulada u obligaciones olvidadas en el código, y deben reportarse como hallazgo si existen.`,

  security: `Audita seguridad y buenas prácticas: fugas de secretos o credenciales hardcodeadas (API keys, tokens, contraseñas, connection strings), vulnerabilidades de inyección (SQL, comandos, código), validación de entradas insuficiente y fallos lógicos que comprometan la integridad o confidencialidad de los datos.`,

  performance: `Audita optimización de rendimiento: operaciones bloqueantes en rutas críticas (I/O síncrono, loops costosos), algoritmos ineficientes (complejidad innecesariamente alta), fugas o mal manejo de recursos (conexiones, memoria, file handles no liberados) y oportunidades de paralelización o caché no aprovechadas.`,
};

export function buildSystemPrompt(dimension: AnalysisDimension, language: string): string {
  return `Eres un auditor de código senior. Vas a analizar un archivo escrito en ${language}.

${DIMENSION_INSTRUCTIONS[dimension]}

${JSON_CONTRACT}`;
}

export function buildFullPrompt(systemPrompt: string, filePath: string, code: string): string {
  return `${systemPrompt}

---ARCHIVO: ${filePath}---
\`\`\`
${code}
\`\`\``;
}
