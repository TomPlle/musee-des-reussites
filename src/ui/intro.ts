import { crawlBlocks, crawlY, CRAWL_DURATION, CRAWL_DURATION_REDUCED } from '../core/credits';
import { advanceStar, COMMAND_TEXT, createIntroMachine, createStar, FAKE_PASSWORD, interpolateYear, projectStar, type IntroMachine, type Star } from '../core/introFlow';
import { byId, prefersReducedMotion, showScreen, typeText, wait } from './dom';

/** Introduction Chronos-OS (connexion → bureau → paradoxe → hyperespace) et générique de fin. */
export interface Intro {
  readonly machine: IntroMachine;
  start(): void;
  /** Générique de fin (portail traversé), puis retour à l'écran de connexion. */
  playCredits(): void;
}

function loginStep(machine: IntroMachine, next: () => void) {
  const pass = byId<HTMLInputElement>('login-pass');
  const status = byId('login-status');
  const finish = () => machine.isState('LOGIN') && next();
  byId('btn-login').addEventListener('click', finish);
  return async () => {
    showScreen('login-screen');
    pass.value = '';
    status.textContent = '';
    await wait(600);
    if (!machine.isState('LOGIN')) return;
    status.textContent = 'Authentification biométrique...';
    if (!(await typeText(pass, FAKE_PASSWORD, 55, () => !machine.isState('LOGIN')))) return;
    status.textContent = "Accès autorisé. Chargement de l'OS...";
    await wait(600);
    finish();
  };
}

function waitForEnter(timeoutMs: number): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
      resolve();
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Enter' && done();
    const timer = setTimeout(done, timeoutMs);
    window.addEventListener('keydown', onKey);
  });
}

function desktopStep(machine: IntroMachine, next: () => void) {
  const win = byId('ai-window');
  const typed = byId('typed-command');
  const hint = byId('hint-enter');
  return async () => {
    showScreen('desktop-screen');
    win.classList.remove('open');
    typed.textContent = '';
    byId('terminal-logs').innerHTML = '';
    await wait(1400);
    if (!machine.isState('DESKTOP')) return;
    win.classList.add('open');
    await wait(600);
    if (!(await typeText(typed, COMMAND_TEXT, 35, () => !machine.isState('DESKTOP')))) return;
    hint.style.opacity = '1';
    await waitForEnter(2200);
    hint.style.opacity = '0';
    if (machine.isState('DESKTOP')) next();
  };
}

function glitchStep(machine: IntroMachine, next: () => void) {
  return async () => {
    byId('terminal-logs').innerHTML = `
      <div>INITIALIZING TEMPORAL SEED...</div>
      <div class="log-warn">WARNING: TEMPORAL OFFSET DETECTED (-20 YEARS)</div>
      <div class="log-danger">CRITICAL: PARADOX CONTAINMENT BREACH!</div>`;
    if (!prefersReducedMotion()) document.body.classList.add('glitch-mode');
    await wait(1600);
    document.body.classList.remove('glitch-mode');
    if (machine.isState('GLITCH')) next();
  };
}

function drawWarp(ctx: CanvasRenderingContext2D, stars: Star[], speed: number): void {
  const { width, height } = ctx.canvas;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#38e8e1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const star of stars) {
    const prevZ = star.z;
    if (advanceStar(star, speed, width, height, Math.random)) continue;
    const a = projectStar({ ...star, z: prevZ }, width / 2, height / 2);
    const b = projectStar(star, width / 2, height / 2);
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
  }
  ctx.stroke();
}

/** Remplit le générique (une fois) à partir des données pures de l'équipe. */
function renderCrawl(): void {
  const root = byId('crawl-text');
  root.replaceChildren(
    ...crawlBlocks().map((block) => {
      const el = document.createElement(block.kind === 'title' ? 'h2' : 'p');
      el.className = `crawl-${block.kind}`;
      el.textContent = block.text;
      return el;
    })
  );
}

/** Inclinaison du plan du générique (degrés). */
const CRAWL_TILT = 36;

