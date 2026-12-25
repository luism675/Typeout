import * as THREE from 'three';
import { FINISHER } from '@/features/duel/finisher';
import { useDuelStore } from '@/features/duel/stores/useDuelStore';
import { getRival, useRivalStore } from '@/features/duel/stores/useRivalStore';
import { useHordeStore, type HordeEnemy } from '@/features/horde/stores/useHordeStore';
import { useLoadoutStore } from '@/features/loadout/useLoadoutStore';
import { getWeapon } from '@/features/loadout/weapons';
import { STAMINA } from '@/features/showdown/rules';
import { useShowdownStore, type Blow } from '@/features/showdown/useShowdownStore';
import { TIME_STOP_SECONDS } from '@/features/stand/stand';
import { getStand, STANDS } from '@/features/stand/stands';
import { Atmosphere } from './atmosphere';
import { audio } from './audio';
import { Effects } from './effects';
import { enemyLabels } from './enemyLabels';
import { MangaStage } from './mangaStage';
import { Pipeline } from './postprocessing';
import { Projectiles } from './projectiles';
import { createTown } from './town';
import { GANG_OUTFITS, VoxelCowboy } from './voxelCowboy';
import { createWeapon } from './voxelModels';

/** HOME is the menu, with the player and what they have equipped in the middle of the street. */
export type GameMode = 'HOME' | 'DUEL' | 'SHOWDOWN' | 'HORDE';

type DuelState = ReturnType<typeof useDuelStore.getState>;
type HordeState = ReturnType<typeof useHordeStore.getState>;
type ShowdownState = ReturnType<typeof useShowdownStore.getState>;

