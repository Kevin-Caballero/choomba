import axios from "axios";
import type { AuditResult } from "../core/types.js";

const OLLAMA_BASE_URL = "http://localhost:11434";

interface OllamaGenerateResponse {
  response: string;
  done: boolean;
}

export class OllamaService {
  constructor(
    private readonly model: string,
    private readonly baseUrl: string = OLLAMA_BASE_URL
  ) {}

  /** Envía un prompt ya construido (system + código) y devuelve el resultado parseado. */
  async analyze(fullPrompt: string): Promise<AuditResult> {
    try {
      const { data } = await axios.post<OllamaGenerateResponse>(
        `${this.baseUrl}/api/generate`,
        {
          model: this.model,
          prompt: fullPrompt,
          stream: false,
          format: "json",
          options: { temperature: 0.1 },
        },
        { timeout: 120_000 }
      );

      return this.parseResponse(data.response);
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 404) {
        throw new Error(
          `Modelo "${this.model}" no encontrado en Ollama. Corré: docker exec choomba-ollama ollama pull ${this.model}`
        );
      }
      throw err;
    }
  }

  /** Pese a `format: "json"`, algunos modelos igual envuelven la respuesta en fences markdown. */
  private stripMarkdownFences(raw: string): string {
    return raw
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/```\s*$/, "")
      .trim();
  }

  private parseResponse(raw: string): AuditResult {
    const cleaned = this.stripMarkdownFences(raw);

    try {
      const parsed = JSON.parse(cleaned);
      if (
        typeof parsed.cumple !== "boolean" ||
        typeof parsed.detalles !== "string" ||
        typeof parsed.sugerencia !== "string"
      ) {
        throw new Error("Estructura JSON inválida");
      }
      return parsed as AuditResult;
    } catch (err) {
      throw new Error(
        `Respuesta de Ollama no parseable: ${(err as Error).message}. Raw: ${cleaned.slice(0, 200)}`
      );
    }
  }
}
