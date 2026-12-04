/** Découpe un texte en lignes d'au plus `max` caractères, sans couper les mots. */
export function wrapText(text: string, max: number): string[] {
  const lines: string[] = [];
  let current = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length > max && current) {
      lines.push(current);
      current = word;
    } else current = candidate;
  }
  if (current) lines.push(current);
  return lines;
}

/** Tronque proprement à `max` lignes en ajoutant une ellipse. */
export function clampLines(lines: readonly string[], max: number): string[] {
  if (lines.length <= max) return [...lines];
  const kept = lines.slice(0, max);
  kept[max - 1] = `${kept[max - 1].replace(/[\s,.;:]+$/, '')}…`;
  return kept;
}
