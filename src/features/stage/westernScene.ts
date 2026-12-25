import * as THREE from 'three';
import { useDuelStore } from '@/features/duel/stores/useDuelStore';
import { useHordeStore, type HordeEnemy } from '@/features/horde/stores/useHordeStore';
import { Atmosphere } from './atmosphere';
import { audio } from './audio';
import { Effects } from './effects';
import { enemyLabels } from './enemyLabels';
import { Pipeline } from './postprocessing';
import { createTown } from './town';
import { OUTFIT_COUNT, VoxelCowboy } from './voxelCowboy';

export type GameMode = 'DUEL' | 'HORDE';

type DuelState = ReturnType<typeof useDuelStore.getState>;
type HordeState = ReturnType<typeof useHordeStore.getState>;

const DUEL_X = 4.1;
const HORDE_PLAYER = new THREE.Vector3(-5.6, 0, -0.5);
const LANES = [-2.5, -0.4, 1.7];
/** Hour of the day by duel round: the match starts in the afternoon and is settled by lamplight. */
const ROUND_HOUR = [0.05, 0.32, 0.55, 0.78, 1];
const MENU_HOUR = 0.38;
const HORDE_NIGHT_SCORE = 3500;

/** The store's track runs from 95 (right edge) to 16 (the player). */
const trackToWorld = (x: number) => THREE.MathUtils.mapLinear(x, 16, 95, HORDE_PLAYER.x + 1.1, 7.4);

interface Outlaw {
  figure: VoxelCowboy;
  enemy: HordeEnemy;
  /** Seconds since it fell or got through; null while it is still coming. */
  goneFor: number | null;
  killed: boolean;
}

