/** Petits utilitaires DOM de l'introduction. */
export const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export const prefersReducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function byId<T extends HTMLElement = HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Élément #${id} introuvable`);
  return el as T;
}

export function showScreen(screenId: string | null): void {
  document.querySelectorAll('.screen').forEach((el) => el.classList.toggle('active', el.id === screenId));
}

export async function typeText(element: HTMLElement | HTMLInputElement, text: string, delayMs: number, shouldAbort: () => boolean): Promise<boolean> {
  const write = (v: string) => ('value' in element ? ((element as HTMLInputElement).value = v) : (element.textContent = v));
  write('');
  for (let i = 1; i <= text.length; i++) {
    if (shouldAbort()) return false;
    write(text.slice(0, i));
    await wait(delayMs);
  }
  return true;
}

/** Éclair blanc plein écran (arrivée en 2026, traversée du portail). */
export function flash(holdMs = 100): void {
  const el = byId('flash-overlay');
  el.style.opacity = '1';
  setTimeout(() => (el.style.opacity = '0'), holdMs);
}
