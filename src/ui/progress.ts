import cliProgress from "cli-progress";
import { theme } from "./theme.js";
import { mascotIcon, expressionForProgress } from "./mascot.js";
import { registerCleanup } from "../core/cancellation.js";

export interface ChoomProgressBar {
  update(value: number, payload?: Record<string, unknown>): void;
  stop(): void;
}

export function createProgressBar(label: string, total: number): ChoomProgressBar {
  const bar = new cliProgress.SingleBar(
    {
      format: `${theme.secondary("{icon}")} ${theme.primary(label)} ${theme.secondary("{bar}")} {percentage}% | {value}/{total} | ETA: {eta_formatted} | {status}`,
      barCompleteChar: "█",
      barIncompleteChar: "░",
      hideCursor: true,
      clearOnComplete: false,
    },
    cliProgress.Presets.shades_classic
  );

  const iconFor = (value: number): string => {
    const percent = total > 0 ? (value / total) * 100 : 0;
    return mascotIcon(expressionForProgress(percent));
  };

  bar.start(total, 0, { status: theme.dim("iniciando..."), icon: iconFor(0) });
  registerCleanup(() => bar.stop());

  return {
    update(value, payload) {
      bar.update(value, { ...payload, icon: iconFor(value) });
    },
    stop() {
      bar.stop();
    },
  };
}
