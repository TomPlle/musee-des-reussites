import type { MenuRoom } from '../core/navigation';
import type { VisitMode } from '../core/visitMode';
import { byId } from './dom';

/** Menu « Échap » : panneau latéral gauche, voile sombre, bascule de mode et téléportation. */
export interface EscMenu {
  isOpen(): boolean;
  open(): void;
  close(): void;
  toggle(): void;
  setMode(mode: VisitMode): void;
  /** Met en évidence la salle et l'arrêt où se trouve le visiteur. */
  setCurrent(roomIndex: number, stopIndex: number | null): void;
  onOpenChange(handler: (open: boolean) => void): void;
  onModeToggle(handler: () => void): void;
  onRoom(handler: (roomIndex: number) => void): void;
  onEntry(handler: (stopIndex: number) => void): void;
}

/** Une fermeture de verrou de pointeur (Échap) et la touche elle-même arrivent presque ensemble : une seule bascule. */
const DEBOUNCE_MS = 250;

const MODE_HELP: Record<VisitMode, string> = {
  guided: 'Visite guidée : déplacement sur rails, ◂ ▸ pour changer d’œuvre.',
  free: 'Visite libre : Z Q S D pour marcher, souris pour regarder, E pour interagir.'
};

function button(className: string, text: string, data: Record<string, string>): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = className;
  b.textContent = text;
  Object.assign(b.dataset, data);
  return b;
}

/** Arborescence « Salle N (début – fin) : » puis « │ innovation », en boutons accessibles au clavier. */
function renderTree(tree: readonly MenuRoom[], host: HTMLElement): void {
  host.replaceChildren(
    ...tree.map((room) => {
      const block = document.createElement('div');
      block.className = 'esc-room';
      block.dataset.room = String(room.roomIndex);
      const list = document.createElement('ul');
      for (const entry of room.entries) {
        const item = document.createElement('li');
        item.append(button('esc-entry', entry.label, { stop: String(entry.stopIndex) }));
        list.append(item);
      }
      block.append(button('esc-room-title', `${room.label} :`, { room: String(room.roomIndex) }), list);
      return block;
    })
  );
}

export function createEscMenu(tree: readonly MenuRoom[]): EscMenu {
  const root = byId('esc-menu');
  const treeHost = byId('esc-tree');
  const modeButton = byId<HTMLButtonElement>('mode-toggle');
  renderTree(tree, treeHost);
  let open = false;
  let changedAt = -Infinity;
  let openHandler: (open: boolean) => void = () => undefined;
  let roomHandler: (roomIndex: number) => void = () => undefined;
  let entryHandler: (stopIndex: number) => void = () => undefined;

  function setOpen(value: boolean): void {
    if (value === open) return;
    open = value;
    changedAt = performance.now();
    root.hidden = !value;
    document.body.classList.toggle('menu-open', value);
    if (value) treeHost.querySelector<HTMLButtonElement>('.esc-current, .esc-room-title')?.focus({ preventScroll: false });
    openHandler(value);
  }

  root.addEventListener('click', (e) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-close], [data-room], [data-stop]');
    if (!target) return;
    if (target.dataset.stop !== undefined) entryHandler(Number(target.dataset.stop));
    else if (target.dataset.room !== undefined && target.classList.contains('esc-room-title')) roomHandler(Number(target.dataset.room));
    else if (target.dataset.close !== undefined) setOpen(false);
  });

  return {
    isOpen: () => open,
    open: () => setOpen(true),
    close: () => setOpen(false),
    toggle() {
      if (performance.now() - changedAt > DEBOUNCE_MS) setOpen(!open);
    },
    setMode(mode) {
      byId('esc-mode-help').textContent = MODE_HELP[mode];
      modeButton.blur();
    },
    setCurrent(roomIndex, stopIndex) {
      treeHost.querySelectorAll('.esc-current').forEach((el) => el.classList.remove('esc-current'));
      treeHost.querySelectorAll<HTMLElement>('.esc-room').forEach((el) => el.classList.toggle('esc-here', Number(el.dataset.room) === roomIndex));
      if (stopIndex !== null) treeHost.querySelector(`[data-stop="${stopIndex}"]`)?.classList.add('esc-current');
    },
    onOpenChange: (handler) => (openHandler = handler),
    onModeToggle: (handler) => modeButton.addEventListener('click', handler),
    onRoom: (handler) => (roomHandler = handler),
    onEntry: (handler) => (entryHandler = handler)
  };
}
