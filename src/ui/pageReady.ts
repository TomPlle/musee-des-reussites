/** Résout quand le DOM, toutes les feuilles de style et les polices sont prêts (anti-FOUC). */
export function pageReady(): Promise<void> {
  const domReady = new Promise<void>((resolve) => {
    if (document.readyState !== 'loading') resolve();
    else document.addEventListener('DOMContentLoaded', () => resolve(), { once: true });
  });
  const loaded = new Promise<void>((resolve) => {
    if (document.readyState === 'complete') resolve();
    else window.addEventListener('load', () => resolve(), { once: true });
  });
  return Promise.all([domReady, loaded, document.fonts.ready]).then(() => undefined);
}

/** Révèle l'interface (masquée par le style critique du <head>). */
export function revealApp(): void {
  document.documentElement.classList.add('ready');
}
