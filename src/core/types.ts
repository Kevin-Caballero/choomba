export type AnalysisDimension = "smells" | "security" | "performance";

export interface AuditResult {
  cumple: boolean;
  detalles: string;
  sugerencia: string;
}

export interface FileAnalysis {
  filePath: string;
  dimension: AnalysisDimension;
  result: AuditResult | null;
  fromCache?: boolean;
  error?: string;
}

export interface AuditConfig {
  targetDir: string;
  model: string;
  dimensions: AnalysisDimension[];
  concurrency: number;
}
