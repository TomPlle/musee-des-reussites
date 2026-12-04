import { byId } from './dom';

/** Écran de chargement plein écran affiché avant la connexion. */
export interface Preloader {
  setProgress(percent: number, label: string): void;
  done(): void;
  fail(message: string): void;
}

const shortName = (url: string): string => url.split('/').pop() ?? url;

export function createPreloader(): Preloader {
  const root = byId('preloader');
  const bar = byId('pre-bar');
  const pct = byId('pre-pct');
  const file = byId('pre-file');
  return {
    setProgress(percent, label) {
      bar.style.width = `${percent}%`;
      pct.textContent = `${percent} %`;
      file.textContent = shortName(label);
      root.setAttribute('aria-valuenow', String(percent));
    },
    done() {
      root.classList.add('done');
      document.body.classList.remove('loading');
    },
    fail(message) {
      root.classList.add('failed');
      file.textContent = message;
      pct.textContent = 'Erreur';
    }
  };
}
