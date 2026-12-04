/** Entrées de la visite libre : touches maintenues, souris (verrouillage du pointeur ou glisser), touche E. */
export interface FreeControls {
  readonly pressed: ReadonlySet<string>;
  /** Déplacement souris accumulé depuis le dernier appel (puis remis à zéro). */
  takeMouse(): { dx: number; dy: number };
  setEnabled(enabled: boolean): void;
  isLocked(): boolean;
  releaseLock(): void;
  onInteract(handler: () => void): void;
  /** byUser : la souris a été libérée par le visiteur (touche Échap), pas par le programme. */
  onLockChange(handler: (locked: boolean, byUser: boolean) => void): void;
}

const MOVE_CODES = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

export function createFreeControls(surface: HTMLElement): FreeControls {
  const pressed = new Set<string>();
  const mouse = { dx: 0, dy: 0 };
  let enabled = false;
  let dragging = false;
  let interact: () => void = () => undefined;
  let lockHandler: (locked: boolean, byUser: boolean) => void = () => undefined;
  let selfRelease = false;
  const locked = () => document.pointerLockElement === surface;
  const release = (): void => {
    if (!locked()) return;
    selfRelease = true;
    document.exitPointerLock();
  };

  window.addEventListener('keydown', (e) => {
    if (!enabled) return;
    if (MOVE_CODES.has(e.code)) {
      pressed.add(e.code);
      e.preventDefault();
    }
    if (e.code === 'KeyE' && !e.repeat) interact();
  });
  window.addEventListener('keyup', (e) => pressed.delete(e.code));
  window.addEventListener('blur', () => pressed.clear());
  surface.addEventListener('mousedown', (e) => {
    if (!enabled || e.button !== 0) return;
    dragging = true;
    if (!locked()) surface.requestPointerLock?.()?.catch?.(() => undefined);
  });
  window.addEventListener('mouseup', () => (dragging = false));
  window.addEventListener('mousemove', (e) => {
    if (!enabled || (!locked() && !dragging)) return;
    mouse.dx += e.movementX;
    mouse.dy += e.movementY;
  });
  document.addEventListener('pointerlockchange', () => {
    const now = locked();
    lockHandler(now, !now && !selfRelease);
    if (!now) selfRelease = false;
  });

  return {
    pressed,
    takeMouse() {
      const out = { ...mouse };
      mouse.dx = 0;
      mouse.dy = 0;
      return out;
    },
    setEnabled(value) {
      enabled = value;
      pressed.clear();
      if (!value) release();
    },
    isLocked: locked,
    releaseLock: release,
    onInteract: (handler) => (interact = handler),
    onLockChange: (handler) => (lockHandler = handler)
  };
}
