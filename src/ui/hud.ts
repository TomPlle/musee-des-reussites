import type { Caption } from '../core/tour';
import type { VisitMode } from '../core/visitMode';
import { modeButtonLabel } from '../core/visitMode';
import { byId } from './dom';

/** Interface de visite (titre de salle, compteur, cartel, jauge, précédent / suivant, invite E). */
export interface Hud {
  show(visible: boolean): void;
  setRoom(title: string, subtitle: string): void;
  showStop(caption: Caption, counter: string, button: string, hint: string | null): void;
  setWalking(walking: boolean): void;
  setProgress(value: number): void;
  onNext(handler: () => void): void;
  onPrev(handler: () => void): void;
  setPrevEnabled(enabled: boolean): void;
  /** Clic sur l'indicateur « [Échap] Menu ». */
  onMenu(handler: () => void): void;
  /** Menu ouvert : touches de navigation ignorées, HUD estompé. */
  setPaused(paused: boolean): void;
  /** Affiche le repère « [Échap] Menu » une fois la navigation libre débloquée. */
  setUnlocked(unlocked: boolean): void;
  setMode(mode: VisitMode): void;
  setCaptionVisible(visible: boolean): void;
  setPrompt(text: string | null): void;
  setLocked(locked: boolean): void;
  toast(text: string, ms?: number): void;
}

function captionWriter(): (caption: Caption) => void {
  return (caption) => {
    byId('ct').textContent = caption.title;
    byId('cm').textContent = caption.meta;
    byId('cs').textContent = caption.body;
    byId('cc').textContent = caption.credits;
  };
}

/** Bouton + raccourcis clavier, actifs seulement en visite guidée, HUD visible et menu fermé. */
function onGuidedKey(root: HTMLElement, button: HTMLButtonElement, keys: readonly string[], handler: () => void): void {
  button.addEventListener('click', handler);
  window.addEventListener('keydown', (e) => {
    const idle = root.classList.contains('visible') && root.dataset.mode !== 'free' && root.dataset.paused !== 'true';
    if (!idle || !keys.includes(e.key) || button.disabled) return;
    e.preventDefault();
    handler();
  });
}

export function createHud(): Hud {
  const root = byId('museum-hud');
  const next = byId<HTMLButtonElement>('next');
  const prev = byId<HTMLButtonElement>('prev');
  const menuButton = byId<HTMLButtonElement>('menu-open');
  const cap = byId('cap');
  const bar = byId('bar');
  const prompt = byId('prompt');
  const toastEl = byId('toast');
  const writeCaption = captionWriter();
  let toastTimer = 0;
  return {
    show(visible) {
      root.classList.toggle('visible', visible);
      // Boutons masqués : ni focus ni activation clavier pendant l'intro.
      for (const b of [next, prev, menuButton]) {
        if (!visible) b.blur();
        b.tabIndex = visible ? 0 : -1;
      }
    },
    setRoom(title, subtitle) {
      byId('room-title').textContent = title;
      byId('room-sub').textContent = subtitle;
    },
    showStop(caption, counter, button, hint) {
      writeCaption(caption);
      byId('count').textContent = counter;
      next.textContent = button;
      bar.parentElement?.classList.toggle('hidden', hint === null);
      byId('hint').textContent = hint ?? '';
      bar.style.width = '0%';
    },
    setWalking(walking) {
      cap.classList.toggle('hidden', walking);
      next.disabled = walking;
      if (walking) prev.disabled = true;
    },
    setProgress: (value) => (bar.style.width = `${Math.round(value * 100)}%`),
    onNext: (handler) => onGuidedKey(root, next, [' ', 'ArrowRight', 'Enter'], handler),
    onPrev: (handler) => onGuidedKey(root, prev, ['ArrowLeft'], handler),
    setPrevEnabled: (enabled) => (prev.disabled = !enabled),
    onMenu: (handler) => menuButton.addEventListener('click', handler),
    setUnlocked(unlocked) {
      root.dataset.unlocked = String(unlocked);
      menuButton.tabIndex = unlocked ? 0 : -1;
    },
    setPaused(paused) {
      root.dataset.paused = String(paused);
      menuButton.setAttribute('aria-expanded', String(paused));
    },
    setMode(mode) {
      root.dataset.mode = mode;
      const toggle = byId<HTMLButtonElement>('mode-toggle');
      toggle.textContent = modeButtonLabel(mode);
    },
    setCaptionVisible: (visible) => cap.classList.toggle('hidden', !visible),
    setPrompt(text) {
      if (text) prompt.textContent = text;
      prompt.classList.toggle('visible', text !== null);
    },
    setLocked: (locked) => (root.dataset.locked = String(locked)),
    toast(text, ms = 3200) {
      toastEl.textContent = text;
      toastEl.classList.add('visible');
      window.clearTimeout(toastTimer);
      toastTimer = window.setTimeout(() => toastEl.classList.remove('visible'), ms);
    }
  };
}

