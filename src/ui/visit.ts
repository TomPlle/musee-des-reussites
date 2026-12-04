import * as THREE from 'three';
import { buildTourPaths, openingPose, stopPose, walkPose, walkTimes, warpPose, type Pose } from '../core/camera';
import { buildWalkArea, type WalkArea } from '../core/collision';
import { doorOpenness, doorReducer, entrancePassable, exteriorVisible, initialDoors, type DoorState } from '../core/doors';
import { inputFromKeys, lookFrom, lookTarget, turn, walk, type FreeState } from '../core/freeWalk';
import { EYE_HEIGHT, exhibitKeyOf, roomIndexAt, type MuseumPlan, type Stop } from '../core/layout';
import type { MuseumDb, RoomModel } from '../core/museumData';
import { firstStopOfRoom, followPose, navigationUnlocked, previousStop, roomEntryPose, teleportTour } from '../core/navigation';
import { pathLength, planPath } from '../core/path';
import { nearestTarget, promptFor, targetsFromPlan, type Target } from '../core/proximity';
import { groundHeightAt } from '../core/streetLayout';
import { OUTSIDE_THEME, themeFor } from '../core/themes';
import {
  buttonLabel,
  captionFor,
  counterLabel,
  DOOR_OPEN_DURATION,
  dwellProgress,
  FREE_START,
  hintFor,
  initialTour,
  nearestStopIndex,
  tourReducer,
  walkDuration,
  walkProgress,
  WARP_DURATION,
  type TourContext,
  type TourEvent,
  type TourState
} from '../core/tour';
import { damp, vec3, type Vec3 } from '../core/vec';
import { activateHolo, guidedHolo, initialHolo, toggleMode, type HoloState, type VisitMode } from '../core/visitMode';
import type { MuseumView } from '../render/museum';
import type { Stage } from '../render/stage';
import { byId } from './dom';
import type { FreeControls } from './freeControls';
import type { Hud } from './hud';

export interface VisitDeps {
  readonly stage: Stage;
  readonly museum: MuseumView;
  readonly rooms: readonly RoomModel[];
  readonly plan: MuseumPlan;
  readonly db: MuseumDb;
  readonly hud: Hud;
  readonly controls: FreeControls;
  readonly reducedMotion: boolean;
  /** Le portail a été traversé : retour au début de l'expérience. */
  readonly onFinished: () => void;
}

interface Resume {
  readonly path: Vec3[];
  readonly time: number;
  readonly look: Vec3;
}

