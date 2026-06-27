import chalk from "chalk";
import gradient from "gradient-string";

export const theme = {
  primary: chalk.hex("#3B82F6"),
  secondary: chalk.hex("#8B5CF6"),
  accent: chalk.hex("#60A5FA"),
  ok: chalk.hex("#22C55E"),
  fail: chalk.hex("#EF4444"),
  dim: chalk.gray,
};

export const brandGradient = gradient(["#3B82F6", "#8B5CF6"]);