export class WesternScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(36, 1, 0.1, 700);
  private readonly atmosphere: Atmosphere;
  private readonly town = createTown();
  private readonly effects: Effects;
  private readonly pipeline: Pipeline;
  private readonly player = new VoxelCowboy('blue');
  private readonly rival = new VoxelCowboy('red');
  private readonly outlaws = new Map<string, Outlaw>();
  private readonly unsubscribe: (() => void)[] = [];
  private readonly observer: ResizeObserver;
  private readonly calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  private mode: GameMode = 'DUEL';
  private running = true;
  private last = performance.now();
  private time = 0;
  private hour = MENU_HOUR;
  private shake = 0;
  private hurt = 0;
  private slowMotion = 0;
  private tension = 0;
  private smokeClock = 0;
  private hawkClock = 9;
  private outfit = 0;
  private focus = 0;
  private readonly eye = new THREE.Vector3(0, 2.6, 15);
  private readonly look = new THREE.Vector3(0, 1, 0);
  private readonly sunOnScreen = new THREE.Vector3();
  private readonly scratch = new THREE.Vector3();

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly host: HTMLElement
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.atmosphere = new Atmosphere(this.scene);
    this.effects = new Effects(this.scene);
    this.scene.add(this.town.root, this.player.root, this.rival.root);
    this.pipeline = new Pipeline(this.renderer, this.scene, this.camera, this.atmosphere.key);
    this.setMode('DUEL');

    this.unsubscribe.push(
      useDuelStore.subscribe((state, previous) => this.mode === 'DUEL' && this.onDuel(state, previous)),
      useHordeStore.subscribe((state, previous) => this.mode === 'HORDE' && this.onHorde(state, previous))
    );
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(host);
    this.resize();
    this.renderer.setAnimationLoop(this.frame);
  }

  setMode(mode: GameMode) {
    this.mode = mode;
    this.slowMotion = 0;
    for (const outlaw of this.outlaws.values()) outlaw.figure.dispose();
    this.outlaws.clear();
    this.rival.root.visible = mode === 'DUEL';
    this.player.root.position.set(mode === 'DUEL' ? -DUEL_X : HORDE_PLAYER.x, 0, mode === 'DUEL' ? 0 : HORDE_PLAYER.z);
    this.player.root.rotation.y = -0.38;
    this.rival.root.position.set(DUEL_X, 0, 0);
    this.rival.root.rotation.y = Math.PI + 0.38;
    this.player.play('idle');
    this.rival.play('idle');
    if (mode === 'DUEL') this.poseDuel(useDuelStore.getState());
    else if (useHordeStore.getState().playerHp === 0) this.player.play('die');
  }

  dispose() {
    this.running = false;
    this.renderer.setAnimationLoop(null);
    this.observer.disconnect();
    this.unsubscribe.forEach((stop) => stop());
    this.pipeline.dispose();
    this.scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh || object instanceof THREE.Points)) return;
      object.geometry.dispose();
      for (const material of [object.material].flat() as THREE.Material[]) {
        for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose();
        material.dispose();
      }
    });
    this.renderer.dispose();
  }

  // --- what happens in the duel --------------------------------------------------

  private poseDuel({ phase, playerHp, opponentHp }: DuelState) {
    this.player.play(playerHp === 0 ? 'die' : phase === 'DRAW' ? 'draw' : 'idle');
    this.rival.play(opponentHp === 0 ? 'die' : phase === 'DRAW' ? 'draw' : 'idle');
  }

  private onDuel(state: DuelState, previous: DuelState) {
    if (state.phase === 'STANDOFF' && state.countdown !== previous.countdown && state.countdown !== null) {
      audio.play('bell', { rate: 0.62, gain: 0.85 });
    }
    if (state.phase === previous.phase) return;

    if (state.phase === 'STANDOFF') {
      this.slowMotion = 0;
      this.poseDuel(state);
    } else if (state.phase === 'DRAW') {
      this.poseDuel(state);
      audio.play('cock', { pan: -0.4 });
      audio.play('cock', { pan: 0.5, gain: 0.5, rate: 0.9, delay: 0.06 });
      for (const figure of [this.player, this.rival]) this.effects.dust(figure.root.position, 7, 0.9);
    } else if (previous.phase === 'DRAW') {
      const won = state.lastRoundWinner === 'PLAYER';
      const [shooter, target] = won ? [this.player, this.rival] : [this.rival, this.player];
      const fatal = (won ? state.opponentHp : state.playerHp) === 0;
      this.shoot(shooter, target.root.position, won);
      if (fatal) {
        this.slowMotion = this.calm ? 0 : 1;
        this.fell(target, won ? 0.5 : -0.5);
      } else {
        target.hit();
      }
      if (!won) this.hurt = 1;
      if (state.phase === 'GAME_OVER') audio.play(state.winner === 'PLAYER' ? 'win' : 'lose', { delay: 0.9, gain: 0.7 });
    }
  }

  // --- what happens in the horde ---------------------------------------------------

  private onHorde(state: HordeState, previous: HordeState) {
    if (state.isPlaying && !previous.isPlaying) {
      for (const outlaw of this.outlaws.values()) outlaw.figure.dispose();
      this.outlaws.clear();
      this.player.play('idle');
      audio.play('bell', { rate: 0.62, gain: 0.85 });
    }
    if (state.enemies !== previous.enemies) {
      const present = new Set(state.enemies.map((e) => e.id));
      for (const enemy of state.enemies) {
        const known = this.outlaws.get(enemy.id);
        if (known) known.enemy = enemy;
        else this.addOutlaw(enemy);
      }
      for (const [id, outlaw] of this.outlaws) {
        if (present.has(id) || outlaw.goneFor !== null) continue;
        outlaw.goneFor = 0;
        outlaw.killed = id === state.lastEliminatedId;
        if (outlaw.killed) {
          this.shoot(this.player, outlaw.figure.root.position, true);
          this.fell(outlaw.figure, outlaw.figure.root.position.x / 8);
        } else {
          this.shoot(outlaw.figure, this.player.root.position, false);
          this.player.hit();
          this.hurt = 1;
        }
      }
    }
    if (previous.isShooting && !state.isShooting && state.playerHp > 0) this.player.play('idle');
    if (state.isGameOver && !previous.isGameOver) {
      this.fell(this.player, -0.6);
      audio.play('lose', { delay: 0.8, gain: 0.7 });
    }
  }

  private addOutlaw(enemy: HordeEnemy) {
    this.outfit = (this.outfit + 1) % OUTFIT_COUNT;
    const figure = new VoxelCowboy('red', this.outfit);
    figure.root.rotation.y = Math.PI + 0.3;
    figure.root.position.set(trackToWorld(enemy.x), 0, LANES[enemy.lane] ?? LANES[1]);
    figure.play('walk');
    figure.onStep = () => {
      this.effects.dust(figure.root.position, 2, 0.45);
      audio.play('step', { gain: 0.16, rate: 0.85 + Math.random() * 0.3, pan: figure.root.position.x / 8 });
    };
    this.scene.add(figure.root);
    this.outlaws.set(enemy.id, { figure, enemy, goneFor: null, killed: false });
  }

  // --- gunplay -----------------------------------------------------------------------

  private shoot(shooter: VoxelCowboy, target: THREE.Vector3, byPlayer: boolean) {
    const from = shooter.muzzle(new THREE.Vector3());
    const to = target.clone().add(new THREE.Vector3(0, 0.95, 0));
    shooter.play('shoot');
    this.effects.gunshot(from, to);
    this.town.startle();
    this.shake = 1;
    audio.play(byPlayer ? 'shot' : 'enemyshot', { gain: 0.9, rate: 0.94 + Math.random() * 0.12, pan: from.x / 8 });
    if (Math.random() < 0.3) audio.play('ricochet', { gain: 0.28, delay: 0.12, pan: to.x / 7 });
  }

  private fell(figure: VoxelCowboy, pan: number) {
    figure.play('die');
    audio.play('fall', { delay: 0.3, gain: 0.8, pan });
    this.effects.dust(figure.root.position, 14, 1.3);
  }

  // --- every frame ---------------------------------------------------------------------

  private resize() {
    const width = Math.max(1, this.host.clientWidth);
    const height = Math.max(1, this.host.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.pipeline.resize(width, height);
  }

  private readonly frame = () => {
    if (!this.running) return;
    const now = performance.now();
    const realDt = (now - this.last) / 1000;
    this.last = now;
    this.pipeline.measure(realDt);
    const step = Math.min(realDt, 0.1);

    this.slowMotion = Math.max(0, this.slowMotion - step / 1.6);
    const dt = step * (this.slowMotion > 0 ? 0.3 : 1);
    this.time += dt;
    const time = this.time;
    const wind = 0.35 + Math.sin(time * 0.23) * 0.3 + Math.max(0, Math.sin(time * 0.61 + 1)) * 0.35;

    this.updateHour(step);
    this.atmosphere.update(dt, time, this.hour, wind);
    this.town.setLampGlow(this.atmosphere.lamps.value, time);
    this.town.update(dt, time, wind);
    audio.setNight(this.atmosphere.night.value);

    this.player.update(dt);
    this.rival.update(dt);
    this.updateOutlaws(dt);
    this.updateSurroundings(dt);
    this.effects.update(dt, time, wind, 1 - this.atmosphere.night.value);
    this.updateCamera(step);
    this.placeLabels();

    this.hurt = Math.max(0, this.hurt - step * 1.6);
    this.sunOnScreen.copy(this.atmosphere.disc).multiplyScalar(200).add(this.camera.position);
    const inFront = this.scratch.copy(this.sunOnScreen).sub(this.camera.position).dot(this.camera.getWorldDirection(new THREE.Vector3())) > 0;
    this.sunOnScreen.project(this.camera);
    this.sunOnScreen.set(this.sunOnScreen.x / 2 + 0.5, this.sunOnScreen.y / 2 + 0.5, inFront ? this.atmosphere.sunVisible : 0);
    this.pipeline.render({
      sun: this.sunOnScreen,
      shaftColor: this.atmosphere.key.color,
      night: this.atmosphere.night.value,
      hurt: this.hurt * this.hurt,
    });
  };

  private updateHour(step: number) {
    let goal = MENU_HOUR;
    if (this.mode === 'DUEL') {
      const { phase, round } = useDuelStore.getState();
      if (phase !== 'IDLE') goal = ROUND_HOUR[Math.min(round, ROUND_HOUR.length) - 1];
    } else {
      const { isPlaying, isGameOver, score } = useHordeStore.getState();
      if (isPlaying || isGameOver) goal = Math.min(1, 0.05 + (score / HORDE_NIGHT_SCORE) * 0.95);
    }
    this.hour += (goal - this.hour) * (1 - Math.exp(-step * 0.75));
  }

  private updateOutlaws(dt: number) {
    for (const [id, outlaw] of this.outlaws) {
      const { figure, enemy } = outlaw;
      if (outlaw.goneFor === null) {
        const x = trackToWorld(enemy.x);
        figure.root.position.x = x;
        figure.update(dt, useHordeStore.getState().isPlaying ? enemy.speed * 0.17 : -0.8);
        continue;
      }
      outlaw.goneFor += dt;
      figure.update(dt);
      if (outlaw.killed) {
        // the fallen lie a moment, then the sand takes them
        if (outlaw.goneFor > 1.7) figure.root.position.y -= dt * 0.7;
      } else if (outlaw.goneFor > 0.45) {
        this.effects.dust(figure.root.position, 16, 1.3);
      }
      if (outlaw.goneFor > (outlaw.killed ? 2.9 : 0.45)) {
        figure.dispose();
        this.outlaws.delete(id);
      }
    }
  }

  private updateSurroundings(dt: number) {
    this.smokeClock -= dt;
    if (this.smokeClock < 0) {
      this.smokeClock = 0.34;
      this.effects.smoke(this.scratch.set(-5.02, 8.1, -8.8));
      this.effects.smoke(this.scratch.set(8.07, 7.9, -8.8));
    }
    this.hawkClock -= dt;
    if (this.hawkClock < 0) {
      this.hawkClock = 22 + Math.random() * 25;
      if (this.atmosphere.night.value < 0.4) audio.play('hawk', { gain: 0.16, pan: Math.random() - 0.5, rate: 0.95 + Math.random() * 0.1 });
    }
  }

  private updateCamera(step: number) {
    const { phase, opponentHp, playerHp } = useDuelStore.getState();
    const duel = this.mode === 'DUEL';
    const tense = duel && (phase === 'STANDOFF' || phase === 'DRAW');
    this.tension += ((tense ? 1 : 0) - this.tension) * (1 - Math.exp(-step * (phase === 'DRAW' ? 9 : 1.1)));
    const settled = duel && phase === 'GAME_OVER' && (opponentHp === 0 || playerHp === 0);
    const lean = settled ? (opponentHp === 0 ? 1 : -1) : 0;
    this.focus += (lean - this.focus) * (1 - Math.exp(-step * 1.5));

    // narrow windows step back until everyone fits
    const reach = duel ? 6.4 - this.tension * 0.45 - Math.abs(this.focus) * 0.7 : 7.7;
    const halfHeight = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const distance = Math.max(reach / (halfHeight * this.camera.aspect), duel ? 13.2 - this.tension * 1.4 : 14);
    const drift = this.calm ? 0 : 1;
    const goalX = Math.sin(this.time * 0.16) * 0.7 * drift * (1 - this.tension * 0.6) + this.focus * 1.1;
    const goalY = (duel ? 2.15 : 3.5) + Math.sin(this.time * 0.21) * 0.12 * drift - this.tension * 0.5;
    const ease = 1 - Math.exp(-step * 2.4);
    this.eye.x += (goalX - this.eye.x) * ease;
    this.eye.y += (goalY - this.eye.y) * ease;
    this.eye.z += (distance - this.eye.z) * ease;
    this.look.x += (this.focus * 0.9 - this.look.x) * ease;
    // the closing panel covers the lower half, so the fallen are framed higher
    this.look.y += ((duel ? (settled ? 0.55 : 1.75) : 1.35) - this.look.y) * ease;

    this.shake = Math.max(0, this.shake - step * 3.2);
    const jolt = this.calm ? 0 : this.shake * this.shake * 0.13;
    this.camera.position.set(
      this.eye.x + Math.sin(this.time * 71) * jolt,
      this.eye.y + Math.cos(this.time * 83) * jolt,
      this.eye.z - jolt * 1.4
    );
    this.camera.lookAt(this.look);
    this.camera.updateMatrixWorld();
  }

  private placeLabels() {
    if (this.mode !== 'HORDE') return;
    const { clientWidth, clientHeight } = this.host;
    const labels: { element: HTMLElement; width: number; height: number; x: number; y: number }[] = [];
    for (const [id, element] of enemyLabels) {
      const outlaw = this.outlaws.get(id);
      if (!outlaw) continue;
      this.scratch.copy(outlaw.figure.root.position).setY(2.02).project(this.camera);
      const width = element.offsetWidth + 10;
      const x = (this.scratch.x / 2 + 0.5) * clientWidth;
      labels.push({
        element,
        width,
        height: element.offsetHeight + 7,
        x: THREE.MathUtils.clamp(x, width / 2, clientWidth - width / 2),
        y: (0.5 - this.scratch.y / 2) * clientHeight,
      });
    }
    // Every word has to stay readable: whoever is nearest keeps its place and the rest stack above.
    labels.sort((a, b) => b.y - a.y);
    labels.forEach((label, i) => {
      for (const other of labels.slice(0, i).sort((a, b) => b.y - a.y)) {
        const overlaps =
          Math.abs(label.x - other.x) < (label.width + other.width) / 2 && Math.abs(label.y - other.y) < label.height;
        if (overlaps) label.y = other.y - label.height;
      }
      label.element.style.transform = `translate(${label.x.toFixed(1)}px, ${label.y.toFixed(1)}px) translate(-50%, -100%)`;
      label.element.style.visibility = 'visible';
    });
  }
}