/** Contrôleur de la visite : visite guidée sur rails ou libre (ZQSD), portes, hologrammes. */
export function createVisit(d: VisitDeps) {
  const { stage, plan, rooms, hud, controls } = d;
  const paths = buildTourPaths(plan);
  const times = walkTimes(paths);
  const targets = targetsFromPlan(plan);
  const lastIndex = plan.stops.length - 1;
  let resume: Resume | null = null;
  const ctx: TourContext = { stopCount: plan.stops.length, walkTime: (from, to) => (from === FREE_START && resume ? resume.time : times[to]) };

  let mode: VisitMode = 'guided';
  let tour: TourState = initialTour();
  let doors: DoorState = initialDoors;
  let holo: HoloState = initialHolo;
  let free: FreeState = { x: 0, z: plan.stops[0].eye.z, yaw: 0, pitch: 0 };
  let eyeY = plan.stops[0].eye.y;
  let area: WalkArea = buildWalkArea(plan, false);
  let areaOpen = false;
  let warpFrom: Vec3 | null = null;
  let lastLook: Vec3 = plan.stops[0].look;
  let currentRoom = -2;
  let active = false;
  let paused = false;
  /** Menu Échap et visite libre : disponibles une fois arrivé devant l'iPhone. */
  let unlocked = false;
  /** Pose lissée de la caméra (null : prochaine pose reprise telle quelle, après un saut). */
  let camPose: Pose | null = null;
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  const bg = new THREE.Color();

  // ---------- Visite guidée ----------
  function resumeStop(stop: Stop, r: Resume): Stop {
    return { ...stop, eye: r.path[0], look: r.look };
  }

  function walkingPose(state: TourState, now: number): Pose {
    const stop = plan.stops[state.index];
    if (state.from === FREE_START && resume) return walkPose(resume.path, resumeStop(stop, resume), stop, walkProgress(state, now, resume.time), resume.time, !d.reducedMotion);
    const from = state.from === 0 && state.index === 1 ? { ...plan.stops[0], eye: openingPose(plan.stops[0], 1).eye } : plan.stops[state.from];
    const path = [from.eye, ...paths[state.index].slice(1)];
    return walkPose(path, from, stop, walkProgress(state, now, times[state.index]), times[state.index], !d.reducedMotion);
  }

  function poseFor(state: TourState, now: number): Pose {
    const stop = plan.stops[state.index];
    if (state.phase === 'opening') return openingPose(stop, (now - state.since) / DOOR_OPEN_DURATION);
    if (state.phase === 'warping' || state.phase === 'finished') return warpPose({ ...stop, eye: warpFrom ?? stop.eye }, plan, (now - state.since) / WARP_DURATION);
    if (state.phase !== 'walking') return stopPose(stop);
    return walkingPose(state, now);
  }

  function refreshStopHud(): void {
    const stop = plan.stops[tour.index];
    hud.showStop(captionFor(stop, rooms, d.db.museum.title), counterLabel(stop, rooms), buttonLabel(plan, tour.index), hintFor(stop.kind));
    hud.setPrevEnabled(previousStop(tour) !== null);
  }

  /** Lissage par amortissement (deltaTime) : supprime les à-coups sans retarder les sauts de téléportation. */
  function applyPose(target: Pose, dt: number, rate: number): Pose {
    camPose = followPose(camPose, target, dt, rate);
    stage.camera.position.set(camPose.eye.x, camPose.eye.y, camPose.eye.z);
    stage.camera.lookAt(camPose.look.x, camPose.look.y, camPose.look.z);
    lastLook = camPose.look;
    return camPose;
  }

  function unlockIfArrived(): void {
    if (unlocked || !navigationUnlocked(tour, unlocked)) return;
    unlocked = true;
    hud.setUnlocked(true);
    hud.toast('Menu [Échap] et visite libre (ZQSD) désormais disponibles', 4200);
  }

  function onPhaseChange(prev: TourState, now: number): void {
    if (tour.phase === 'viewing') refreshStopHud();
    unlockIfArrived();
    hud.setWalking(tour.phase !== 'viewing');
    if (tour.phase === 'opening') doors = doorReducer(doors, { type: 'open', now });
    if (tour.phase === 'warping') hud.show(false);
    if (tour.phase === 'finished' && prev.phase !== 'finished') {
      active = false;
      d.onFinished();
    }
  }

  function dispatch(event: TourEvent): void {
    const prev = tour;
    tour = tourReducer(tour, event, ctx);
    if (tour.phase !== prev.phase || tour.index !== prev.index) onPhaseChange(prev, event.now);
  }

  function guidedFrame(dt: number, now: number): void {
    dispatch({ type: 'tick', now });
    const stop = plan.stops[tour.index];
    if (stop.kind === 'exhibit' || stop.kind === 'centerpiece') hud.setProgress(dwellProgress(tour, now));
    mouse.sx += (mouse.x - mouse.sx) * damp(3, dt);
    mouse.sy += (mouse.y - mouse.sy) * damp(3, dt);
    applyPose(poseFor(tour, now), dt, 14);
    stage.camera.rotateY(-mouse.sx * 0.07);
    stage.camera.rotateX(-mouse.sy * 0.045);
  }

  function guidedActiveExhibit(now: number): string | null {
    const stop = plan.stops[tour.index];
    const key = stop.kind === 'exhibit' ? exhibitKeyOf(stop.roomIndex, stop.exhibitIndex) : null;
    return guidedHolo(key, dwellProgress(tour, now)).active;
  }

  // ---------- Visite libre ----------
  function currentTarget(): Target | null {
    return nearestTarget(free.x, free.z, free.yaw, targets);
  }

  function freeFrame(dt: number): void {
    const m = controls.takeMouse();
    free = turn(free, m.dx, m.dy);
    if (entrancePassable(doors) !== areaOpen) {
      areaOpen = entrancePassable(doors);
      area = buildWalkArea(plan, areaOpen);
    }
    free = walk(free, inputFromKeys(controls.pressed), dt, area);
    eyeY += (groundHeightAt(free.x, free.z) + EYE_HEIGHT - eyeY) * damp(10, dt);
    applyPose({ eye: vec3(free.x, eyeY, free.z), look: lookTarget(free, eyeY) }, dt, 22);
    const target = currentTarget();
    hud.setPrompt(target ? promptFor(target, doors.phase !== 'closed', holo.active) : null);
  }

  function showExhibitCaption(key: string): void {
    const stop = plan.stops.find((s) => s.kind === 'exhibit' && exhibitKeyOf(s.roomIndex, s.exhibitIndex) === key);
    if (!stop) return;
    hud.showStop(captionFor(stop, rooms, d.db.museum.title), `Visite libre · ${counterLabel(stop, rooms)}`, '', null);
    hud.setCaptionVisible(true);
  }

  function startWarp(now: number): void {
    warpFrom = vec3(stage.camera.position.x, stage.camera.position.y, stage.camera.position.z);
    setMode('guided');
    const prev = tour;
    tour = { index: lastIndex, phase: 'warping', since: now, from: lastIndex, doorOpen: true };
    onPhaseChange(prev, now);
  }

  function interact(now: number): void {
    const target = currentTarget();
    if (!target || mode !== 'free') return;
    if (target.kind === 'door') doors = doorReducer(doors, { type: 'open', now });
    if (target.kind === 'portal') startWarp(now);
    if (target.kind === 'exhibit') {
      holo = activateHolo(holo, target.key);
      showExhibitCaption(target.key);
    }
  }

  // ---------- Bascule de mode ----------
  function enterFree(now: number): void {
    const eye = stage.camera.position;
    free = { x: eye.x, z: eye.z, ...lookFrom(vec3(eye.x, eye.y, eye.z), lastLook) };
    eyeY = eye.y;
    holo = { active: guidedActiveExhibit(now) };
    hud.setWalking(false);
    hud.setCaptionVisible(holo.active !== null);
    if (holo.active) showExhibitCaption(holo.active);
  }

  function enterGuided(now: number): void {
    hud.setPrompt(null);
    const index = nearestStopIndex(plan.stops, free.x, free.z, free.z > 0);
    tour = { ...tour, doorOpen: doors.phase !== 'closed' };
    walkTo(vec3(free.x, eyeY, free.z), lookTarget(free, eyeY), index, now);
    hud.setCaptionVisible(false);
  }

  function setMode(next: VisitMode): void {
    mode = next;
    hud.setMode(mode);
    controls.setEnabled(mode === 'free' && !paused);
  }

  function toggle(now: number): void {
    if (!active || !unlocked || tour.phase === 'warping' || tour.phase === 'finished') return;
    setMode(toggleMode(mode));
    if (mode === 'free') enterFree(now);
    else enterGuided(now);
  }

  // ---------- Menu Échap : pause, téléportation, œuvre précédente ----------
  const canTeleport = (): boolean => active && unlocked && tour.phase !== 'warping' && tour.phase !== 'finished';

  function setPaused(value: boolean): void {
    paused = value;
    hud.setPaused(value);
    controls.setEnabled(mode === 'free' && !value);
  }

  /** Arrivée hors de la rue : les portes sont déjà refermées, l'invite et le cartel repartent de zéro. */
  function landInside(now: number): void {
    doors = doorReducer(doors, { type: 'seal', now });
    camPose = null;
    resume = null;
    hud.setPrompt(null);
  }

  function placeFree(eye: Vec3, look: Vec3): void {
    free = { x: eye.x, z: eye.z, ...lookFrom(eye, look) };
    eyeY = eye.y;
  }

  /** Face à une œuvre (ou la Toyota, ou le portail). */
  function teleportStop(index: number, now: number): void {
    if (!canTeleport()) return;
    landInside(now);
    const stop = plan.stops[index];
    const prev = tour;
    tour = teleportTour(index, now);
    if (mode === 'free') {
      placeFree(stop.eye, stop.look);
      hud.setCaptionVisible(false);
      return;
    }
    onPhaseChange(prev, now);
  }

  /** Au seuil d'une salle ; la visite guidée reprend vers sa première œuvre. */
  function teleportRoom(roomIndex: number, now: number): void {
    if (!canTeleport()) return;
    landInside(now);
    const pose = roomEntryPose(plan, roomIndex);
    if (mode === 'free') {
      tour = teleportTour(firstStopOfRoom(plan, roomIndex), now);
      placeFree(pose.eye, pose.look);
      hud.setCaptionVisible(false);
      return;
    }
    walkTo(pose.eye, pose.look, firstStopOfRoom(plan, roomIndex), now);
  }

  /** Marche hors parcours (reprise, retour en arrière, entrée de salle) jusqu'à l'arrêt index. */
  function walkTo(start: Vec3, look: Vec3, index: number, now: number): void {
    const path = planPath(start, plan.stops[index].eye, plan.doorwayZs, plan.obstacles);
    resume = { path, time: walkDuration(pathLength(path)), look };
    dispatch({ type: 'resume', now, index });
  }

  function previous(now: number): void {
    const index = previousStop(tour);
    if (mode !== 'guided' || !active || index === null) return;
    const here = plan.stops[tour.index];
    walkTo(here.eye, here.look, index, now);
  }

  // ---------- Ambiance, portes, rendu ----------
  function updateRoomAmbience(dt: number): void {
    const index = roomIndexAt(plan, stage.camera.position.z);
    const theme = index < 0 ? OUTSIDE_THEME : themeFor(index);
    const background = stage.scene.background as THREE.Color;
    const fog = stage.scene.fog as THREE.FogExp2;
    background.lerp(bg.set(theme.background), damp(2, dt));
    fog.color.copy(background);
    fog.density += (theme.fogDensity - fog.density) * damp(2, dt);
    if (index === currentRoom) return;
    currentRoom = index;
    if (index < 0) hud.setRoom('Musée des Réussites', '2006 – 2046 · Rue du Musée, 3 décembre 2026');
    else hud.setRoom(`${rooms[index].name} · ${rooms[index].periodLabel}`, rooms[index].architecture);
  }

  function updateDoors(now: number): void {
    const before = doors.phase;
    doors = doorReducer(doors, { type: 'tick', now, visitorZ: stage.camera.position.z });
    if (before !== 'closing' && doors.phase === 'closing') hud.toast('Les portes monumentales se referment derrière vous…');
  }

  function frame(dt: number, now: number): void {
    if (mode === 'guided') guidedFrame(dt, now);
    else freeFrame(dt);
    updateDoors(now);
    updateRoomAmbience(dt);
    const stop = plan.stops[tour.index];
    const moved = d.museum.update({
      dt,
      time: d.reducedMotion ? 0 : now,
      activeExhibit: mode === 'guided' ? guidedActiveExhibit(now) : holo.active,
      doorOpenness: doorOpenness(doors, now),
      exteriorVisible: exteriorVisible(doors),
      roomIndex: roomIndexAt(plan, stage.camera.position.z),
      interiorVisible: doors.phase !== 'closed' || stage.camera.position.z < 0,
      toyotaFocus: mode === 'guided' && stop.kind === 'centerpiece' ? dwellProgress(tour, now) : 0,
      portalSurge: tour.phase === 'warping' ? (now - tour.since) / WARP_DURATION : 0
    });
    if (moved) stage.renderer.shadowMap.needsUpdate = true;
    byId('warp-veil').style.opacity = tour.phase === 'warping' ? String(Math.max(0, ((now - tour.since) / WARP_DURATION - 0.55) / 0.45)) : '0';
  }

  /** Arrivée devant le musée (fin de l'intro) : état initial, visite guidée. */
  function enter(now: number): void {
    tour = initialTour(now);
    doors = initialDoors;
    holo = initialHolo;
    warpFrom = null;
    resume = null;
    camPose = null;
    currentRoom = -2;
    unlocked = false;
    hud.setUnlocked(false);
    setMode('guided');
    hud.setPrompt(null);
    refreshStopHud();
    hud.setWalking(false);
    hud.show(true);
    active = true;
  }

  let clockNow = 0;
  hud.onNext(() => mode === 'guided' && active && dispatch({ type: 'next', now: clockNow }));
  hud.onPrev(() => previous(clockNow));
  window.addEventListener('pointermove', (e) => {
    if (d.reducedMotion) return;
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = (e.clientY / window.innerHeight) * 2 - 1;
  });

  return {
    enter,
    frame(dt: number, now: number) {
      clockNow = now;
      if (active) frame(dt, now);
    },
    isActive: () => active,
    /** Menu Échap et visite libre disponibles (arrivé devant l'iPhone). */
    isUnlocked: () => unlocked,
    toggle: () => toggle(clockNow),
    interact: () => interact(clockNow),
    setPaused,
    teleportStop: (index: number) => teleportStop(index, clockNow),
    teleportRoom: (roomIndex: number) => teleportRoom(roomIndex, clockNow),
    /** Salle et arrêt courants, pour le menu (arrêt null en visite libre). */
    location: () => ({ roomIndex: roomIndexAt(plan, stage.camera.position.z), stopIndex: mode === 'guided' && tour.index > 0 ? tour.index : null }),
    getMode: () => mode,
    debug: {
      getTour: () => tour,
      getDoors: () => doors,
      getMode: () => mode,
      getFree: () => free,
      setFree: (s: Partial<FreeState>) => (free = { ...free, ...s }),
      unlock: () => {
        unlocked = true;
        hud.setUnlocked(true);
      },
      dispatch,
      jump(index: number) {
        tour = { index, phase: 'viewing', since: clockNow, from: index, doorOpen: true };
        refreshStopHud();
        hud.setWalking(false);
      }
    }
  };
}

export type Visit = ReturnType<typeof createVisit>;
