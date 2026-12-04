import * as THREE from 'three';
import { stopPose } from './core/camera';
import { progressPercent } from './core/assetManifest';
import { planMuseum } from './core/layout';
import { buildMuseum, type MuseumDb } from './core/museumData';
import { menuTree } from './core/navigation';
import db from './data/Base_de_donne.json';
import { loadMuseumAssets, type MuseumAssets } from './render/assets';
import { createAutoExposure } from './render/autoExposure';
import { buildMuseumScene } from './render/museum';
import { createStage } from './render/stage';
import { byId, flash, prefersReducedMotion, showScreen } from './ui/dom';
import { createEscMenu } from './ui/escMenu';
import { createFreeControls } from './ui/freeControls';
import { createHud } from './ui/hud';
import { createIntro } from './ui/intro';
import { pageReady, revealApp } from './ui/pageReady';
import { createPreloader } from './ui/preloader';
import { createVisit, type Visit } from './ui/visit';
import './styles/variables.css';
import './styles/base.css';
import './styles/login.css';
import './styles/desktop.css';
import './styles/ai-window.css';
import './styles/hyperspace.css';
import './styles/museum.css';

const museumDb = db as MuseumDb;
const rooms = buildMuseum(museumDb);
const plan = planMuseum(rooms);
const stage = createStage(byId('scene'));
const hud = createHud();
const preloader = createPreloader();
const controls = createFreeControls(stage.renderer.domElement);
const menu = createEscMenu(menuTree(rooms, plan));
const exposure = createAutoExposure(stage);
const timer = new THREE.Timer();
timer.connect(document);
let visit: Visit | null = null;
/** Horloge de la visite : figée tant que le menu Échap est ouvert (pause). */
let visitClock = 0;

/** Laisse le navigateur peindre la barre de progression avant un calcul lourd (sans bloquer un onglet en arrière-plan). */
const nextFrame = (): Promise<void> =>
  new Promise((resolve) => {
    requestAnimationFrame(() => resolve());
    setTimeout(resolve, 80);
  });

/** Construit la scène unique (4 salles + rue + façade) puis précompile tous les shaders. */
async function buildScene(assets: MuseumAssets): Promise<Visit> {
  const museum = buildMuseumScene(rooms, plan, assets, stage.environmentFrom(assets.environment));
  stage.scene.add(museum.group);
  performance.mark('musee:built');
  const pose = stopPose(plan.stops[0]);
  stage.camera.position.set(pose.eye.x, pose.eye.y, pose.eye.z);
  stage.camera.lookAt(pose.look.x, pose.look.y, pose.look.z);
  museum.revealForCompile(true);
  await stage.renderer.compileAsync(stage.scene, stage.camera);
  museum.revealForCompile(false);
  return createVisit({ stage, museum, rooms, plan, db: museumDb, hud, controls, reducedMotion: prefersReducedMotion(), onFinished: restartExperience });
}

/** Arrivée devant le musée : la scène 3D (déjà compilée) prend le relais de l'intro, sans chargement. */
function enterMuseum(withFlash: boolean): void {
  if (withFlash) flash();
  byId('btn-skip').style.display = 'none';
  document.body.classList.remove('glitch-mode');
  showScreen(null);
  exposure.reset();
  visit?.enter(visitClock);
}

/** Le portail ramène en 2046 : générique de l'équipe, puis retour à l'écran de connexion. */
function restartExperience(): void {
  menu.close();
  flash(250);
  hud.show(false);
  byId('warp-veil').style.opacity = '0';
  intro.playCredits();
}

const intro = createIntro(enterMuseum);

function frame(timestamp: number): void {
  requestAnimationFrame(frame);
  timer.update(timestamp);
  const dt = Math.min(timer.getDelta(), 0.05);
  if (!visit?.isActive()) return;
  const step = menu.isOpen() ? 0 : dt;
  visitClock += step;
  visit.frame(step, visitClock);
  exposure.update(step);
  stage.composer.render();
}

function openMenu(v: Visit): void {
  if (!v.isActive() || !v.isUnlocked()) return;
  const here = v.location();
  menu.setCurrent(here.roomIndex, here.stopIndex);
  menu.setMode(v.getMode());
  menu.open();
}

/** Menu Échap : touche, clic sur l'indicateur, ou souris libérée par Échap en visite libre. */
function wireMenu(v: Visit): void {
  menu.setMode(v.getMode());
  menu.onOpenChange((open) => v.setPaused(open));
  menu.onModeToggle(() => {
    v.toggle();
    menu.setMode(v.getMode());
  });
  menu.onRoom((roomIndex) => {
    menu.close();
    v.teleportRoom(roomIndex);
  });
  menu.onEntry((stopIndex) => {
    menu.close();
    v.teleportStop(stopIndex);
  });
  hud.onMenu(() => (menu.isOpen() ? menu.close() : openMenu(v)));
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !v.isActive()) return;
    e.preventDefault();
    if (menu.isOpen()) menu.toggle();
    else if (!controls.isLocked()) openMenu(v);
  });
  controls.onLockChange((locked, byUser) => {
    hud.setLocked(locked);
    if (byUser) openMenu(v);
  });
}

function wireInputs(v: Visit): void {
  controls.onInteract(() => v.interact());
  wireMenu(v);
}

function exposeDevTools(v: Visit): void {
  if (!import.meta.env.DEV) return;
  // Outils de recette : sauter à un arrêt, changer de mode, lire l'état.
  Object.assign(window, { __museum: { stage, plan, rooms, visit: v, enterMuseum, exposure } });
}

/** Préchargement (THREE.LoadingManager) → construction → écran de connexion, uniquement après onLoad. */
async function boot(): Promise<void> {
  void pageReady().then(revealApp);
  const assets = await loadMuseumAssets(rooms, (loaded, total, url) => preloader.setProgress(progressPercent(loaded, total, false), url));
  performance.mark('musee:assets');
  preloader.setProgress(99, 'Compilation des shaders…');
  await nextFrame();
  visit = await buildScene(assets);
  performance.mark('musee:compiled');
  wireInputs(visit);
  exposeDevTools(visit);
  preloader.setProgress(100, 'Archives synchronisées');
  await pageReady();
  preloader.done();
  intro.start();
  requestAnimationFrame(frame);
}

boot().catch((error: unknown) => {
  console.error(error);
  preloader.fail(error instanceof Error ? error.message : String(error));
});