const DUEL_X = 4.1;
const HOME_PLAYER = new THREE.Vector3(0.3, 0, 1);
const HORDE_PLAYER = new THREE.Vector3(-5.6, 0, -0.5);
const LANES = [-2.5, -0.4, 1.7];
/** Hour of the day by duel round: the match starts in the afternoon and is settled by lamplight. */
const ROUND_HOUR = [0.05, 0.32, 0.55, 0.78, 1];
const MENU_HOUR = 0.38;
const HORDE_NIGHT_SCORE = 3500;
/** Seconds between the hits of an ability. */
const VOLLEY_GAP = 0.09;
/** How long the player's Stand stays out after its ultimate. */
const STAND_SECONDS = 1.8;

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
  private readonly manga: MangaStage;
  private readonly outlaws = new Map<string, Outlaw>();
  private readonly unsubscribe: (() => void)[] = [];
  private readonly observer: ResizeObserver;
  private readonly calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  private readonly projectiles = new Projectiles(this.scene);
  /** Hits of an ability still to land, and how long until the next. */
  private volley = { left: 0, clock: 0, byStand: false };
  private standLeaves = 0;

  private mode: GameMode = 'HOME';
  /** Whether the loadout is open, covering part of the view. */
  private aside = false;
  private running = true;
  private last = performance.now();
  private time = 0;
  private hour = MENU_HOUR;
  private shake = 0;
  private hurt = 0;
  private slowMotion = 0;
  /** The deciding shot as it plays out; `clock` is in real seconds since the trigger was pulled. */
  private finisher: { winner: 'PLAYER' | 'OPPONENT'; clock: number; fallen: boolean } | null = null;
  /** Real seconds since the player's Stand stopped time; null while it runs. */
  private stopClock: number | null = null;
  private negative = 0;
  private sepia = 0;
  /** Milliseconds the rival has been reaching for the gun. */
  private drawClock = 0;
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
    this.manga = new MangaStage(this.scene, this.player, this.rival, this.camera, this.calm);
    this.manga.setRival(getRival(useRivalStore.getState().rivalId));
    this.manga.onBlow = () => {
      const at = this.scratch.copy(this.rival.root.position).add(new THREE.Vector3(-0.35, 0.6 + Math.random() * 1.1, 0.4));
      this.effects.emit(at, { count: 5, speed: 4, colors: ['#fff2b0', '#ffb03a', '#ffffff'], spread: 1.1, life: 0.25, size: 0.09, drag: 4 });
      audio.play('slam', { gain: 0.4, rate: 1.25 + Math.random() * 0.35, pan: 0.2 });
    };
    this.pipeline = new Pipeline(this.renderer, this.scene, this.camera, this.atmosphere.key);
    this.setMode('HOME');

    this.unsubscribe.push(
      useDuelStore.subscribe((state, previous) => this.mode === 'DUEL' && this.onDuel(state, previous)),
      useRivalStore.subscribe((state, previous) => {
        if (state.rivalId !== previous.rivalId) this.manga.setRival(getRival(state.rivalId));
      }),
      useShowdownStore.subscribe((state, previous) => this.mode === 'SHOWDOWN' && this.onShowdown(state, previous)),
      useLoadoutStore.subscribe((state, previous) => {
        if (state.weaponId !== previous.weaponId || state.standId !== previous.standId || state.trying !== previous.trying) this.equip();
      }),
      useHordeStore.subscribe((state, previous) => this.mode === 'HORDE' && this.onHorde(state, previous))
    );
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(host);
    this.resize();
    this.pipeline.warm();
    this.renderer.setAnimationLoop(this.frame);
  }

  setMode(mode: GameMode) {
    this.mode = mode;
    this.slowMotion = 0;
    this.finisher = null;
    this.negative = this.sepia = 0;
    this.stopClock = null;
    this.volley.left = 0;
    this.standLeaves = 0;
    this.projectiles.clear();
    this.manga.summon('player', false);
    this.manga.summon('rival', false);
    audio.setFrozen(false);
    this.manga.stop();
    for (const outlaw of this.outlaws.values()) outlaw.figure.dispose();
    this.outlaws.clear();
    this.rival.root.visible = this.facing;
    if (this.facing) this.placeDuelists();
    else if (mode === 'HOME') this.player.root.position.copy(HOME_PLAYER);
    else this.player.root.position.copy(HORDE_PLAYER);
    this.player.root.rotation.y = mode === 'HOME' ? -0.6 : -0.38;
    this.rival.root.rotation.y = Math.PI + 0.38;
    this.player.play('idle');
    this.rival.play('idle');
    this.equip();
    if (mode === 'HOME') this.manga.summon('player', true, true);
    const duel = useDuelStore.getState();
    audio.setShowdown(mode === 'DUEL' && duel.phase !== 'IDLE' && duel.phase !== 'FINISHER' && duel.phase !== 'GAME_OVER');
    if (mode === 'DUEL') {
      if (duel.phase === 'INTRO') this.manga.startIntro(duel.round);
      else if (duel.phase === 'FINISHER' && duel.winner) this.startFinisher(duel.winner);
      else this.poseDuel(duel);
    } else if (mode === 'HORDE' && useHordeStore.getState().playerHp === 0) this.player.play('die');
  }

  setAside(aside: boolean) {
    this.aside = aside;
  }

  /** Whether two are standing face to face. */
  private get facing() {
    return this.mode === 'DUEL' || this.mode === 'SHOWDOWN';
  }

  /** What was chosen in the menu is worn there and in showdowns; the other modes are played with the usual gun and Stand. What is only being tried on never leaves the menu. */
  private equip() {
    const chosen = this.mode === 'HOME' || this.mode === 'SHOWDOWN';
    const { weaponId, standId, trying } = useLoadoutStore.getState();
    const worn = this.mode === 'HOME' ? { weaponId, standId, ...trying } : { weaponId, standId };
    this.player.hold(chosen ? createWeapon(getWeapon(worn.weaponId).id) : null);
    this.manga.setStand(chosen ? getStand(worn.standId) : STANDS[0]);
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

  private placeDuelists() {
    this.player.root.position.set(-DUEL_X, 0, 0);
    this.rival.root.position.set(DUEL_X, 0, 0);
  }

  private poseDuel({ phase, playerHp, opponentHp }: DuelState) {
    this.player.play(playerHp === 0 ? 'die' : phase === 'DRAW' ? 'draw' : 'idle');
    this.rival.play(opponentHp === 0 ? 'die' : 'idle');
    this.drawClock = 0;
    this.manga.summon('rival', phase === 'DRAW' && getRival(useRivalStore.getState().rivalId).tricks.length > 0);
  }

  private onDuel(state: DuelState, previous: DuelState) {
    if (state.phase === 'STANDOFF' && state.countdown !== previous.countdown && state.countdown !== null) {
      audio.play('bell', { rate: 0.62, gain: 0.85 });
    }
    if (state.phase === 'DRAW' && state.swapped && !previous.swapped) {
      this.drawClock = 0;
      const at = this.rival.root.position.clone().add(new THREE.Vector3(-0.35, 1.2, 0.4));
      this.effects.emit(at, { count: 16, speed: 4, colors: ['#ffffff', getRival(useRivalStore.getState().rivalId).aura.spirit], spread: 1.1, life: 0.4, size: 0.1, drag: 4 });
      audio.play('aura', { gain: 0.8, pan: 0.4 });
    }
    if (state.phase === previous.phase) return;
    if (previous.phase === 'DRAW') this.manga.summon('rival', false);

    if (state.phase === 'IDLE') {
      this.placeDuelists();
      this.poseDuel(state);
    } else if (state.phase === 'INTRO') {
      this.slowMotion = 0;
      audio.setShowdown(true);
      this.manga.startIntro(state.round);
    } else if (state.phase === 'STANDOFF') {
      this.manga.stop();
      this.placeDuelists();
      this.poseDuel(state);
    } else if (state.phase === 'DRAW') {
      this.poseDuel(state);
      audio.play('cock', { pan: -0.4 });
      this.effects.dust(this.player.root.position, 7, 0.9);
    } else if (state.phase === 'FINISHER' && state.winner) {
      audio.setShowdown(false);
      this.startFinisher(state.winner);
    } else if (state.phase === 'RESOLUTION') {
      const won = state.lastRoundWinner === 'PLAYER';
      const [shooter, target] = won ? [this.player, this.rival] : [this.rival, this.player];
      this.shoot(shooter, target.root.position, won);
      target.hit();
      if (!won) this.hurt = 1;
    } else if (state.phase === 'GAME_OVER') {
      this.endFinisher();
    }
  }

  // --- the shot that settles the match ----------------------------------------------

  private startFinisher(winner: 'PLAYER' | 'OPPONENT') {
    this.finisher = { winner, clock: 0, fallen: false };
    const won = winner === 'PLAYER';
    const [shooter, target] = [this.rival, this.player];
    if (won) this.attack();
    else this.shoot(shooter, target.root.position, false);
    audio.setFrozen(true);
    audio.play('timestop');
  }

  /** The loser goes down, and time runs again. */
  private finishOff() {
    if (!this.finisher || this.finisher.fallen) return;
    this.finisher.fallen = true;
    const won = this.finisher.winner === 'PLAYER';
    if (this.manga.active) {
      this.manga.stop();
      this.placeDuelists();
      this.player.play('draw');
    }
    this.negative = 0;
    this.slowMotion = this.calm ? 0 : 1;
    if (won) {
      this.shake = 1;
      audio.play('slam');
      audio.setFrozen(false);
    } else {
      this.hurt = 1;
    }
    this.fell(won ? this.rival : this.player, won ? 0.5 : -0.5);
    audio.play(won ? 'win' : 'lose', { delay: won ? 0.4 : 0.9, gain: 0.7 });
  }

  private endFinisher() {
    this.finishOff(); // when it was skipped before anybody fell
    this.finisher = null;
    audio.setFrozen(false);
  }

  /** Moves the finisher on by a real step and says how much of it passes for the town. */
  private updateFinisher(step: number, dt: number) {
    if (!this.finisher) {
      this.sepia = Math.max(0, this.sepia - step * 2.5);
      return dt;
    }
    const before = this.finisher.clock;
    const now = (this.finisher.clock += step);
    const { winner, fallen } = this.finisher;
    const { freeze } = FINISHER[winner];
    if (now < freeze) {
      const spread = Math.min(1, now / 0.3, (freeze - now) / 0.12);
      this.negative = this.calm ? 0 : spread;
      // long enough for the bullet to leave the barrel and hang there
      return Math.max(0, Math.min(now, 0.03) - before);
    }
    this.negative = 0;
    if (winner === 'PLAYER') {
      if (now < freeze + FINISHER.PLAYER.rush) {
        if (!this.manga.active) this.manga.startRush();
        return step;
      }
      if (!fallen) this.finishOff();
      return dt;
    }
    if (!fallen) this.finishOff();
    if (now < freeze + FINISHER.OPPONENT.fall) return dt;
    this.sepia = Math.min(1, this.sepia + step * 6);
    return 0;
  }

  // --- what happens in a showdown --------------------------------------------------

  private onShowdown(state: ShowdownState, previous: ShowdownState) {
    if (state.phase !== previous.phase) this.onShowdownPhase(state, previous);
    if (state.blow && state.blow !== previous.blow) this.onBlow(state.blow);
    if (state.casting && !previous.casting) audio.play('aura', { gain: 0.7, rate: state.casting.kind === 'SKILL' ? 1.3 : 1, pan: -0.3 });
    if (state.daze > 0 && previous.daze === 0) audio.play('bell', { rate: 1.3, gain: 0.5, pan: 0.4 });
    if (state.swapped && state.word !== previous.word) audio.play('aura', { gain: 0.8, pan: 0.4 });
  }

  private onShowdownPhase({ phase, winner }: ShowdownState, previous: ShowdownState) {
    if (previous.phase === 'ULTIMATE' || previous.phase === 'INTRO') {
      this.manga.stop();
      this.placeDuelists();
    }
    if (phase === 'IDLE') {
      audio.setShowdown(false);
      this.setMode(this.mode);
    } else if (phase === 'INTRO') {
      // straight from the last match, somebody may still be on the ground
      this.setMode(this.mode);
      audio.setShowdown(true);
      this.manga.startIntro(1);
    } else if (phase === 'FIGHT') {
      this.player.play('draw');
      this.rival.play('idle');
      if (previous.phase === 'INTRO') audio.play('cock', { pan: -0.4 });
    } else if (phase === 'ULTIMATE') {
      this.volley.left = 0;
      this.manga.startUltimate();
    } else if (phase === 'FATALITY') {
      this.rival.play('idle');
      this.rival.hit();
      audio.play('bell', { rate: 0.5 });
    } else if (phase === 'FINISHER' && winner) {
      audio.setShowdown(false);
      this.dismissStand();
      this.volley.left = 0;
      this.startFinisher(winner);
    } else if (phase === 'GAME_OVER') {
      audio.setShowdown(false);
      if (previous.phase === 'FINISHER') return this.endFinisher();
      this.fell(this.rival, 0.5);
      audio.play('win', { delay: 0.4, gain: 0.7 });
    }
  }

  private onBlow({ by, hits }: Blow) {
    if (by === 'RIVAL') {
      this.shoot(this.rival, this.player.root.position, false);
      this.player.hit();
      this.hurt = 1;
      return;
    }
    const byStand = by === 'ULTIMATE';
    if (byStand) {
      this.manga.summon('player', true);
      this.standLeaves = STAND_SECONDS;
    }
    // the first lands at once, the rest follow
    this.volley = { left: hits - 1, clock: VOLLEY_GAP, byStand };
    this.strike(byStand);
  }

  private strike(byStand: boolean) {
    if (!byStand) return this.attack();
    const { core, edge, spirit } = getStand(useLoadoutStore.getState().standId).aura;
    const at = this.rival.root.position.clone().add(new THREE.Vector3(-0.35, 0.5 + Math.random() * 1.2, 0.4));
    this.effects.emit(at, { count: 14, speed: 5, colors: [core, edge, spirit], spread: 1.1, life: 0.5, size: 0.12, drag: 4 });
    this.rival.hit();
    this.shake = 1;
    audio.play('slam', { gain: 0.45, rate: 1.1 + Math.random() * 0.4, pan: 0.4 });
  }

  /** One hit with whatever the player has in hand. */
  private attack() {
    const weapon = getWeapon(this.mode === 'SHOWDOWN' ? useLoadoutStore.getState().weaponId : '');
    const { position } = this.rival.root;
    if (!weapon.thrown) {
      this.shoot(this.player, position, true);
      this.rival.hit();
      return;
    }
    this.player.play('idle');
    this.player.play('draw');
    audio.play('blade', { gain: 0.7, rate: 0.95 + Math.random() * 0.2, pan: -0.3 });
    const to = position.clone().add(new THREE.Vector3(-0.2, 0.7 + Math.random() * 0.7, 0.2));
    this.projectiles.launch(weapon.id, this.player.muzzle(new THREE.Vector3()), to, (at) => {
      this.rival.hit();
      if (weapon.id === 'dynamite') {
        this.effects.emit(at, { count: 34, speed: 6, colors: ['#fff2b0', '#ffb03a', '#ff5a1c', '#5c5257'], spread: 1.2, life: 0.7, size: 0.2, growth: 0.6, drag: 3 });
        this.effects.dust(position, 14, 1.6);
        this.shake = 1;
        audio.play('boom', { gain: 0.9, rate: 0.9 + Math.random() * 0.2, pan: 0.4 });
      } else {
        this.effects.emit(at, { count: 9, speed: 3.4, colors: ['#ffffff', '#c3ccd8', '#d3262b'], spread: 0.9, life: 0.35, size: 0.07, drag: 4 });
      }
    });
  }

  private dismissStand() {
    this.standLeaves = 0;
    this.manga.summon('player', false);
  }

  /** Real time: neither the volley nor the wounds wait for a stopped town. */
  private updateShowdown(step: number) {
    if (this.mode !== 'SHOWDOWN') return;
    const { phase, freeze, wound, stamina, daze } = useShowdownStore.getState();
    if (this.volley.left > 0 && (this.volley.clock -= step) <= 0) {
      this.volley.left--;
      this.volley.clock += VOLLEY_GAP;
      this.strike(this.volley.byStand);
    }
    if (this.standLeaves > 0 && freeze === 0 && (this.standLeaves -= step) <= 0) this.dismissStand();
    if (phase !== 'FIGHT') return;
    if (wound && Math.random() < step * 26) {
      const onFire = getStand(useLoadoutStore.getState().standId).id === 'sun';
      const at = this.rival.root.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.7, 0.3 + Math.random() * 1.2, 0.35));
      this.effects.emit(at, { count: 2, speed: 1.2, colors: onFire ? ['#fff08a', '#ff7a1c', '#ff2a00'] : ['#d3262b', '#8f1519'], spread: 0.3, life: 0.5, size: 0.11 });
    }
    // the hand goes to the gun over the second half of the gauge
    if (daze > 0) this.rival.play('idle');
    else if (freeze === 0 && stamina > STAMINA / 2) this.rival.reachForGun((stamina / STAMINA - 0.5) * 2);
    else if (freeze === 0 && stamina < STAMINA / 2 - 5) this.rival.play('idle');
  }

  // --- what happens in the horde ---------------------------------------------------

  private onHorde(state: HordeState, previous: HordeState) {
    if (state.isPlaying && !previous.isPlaying) {
      for (const outlaw of this.outlaws.values()) outlaw.figure.dispose();
      this.outlaws.clear();
      this.player.play('idle');
      audio.play('bell', { rate: 0.62, gain: 0.85 });
    }
    const byStand = previous.timeStop > 0 && state.timeStop === 0 && state.isPlaying && previous.isPlaying;
    if (byStand) audio.play('ora', { gain: 0.9 });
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
        outlaw.killed = byStand || id === state.lastEliminatedId;
        if (byStand) {
          this.punch(outlaw.figure);
        } else if (outlaw.killed) {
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
    this.outfit = (this.outfit + 1) % GANG_OUTFITS.length;
    const figure = new VoxelCowboy('red', GANG_OUTFITS[this.outfit]);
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

  /** What the Stand did while nobody could see it lands all at once. */
  private punch(figure: VoxelCowboy) {
    const pan = figure.root.position.x / 8;
    const at = figure.root.position.clone().add(new THREE.Vector3(-0.35, 1.1, 0.4));
    this.effects.emit(at, { count: 14, speed: 5, colors: ['#fff2b0', '#ffb03a', '#ffffff'], spread: 1.1, life: 0.3, size: 0.1, drag: 4 });
    this.shake = 1;
    audio.play('slam', { gain: 0.45, rate: 1.1 + Math.random() * 0.4, pan });
    this.fell(figure, pan);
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
    const stopped = this.updateTimeStop(step);
    const dt = this.updateFinisher(step, stopped ? 0 : step * (this.slowMotion > 0 ? 0.3 : 1));
    this.time += dt;
    const time = this.time;
    const wind = 0.35 + Math.sin(time * 0.23) * 0.3 + Math.max(0, Math.sin(time * 0.61 + 1)) * 0.35;

    this.updateHour(step);
    this.atmosphere.update(dt, time, this.hour, wind);
    this.town.setLampGlow(this.atmosphere.lamps.value, time);
    this.town.update(dt, time, wind);
    audio.setNight(this.atmosphere.night.value);

    this.updateRivalDraw(step);
    this.updateShowdown(step);
    // in a showdown the player goes on fighting while the rival is stopped in time
    const active = stopped && this.mode === 'SHOWDOWN' ? step : dt;
    this.projectiles.update(active);
    this.player.update(active);
    this.rival.update(dt);
    this.updateOutlaws(dt);
    this.updateSurroundings(dt);
    this.effects.update(active, time, wind, 1 - this.atmosphere.night.value);
    this.updateCamera(stopped ? 0 : step);
    this.manga.update(step, stopped);
    // one rolling past the lens would hide a duelist
    for (const weed of this.town.tumbleweeds) weed.visible = !this.manga.active;
    this.placeLabels();

    this.hurt = Math.max(0, this.hurt - step * 1.6);
    this.sunOnScreen.copy(this.atmosphere.disc).multiplyScalar(200).add(this.camera.position);
    const inFront = this.scratch.copy(this.sunOnScreen).sub(this.camera.position).dot(this.camera.getWorldDirection(new THREE.Vector3())) > 0;
    this.sunOnScreen.project(this.camera);
    this.sunOnScreen.set(this.sunOnScreen.x / 2 + 0.5, this.sunOnScreen.y / 2 + 0.5, inFront && !this.manga.active ? this.atmosphere.sunVisible : 0);
    this.pipeline.render({
      sun: this.sunOnScreen,
      shaftColor: this.atmosphere.key.color,
      night: this.atmosphere.night.value,
      hurt: this.hurt * this.hurt,
      manga: this.manga.active,
      negative: this.negative,
      sepia: this.sepia,
    });
  };

  /** Follows the player's Stand in and out of stopped time, and says whether time is stopped now. */
  private updateTimeStop(step: number) {
    const stopped = this.mode === 'DUEL' ? useDuelStore.getState().timeStopped
      : this.mode === 'SHOWDOWN' ? useShowdownStore.getState().freeze > 0
      : this.mode === 'HORDE' && useHordeStore.getState().timeStop > 0;
    if (stopped !== (this.stopClock !== null)) {
      this.stopClock = stopped ? 0 : null;
      this.negative = 0;
      if (stopped || this.mode !== 'SHOWDOWN') this.manga.summon('player', stopped);
      if (stopped) audio.play('timestop');
      // the deciding shot may have come during the stop, and that one holds time by itself
      if (!this.finisher) audio.setFrozen(stopped);
    }
    if (this.stopClock === null) return false;
    this.stopClock += step;
    const spread = Math.min(1, this.stopClock / 0.25, (TIME_STOP_SECONDS - this.stopClock) / 0.15);
    this.negative = this.calm ? 0 : Math.max(0, spread);
    return true;
  }

  /** The rival's hand keeps the same time as the gauge over the word. */
  private updateRivalDraw(step: number) {
    const { phase, drawMs, timeStopped } = useDuelStore.getState();
    if (this.mode !== 'DUEL' || phase !== 'DRAW' || timeStopped) return;
    const before = this.drawClock / drawMs;
    this.drawClock += step * 1000;
    const progress = this.drawClock / drawMs;
    this.rival.reachForGun(progress);
    // the hammer goes back when there is little time left
    if (before < 0.7 && progress >= 0.7) audio.play('cock', { pan: 0.5, gain: 0.8, rate: 0.9 });
  }

  private updateHour(step: number) {
    let goal = MENU_HOUR;
    if (this.mode === 'DUEL') {
      const { phase, round } = useDuelStore.getState();
      if (phase !== 'IDLE') goal = ROUND_HOUR[Math.min(round, ROUND_HOUR.length) - 1];
    } else if (this.mode === 'SHOWDOWN') {
      const { phase, rivalHp, rivalMaxHp } = useShowdownStore.getState();
      if (phase !== 'IDLE') goal = 1 - rivalHp / rivalMaxHp;
    } else if (this.mode === 'HORDE') {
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

  /** How the two face to face are doing, whichever way they fight. */
  private standing(): { phase: DuelState['phase'] | ShowdownState['phase']; opponentHp: number; playerHp: number } {
    if (this.mode !== 'SHOWDOWN') return useDuelStore.getState();
    const { phase, rivalHp, playerHp } = useShowdownStore.getState();
    return { phase, opponentHp: rivalHp, playerHp };
  }

  private updateCamera(step: number) {
    const { phase, opponentHp, playerHp } = this.standing();
    const duel = this.facing;
    const home = this.mode === 'HOME';
    const tense = duel && (['INTRO', 'STANDOFF', 'DRAW', 'FATALITY'].includes(phase) || (phase === 'FINISHER' && !this.finisher?.fallen));
    this.tension += ((tense ? 1 : 0) - this.tension) * (1 - Math.exp(-step * (phase === 'DRAW' ? 9 : 1.1)));
    const settled = duel && (phase === 'GAME_OVER' || this.finisher?.fallen) && (opponentHp === 0 || playerHp === 0);
    const lean = settled ? (opponentHp === 0 ? 1 : -1) : 0;
    this.focus += (lean - this.focus) * (1 - Math.exp(-step * 1.5));

    // narrow windows step back until everyone fits
    const reach = home ? 2 : duel ? 6.4 - this.tension * 0.45 - Math.abs(this.focus) * 0.7 : 7.7;
    const halfHeight = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const distance = Math.max(reach / (halfHeight * this.camera.aspect), home ? 7.4 : duel ? 13.2 - this.tension * 1.4 : 14);
    const drift = this.calm ? 0 : 1;
    const goalX = Math.sin(this.time * 0.16) * 0.7 * drift * (1 - this.tension * 0.6) + this.focus * 1.1;
    const goalY = (home ? 1.5 : duel ? 2.15 : 3.5) + Math.sin(this.time * 0.21) * 0.12 * drift - this.tension * 0.5;
    // the loadout takes the right of a wide window and the bottom of a narrow one: the player moves to what is left
    const beside = home && this.aside && this.host.clientWidth >= 640;
    const above = home && this.aside && !beside;
    const right = beside ? halfHeight * distance * this.camera.aspect * (400 / this.host.clientWidth) : 0;
    const down = above ? halfHeight * distance * 0.55 : 0;
    const ease = 1 - Math.exp(-step * 2.4);
    this.eye.x += (goalX + right - this.eye.x) * ease;
    this.eye.y += (goalY - down * 0.5 - this.eye.y) * ease;
    this.eye.z += (distance - this.eye.z) * ease;
    this.look.x += (this.focus * 0.9 + right - this.look.x) * ease;
    // the closing panel covers the lower half, so the fallen are framed higher
    this.look.y += ((home ? 1.05 - down : duel ? (settled ? 0.55 : 1.75) : 1.35) - this.look.y) * ease;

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