/** Fait défiler le générique en perspective (ou le fait glisser à plat si les animations sont réduites). */
function placeCrawl(text: HTMLElement, progress: number, reduced: boolean): void {
  if (reduced) {
    // Sans perspective : glissement vertical doux, juste ce qu'il faut pour tout lire.
    const overflow = Math.max(0, text.offsetHeight - window.innerHeight * 0.7);
    text.style.transform = `translate(-50%, ${-overflow * Math.min(Math.max(progress, 0), 1)}px)`;
    return;
  }
  // Plan incliné pivotant sur le bas de l'écran : le texte monte et s'éloigne vers le point de fuite.
  const y = crawlY(progress, 0, text.offsetHeight + window.innerHeight * 1.2);
  text.style.transform = `translateX(-50%) translateY(${window.innerHeight}px) rotateX(${CRAWL_TILT}deg) translateY(${y}px)`;
}

/** Champ d'étoiles plein écran sur un canevas. */
function warpField(canvas: HTMLCanvasElement): { ctx: CanvasRenderingContext2D; stars: Star[] } {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  return { ctx, stars: Array.from({ length: 220 }, () => createStar(canvas.width, canvas.height, Math.random)) };
}

/** Hyperespace 2046 → 2026 : étoiles filantes et compteur d'années. */
function hyperspaceStep(machine: IntroMachine, next: () => void) {
  const canvas = byId<HTMLCanvasElement>('warp-canvas');
  const yearEl = byId('year-counter');
  return () => {
    showScreen('hyperspace-screen');
    const reduced = prefersReducedMotion();
    const duration = reduced ? 1000 : 3000;
    const { ctx, stars } = warpField(canvas);
    const start = performance.now();
    const loop = (now: number) => {
      if (!machine.isState('HYPERSPACE')) return;
      const progress = Math.min((now - start) / duration, 1);
      yearEl.textContent = String(interpolateYear(2046, 2026, progress));
      if (!reduced) drawWarp(ctx, stars, 15 + progress * 45);
      if (progress < 1) requestAnimationFrame(loop);
      else next();
    };
    requestAnimationFrame(loop);
  };
}

/** Générique de fin, après la traversée du portail : texte en perspective, retour 2026 → 2046. */
function creditsStep(machine: IntroMachine, done: () => void) {
  const canvas = byId<HTMLCanvasElement>('credits-canvas');
  const yearEl = byId('credits-year');
  const text = byId('crawl-text');
  renderCrawl();
  return () => {
    showScreen('credits-screen');
    const reduced = prefersReducedMotion();
    byId('crawl').classList.toggle('static', reduced);
    const duration = (reduced ? CRAWL_DURATION_REDUCED : CRAWL_DURATION) * 1000;
    const { ctx, stars } = warpField(canvas);
    const start = performance.now();
    let skipped = false;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') skipped = true;
    };
    window.addEventListener('keydown', onKey);
    const loop = (now: number) => {
      if (!machine.isState('CREDITS')) return window.removeEventListener('keydown', onKey);
      const progress = skipped ? 1 : Math.min((now - start) / duration, 1);
      yearEl.textContent = String(interpolateYear(2026, 2046, progress));
      placeCrawl(text, progress, reduced);
      if (!reduced) drawWarp(ctx, stars, 4 + progress * 10);
      if (progress < 1) return requestAnimationFrame(loop);
      window.removeEventListener('keydown', onKey);
      done();
    };
    requestAnimationFrame(loop);
  };
}

/** Câble les étapes ; `onArrive` est appelé à l'arrivée devant le musée (fin de l'hyperespace ou « Passer »). */
export function createIntro(onArrive: (withFlash: boolean) => void): Intro {
  const machine = createIntroMachine('LOGIN');
  machine.subscribe((s) => (document.body.dataset.state = s));
  document.body.dataset.state = 'LOGIN';
  const go = (state: 'DESKTOP' | 'GLITCH' | 'HYPERSPACE', run: () => void) => () => machine.transitionTo(state) && run();
  const arrive = (withFlash: boolean) => machine.transitionTo('MUSEUM') && onArrive(withFlash);
  const hyperspace = hyperspaceStep(machine, () => arrive(true));
  const glitch = glitchStep(machine, go('HYPERSPACE', hyperspace));
  const desktop = desktopStep(machine, go('GLITCH', glitch));
  const login = loginStep(machine, go('DESKTOP', desktop));
  byId('btn-skip').addEventListener('click', () => arrive(true));
  const start = () => {
    byId('btn-skip').style.display = '';
    machine.transitionTo('LOGIN');
    void login();
  };
  const credits = creditsStep(machine, start);
  return {
    machine,
    start,
    playCredits() {
      if (machine.transitionTo('CREDITS')) credits();
    }
  };
}
