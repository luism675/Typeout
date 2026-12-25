import * as THREE from 'three';
import { FINISHER } from '@/features/duel/finisher';
import type { Rival } from '@/features/duel/rivals';
import { getRoundIntro, type Script, type ShotKind } from '@/features/duel/intro';
import { ULTIMATE_SCENE_SECONDS } from '@/features/showdown/rules';
import { STANDS, type PlayerStand } from '@/features/stand/stands';
import { audio } from './audio';
import { Aura } from './aura';
import { StandFists } from './standFists';
import { tailor, tailorStand, VoxelCowboy } from './voxelCowboy';
import { createCrest } from './voxelModels';

const BACKDROP_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

/** Manga speed lines in fat pixels: bursting out of a point, or tearing past sideways. */
const BACKDROP_FRAGMENT = /* glsl */ `
varying vec2 vUv;
uniform float uTime, uAspect, uBurst;
uniform vec2 uCenter;
uniform vec3 uCore, uPaint, uInk;
float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
void main() {
  vec2 grid = vec2(floor(170.0 * uAspect), 170.0);
  vec2 p = (floor(vUv * grid) + 0.5) / grid - uCenter;
  p.x *= uAspect;
  float r = length(p);
  float beat = floor(uTime * 12.0);
  float lines;
  if (uBurst > 0.5) {
    float lane = floor((atan(p.y, p.x) / 6.28318 + 0.5) * 150.0);
    lines = step(0.52, hash(lane + beat * 3.0)) * step(0.3 + hash(lane * 1.7 + beat) * 0.35, r);
  } else {
    float lane = floor((p.y + p.x * 0.06) * 60.0);
    float speed = 1.5 + hash(lane) * 3.0;
    lines = step(0.55, hash(lane * 3.1 + floor(p.x * 1.6 + uTime * speed + hash(lane * 7.0) * 9.0) * 17.0));
  }
  vec3 color = mix(uCore, uPaint, smoothstep(0.08, 0.6, r));
  gl_FragColor = vec4(mix(color, uInk, lines), 1.0);
}`;

const FOV = 36;
const PLAYER = STANDS[0].aura;
/** Seconds between the blows of a rush. */
const BLOW = 0.12;

interface Shot {
  eye: [number, number, number];
  look: [number, number, number];
  /** How far the camera travels towards what it looks at before the cut, 0…1. */
  push: number;
  roll: number;
  fov: number;
  player: number;
  rival: number;
  walking?: boolean;
  /** The player's Stand steps in front and beats the rival up. */
  rush?: boolean;
  /** Whose fighting spirit shows itself. */
  spirits: ('player' | 'rival')[];
  burst: boolean;
  /** Backdrop: middle, paint and lines. */
  colors: [string, string, string];
}

const SHOTS: Record<ShotKind, Shot> = {
  RIVAL_BACK: {
    eye: [6.3, 0.4, -1.5], look: [0.4, 1.5, -0.45], push: 0.06, roll: 0.13, fov: 44, player: -0.4, rival: 3.2, walking: true,
    spirits: [], burst: false, colors: ['#fff6d8', '#ffd98a', '#d9772b'],
  },
  PLAYER_BACK: {
    eye: [-6.3, 0.4, -1.5], look: [-0.4, 1.5, -0.45], push: 0.06, roll: -0.13, fov: 44, player: -3.2, rival: 0.4, walking: true,
    spirits: [], burst: false, colors: ['#e6f7ff', '#8fc4ff', '#5a37b8'],
  },
  PLAYER_SPIRIT: {
    eye: [-2, 0.55, 5.1], look: [-3.1, 1.6, 0], push: 0.12, roll: 0.09, fov: 40, player: -4.1, rival: 4.1,
    spirits: ['player'], burst: true, colors: ['#ffe9a3', '#b8472a', '#3b1022'],
  },
  RIVAL_SPIRIT: {
    eye: [2, 0.55, 5.1], look: [3.1, 1.6, 0], push: 0.12, roll: -0.09, fov: 40, player: -4.1, rival: 4.1,
    spirits: ['rival'], burst: true, colors: ['#d7a6ff', '#4a1f8f', '#120a33'],
  },
  FACE_OFF: {
    eye: [0, 0.5, 6.4], look: [0, 1.75, 0], push: 0.1, roll: -0.05, fov: 40, player: -1.5, rival: 1.5,
    spirits: ['player', 'rival'], burst: true, colors: ['#fff1c9', '#d2452f', '#2a0d33'],
  },
  PLAYER_RUSH: {
    eye: [0.1, 0.5, 6.2], look: [0.15, 1.65, 0], push: 0.14, roll: 0.07, fov: 40, player: -2.9, rival: 1.9, rush: true,
    spirits: ['player'], burst: true, colors: ['#fff6cf', '#ff9d2e', '#8f1022'],
  },
};

