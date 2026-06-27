/** Centra verticalmente un bloque de líneas dentro de un alto total, rellenando con espacios. */
export function padVertical(lines: string[], totalHeight: number, width: number): string[] {
  const diff = totalHeight - lines.length;
  if (diff <= 0) return lines;

  const top = Math.floor(diff / 2);
  const bottom = diff - top;
  const blank = " ".repeat(width);

  return [
    ...Array.from({ length: top }, () => blank),
    ...lines,
    ...Array.from({ length: bottom }, () => blank),
  ];
}