/** The three colours of a Stand's page, out of its own. */
function pageOf(spirit: string): [string, string, string] {
  const shade = (to: string, amount: number) => `#${new THREE.Color(spirit).lerp(new THREE.Color(to), amount).getHexString()}`;
  return [shade('#ffffff', 0.45), shade('#000000', 0.7), shade('#000000', 0.96)];
}

/** The manga pages of a duel: each round's intro and the beating that ends it. It borrows the duelists and the camera until `stop`. */
export class MangaStage {
  active = false;
  /** Called on every blow of a rush. */
  onBlow?: () => void;
  /** Seconds each Stand has been out in the middle of play; null while it is not. */
  private readonly summoned: Record<'player' | 'rival', number | null> = { player: null, rival: null };
  private script: Script = [];
  private rivalPage = SHOTS.RIVAL_SPIRIT.colors;
  private playerPage = SHOTS.PLAYER_SPIRIT.colors;
  private playerStand = STANDS[0];
  /** Whether the player's Stand stays behind its bearer instead of stepping in to strike. */
  private looming = false;
  private readonly fists = new StandFists();
  private clock = 0;
  private shot = -1;
  private readonly spirits = {
    player: { figure: new VoxelCowboy('blue', {}, PLAYER.spirit), aura: new Aura(PLAYER.core, PLAYER.edge) },
    rival: { figure: new VoxelCowboy('red', {}, '#ffffff'), aura: new Aura('#ffffff', '#ffffff') },
  };
  private readonly backdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      vertexShader: BACKDROP_VERTEX,
      fragmentShader: BACKDROP_FRAGMENT,
      uniforms: {
        uTime: { value: 0 }, uAspect: { value: 1 }, uBurst: { value: 1 }, uCenter: { value: new THREE.Vector2(0.5, 0.5) },
        uCore: { value: new THREE.Color() }, uPaint: { value: new THREE.Color() }, uInk: { value: new THREE.Color() },
      },
    })
  );
  /** Always in the scene, dark until needed: adding a light later would recompile every material mid-cut. */
  private readonly lamp = new THREE.PointLight('#fff0dc', 0, 14, 1);
  private readonly eye = new THREE.Vector3();
  private readonly look = new THREE.Vector3();
  private readonly forward = new THREE.Vector3();
  private readonly side = new THREE.Vector3();

  constructor(
    scene: THREE.Scene,
    private readonly player: VoxelCowboy,
    private readonly rival: VoxelCowboy,
    private readonly camera: THREE.PerspectiveCamera,
    private readonly calm: boolean
  ) {
    this.backdrop.visible = false;
    this.backdrop.frustumCulled = false;
    scene.add(this.backdrop, this.lamp, this.fists.mesh);
    for (const { figure, aura } of Object.values(this.spirits)) {
      figure.root.visible = false;
      figure.root.scale.setScalar(1.6);
      scene.add(figure.root, aura.mesh);
    }
  }

  /** Dresses the rival and their Stand, and paints the page it is shown on. */
  setRival({ colors, aura }: Rival) {
    const { figure, aura: flames } = this.spirits.rival;
    this.rival.wear(tailor(colors));
    figure.wear(tailor(colors));
    figure.haunt(aura.spirit);
    flames.paint(aura.core, aura.edge);
    this.rivalPage = pageOf(aura.spirit);
  }

  /** Gives the player another Stand: its clothes, its fire, its fists and its page. */
  setStand(stand: PlayerStand) {
    if (stand === this.playerStand) return;
    this.playerStand = stand;
    const { figure, aura: flames } = this.spirits.player;
    figure.wear(stand.colors ? tailorStand(stand.colors) : {});
    figure.haunt(stand.aura.spirit);
    figure.adorn(createCrest(stand.id));
    flames.paint(stand.aura.core, stand.aura.edge);
    this.fists.dress(stand.colors?.shirt ?? '#2f62d8', stand.aura.spirit);
    this.playerPage = stand.colors ? pageOf(stand.aura.spirit) : SHOTS.PLAYER_SPIRIT.colors;
  }

  private play(script: Script) {
    this.active = true;
    this.script = script;
    this.clock = 0;
    this.shot = -1;
  }

  startIntro(round: number) {
    this.play(getRoundIntro(round).shots);
    audio.play('menace', { gain: 0.9 });
    audio.play(`round${Math.min(round, 5)}` as 'round1');
  }

  startRush() {
    this.play([{ kind: 'PLAYER_RUSH', seconds: FINISHER.PLAYER.rush }]);
    if (this.playerStand === STANDS[0]) audio.play('ora');
  }

  /** The player's Stand takes the page before its ultimate lands. */
  startUltimate() {
    this.play([{ kind: 'PLAYER_SPIRIT', seconds: ULTIMATE_SCENE_SECONDS }]);
  }

  /** Brings a Stand out beside its bearer in the middle of play, or sends it back, without taking the camera. */
  summon(who: 'player' | 'rival', on: boolean, looming = false) {
    if (who === 'player') this.looming = looming;
    if (on === (this.summoned[who] !== null)) return;
    this.summoned[who] = on ? 0 : null;
    const { figure, aura } = this.spirits[who];
    figure.root.visible = aura.mesh.visible = on;
    if (on) figure.play('draw');
  }

  private updateSummoned(who: 'player' | 'rival', clock: number, step: number) {
    this.summoned[who] = clock;
    const { figure, aura } = this.spirits[who];
    const bearer = who === 'player' ? this.player : this.rival;
    const rise = 1 - Math.exp(-clock * 9);
    figure.root.position.copy(bearer.root.position);
    // the player's steps in to strike; the rival's looms behind, clear of the hand on the gun
    figure.root.position.x += who === 'rival' ? rise * 0.7 : this.looming ? rise * -0.75 : 0.2 + rise * 0.9;
    figure.root.position.y += rise * 0.45 + Math.sin(clock * 9) * 0.04;
    figure.root.position.z -= 0.7;
    figure.root.rotation.y = bearer.root.rotation.y;
    figure.update(step);
    aura.update(clock, figure.root.position, this.camera, 0.7 + rise * 0.7, 0.7);
  }

  /** Gives the camera back; where the duelists stand is for the scene to say. */
  stop() {
    if (!this.active) return;
    this.active = false;
    audio.hush();
    this.backdrop.visible = false;
    this.lamp.intensity = 0;
    this.fists.mesh.visible = false;
    for (const { figure, aura } of Object.values(this.spirits)) figure.root.visible = aura.mesh.visible = false;
    this.camera.fov = FOV;
    this.camera.updateProjectionMatrix();
  }

  private cut(shot: Shot) {
    const animation = shot.walking ? 'walk' : 'idle';
    this.player.play(animation);
    this.rival.play(animation);
    this.player.root.position.set(shot.player, 0, 0);
    this.rival.root.position.set(shot.rival, 0, 0);
    for (const who of ['player', 'rival'] as const) {
      const { figure, aura } = this.spirits[who];
      figure.root.visible = shot.spirits.includes(who);
      // someone walking away from us burns too, but keeps what is behind it to themselves
      aura.mesh.visible = figure.root.visible || (shot.walking === true && (who === 'rival') === shot.eye[0] > 0);
      figure.play('draw');
    }
    const { uniforms } = this.backdrop.material;
    const colors = shot === SHOTS.RIVAL_SPIRIT ? this.rivalPage : shot === SHOTS.PLAYER_SPIRIT ? this.playerPage : shot.colors;
    uniforms.uBurst.value = shot.burst ? 1 : 0;
    [uniforms.uCore, uniforms.uPaint, uniforms.uInk].forEach((uniform, i) => uniform.value.set(colors[i]));
    this.backdrop.visible = true;
    this.fists.mesh.visible = shot.rush === true;
    if (shot.rush) this.player.play('draw');
    this.lamp.intensity = shot.walking ? 5 : 7;

    audio.play('slam', { gain: this.shot === 0 ? 0.8 : 0.6, rate: 0.95 + this.shot * 0.06 });
    if (shot.spirits.length > 0) audio.play('aura', { gain: 0.9, pan: shot.spirits.length > 1 ? 0 : Math.sign(shot.look[0]) * 0.3 });
  }

  /** While time is stopped only the player's Stand moves. */
  update(step: number, stopped: boolean) {
    const { player, rival } = this.summoned;
    if (player !== null) this.updateSummoned('player', player + step, step);
    if (rival !== null) this.updateSummoned('rival', rival + (stopped ? 0 : step), stopped ? 0 : step);
    if (!this.active) return;
    const before = this.clock;
    this.clock += step;
    const shots = this.script;
    let index = 0;
    let since = this.clock;
    while (index < shots.length - 1 && since >= shots[index].seconds) since -= shots[index++].seconds;
    const shot = SHOTS[shots[index].kind];
    if (index !== this.shot) {
      this.shot = index;
      this.cut(shot);
    }

    if (shot.walking) {
      this.player.root.position.x += step * 0.35;
      this.rival.root.position.x -= step * 0.35;
    }
    this.aim(shot, Math.min(1, since / shots[index].seconds), since);

    if (shot.rush && Math.floor(this.clock / BLOW) !== Math.floor(before / BLOW)) {
      this.rival.hit();
      this.onBlow?.();
    }

    const rise = 1 - Math.exp(-since * 7);
    for (const who of ['player', 'rival'] as const) {
      const { figure, aura } = this.spirits[who];
      const bearer = who === 'player' ? this.player : this.rival;
      if (!figure.root.visible) {
        if (aura.mesh.visible) aura.update(this.clock, bearer.root.position, this.camera, 1, 0.55);
        continue;
      }
      if (shot.rush) {
        // it bursts out of the player and stays on top of the rival, shaking with every blow
        figure.root.position.set(-2.7 + rise * 1.8 + Math.sin(this.clock * 52) * 0.05, 0.3 + Math.sin(this.clock * 41) * 0.03, 0.35);
        figure.root.rotation.y = bearer.root.rotation.y;
        figure.update(step);
        aura.update(this.clock, figure.root.position, this.camera, 1.45, 0.7);
        this.fists.update(this.clock, figure.root.position, this.rival.root.position);
        continue;
      }
      // alone it steps out in front; with two of them on screen each keeps to its own side
      const outward = who === 'player' ? -1 : 1;
      figure.root.position.copy(bearer.root.position)
        .addScaledVector(this.side, (shot.spirits.length > 1 ? outward : -outward) * (0.2 + rise * 1.05))
        .addScaledVector(this.forward, 0.95);
      figure.root.position.y = rise * 0.55 + Math.sin(this.clock * 2.4) * 0.05;
      figure.root.rotation.y = bearer.root.rotation.y;
      figure.update(step);
      aura.update(this.clock, figure.root.position, this.camera, 0.7 + rise * 0.7, 0.7);
    }
  }

  private aim(shot: Shot, progress: number, since: number) {
    const { camera, backdrop } = this;
    this.look.fromArray(shot.look);
    this.eye.fromArray(shot.eye).lerp(this.look, this.calm ? 0 : shot.push * progress);
    if (!this.calm) {
      // the cut lands with a jolt, and the hand holding the camera is never quite still
      const jolt = Math.exp(-since * 9) * 0.09 + 0.004;
      this.eye.x += Math.sin(this.clock * 67) * jolt;
      this.eye.y += Math.cos(this.clock * 79) * jolt;
    }
    camera.position.copy(this.eye);
    camera.lookAt(this.look);
    if (!this.calm) camera.rotateZ(shot.roll * (1 + progress * 0.35));
    // framed for a wide window; a narrow one opens the lens until the sides fit again
    const half = Math.tan(THREE.MathUtils.degToRad(shot.fov / 2)) * Math.max(1, 1.45 / camera.aspect);
    camera.fov = Math.min(95, THREE.MathUtils.radToDeg(Math.atan(half)) * 2);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    this.lamp.position.copy(camera.position);
    this.lamp.position.y += 1.2;

    camera.getWorldDirection(this.forward);
    this.side.setFromMatrixColumn(camera.matrixWorld, 0);
    const distance = shot.walking ? 11 : shot.spirits.length > 1 ? 9 : 7;
    const height = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * distance * 2.05;
    backdrop.position.copy(camera.position).addScaledVector(this.forward, distance);
    backdrop.quaternion.copy(camera.quaternion);
    backdrop.scale.set(height * camera.aspect, height, 1);
    const { uTime, uAspect } = backdrop.material.uniforms;
    uTime.value = this.calm ? 0 : this.clock;
    uAspect.value = camera.aspect;
  }
}
