import * as THREE from 'three';
import { cloudTexture } from './pixelTextures';

interface Hour {
  at: number;
  zenith: string;
  horizon: string;
  sun: string;
  sunPower: number;
  /** Where the light comes from; the disc is drawn apart, so it can set at the end of the street. */
  sunDirection: [number, number, number];
  disc: [number, number, number];
  skyFill: string;
  groundFill: string;
  fill: number;
  cloud: string;
  lamps: number;
  stars: number;
}

/** From a bright afternoon to a moonlit night. The key light goes dark at dusk, while it changes from sun to moon. */
const HOURS: Hour[] = [
  { at: 0, zenith: '#1f7fe0', horizon: '#ffe6bd', sun: '#ffe6bd', sunPower: 3.6, sunDirection: [-0.62, 0.62, 0.55], disc: [-0.6, 0.6, -0.6], skyFill: '#bfdcff', groundFill: '#c08a58', fill: 1.35, cloud: '#ffffff', lamps: 0, stars: 0 },
  { at: 0.32, zenith: '#3a76bd', horizon: '#ffc67d', sun: '#ffc27a', sunPower: 3.9, sunDirection: [-0.85, 0.42, 0.3], disc: [-0.26, 0.33, -0.95], skyFill: '#b3c6ee', groundFill: '#c07f4e', fill: 1.15, cloud: '#ffe6c4', lamps: 0.12, stars: 0 },
  { at: 0.55, zenith: '#46509c', horizon: '#ff8a4a', sun: '#ff8d47', sunPower: 4.2, sunDirection: [-0.5, 0.24, -0.62], disc: [-0.045, 0.13, -1], skyFill: '#a893d8', groundFill: '#b0603f', fill: 1.2, cloud: '#ffab7a', lamps: 0.6, stars: 0.05 },
  { at: 0.7, zenith: '#2a2566', horizon: '#dd5673', sun: '#ff5d4a', sunPower: 0, sunDirection: [-0.3, 0.08, -0.9], disc: [-0.03, -0.06, -1], skyFill: '#8274d0', groundFill: '#704058', fill: 1.15, cloud: '#b8608e', lamps: 0.95, stars: 0.4 },
  { at: 0.7001, zenith: '#2a2566', horizon: '#dd5673', sun: '#9db8ff', sunPower: 0, sunDirection: [0.5, 0.6, 0.55], disc: [-0.03, -0.06, -1], skyFill: '#8274d0', groundFill: '#704058', fill: 1.15, cloud: '#b8608e', lamps: 0.95, stars: 0.4 },
  { at: 1, zenith: '#0b1038', horizon: '#3a3f8c', sun: '#9db8ff', sunPower: 1.5, sunDirection: [0.45, 0.72, 0.5], disc: [-0.03, -0.3, -1], skyFill: '#4c60b8', groundFill: '#3a2a4a', fill: 1, cloud: '#4a4f94', lamps: 1, stars: 1 },
];

const SKY_VERTEX = /* glsl */ `
varying vec3 vDirection;
void main() {
  vDirection = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const SKY_FRAGMENT = /* glsl */ `
varying vec3 vDirection;
uniform vec3 uZenith, uHorizon, uSun, uSunDirection, uMoonDirection;
uniform float uStars, uTime, uSunVisible;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec3 d = normalize(vDirection);
  // The sky is cut into pixels too, and its bands are blended by an ordered dither instead of a smooth ramp.
  vec2 cell = floor(vec2(atan(d.x, -d.z), d.y) * 170.0);
  float checker = mod(cell.x + cell.y, 2.0) * 0.5 + mod(cell.x, 2.0) * 0.25;
  vec2 q = cell / 170.0;
  float height = max(0.0, q.y);
  float ramp = pow(clamp(height * 2.9, 0.0, 1.0), 0.6);
  ramp = floor(ramp * 15.0 + checker) / 15.0;
  vec3 color = mix(uHorizon, uZenith, ramp);

  vec3 p = normalize(vec3(sin(q.x) , q.y, -cos(q.x)));
  float toSun = dot(p, normalize(uSunDirection));
  color += uSun * uSunVisible * (pow(max(toSun, 0.0), 9.0) * 0.32 + pow(max(toSun, 0.0), 70.0) * 0.55);
  color = mix(color, uSun * 2.6 + 0.5, step(0.9965, toSun) * uSunVisible);

  float star = step(0.9965, hash(cell)) * step(0.05, d.y);
  color += star * uStars * (0.45 + 0.55 * sin(uTime * (1.0 + hash(cell + 3.0) * 3.0) + hash(cell + 9.0) * 6.28)) * vec3(0.9, 0.95, 1.2);

  vec3 m = normalize(uMoonDirection);
  float toMoon = dot(p, m);
  float disc = step(0.9988, toMoon);
  float crater = step(0.7, hash(floor(cell / 3.0))) * 0.14;
  color = mix(color, vec3(1.25, 1.3, 1.45) - crater, disc * uStars);
  color += vec3(0.32, 0.4, 0.75) * pow(max(toMoon, 0.0), 60.0) * 0.5 * uStars;
  gl_FragColor = vec4(color, 1.0);
}`;

/** Sky, clouds and the lights that depend on the hour. */
export class Atmosphere {
  readonly key = new THREE.DirectionalLight('#ffffff', 1);
  readonly lamps = { value: 0 };
  readonly night = { value: 0 };
  /** Direction of the visible disc. */
  readonly disc = new THREE.Vector3();
  private readonly keyDirection = new THREE.Vector3();
  sunVisible = 0;

  private readonly fill = new THREE.HemisphereLight('#ffffff', '#ffffff', 1);
  /** Bounce off the street behind the camera, so whoever is against the light still has a face. */
  private readonly bounce = new THREE.DirectionalLight('#ffffff', 1);
  private readonly fog = new THREE.Fog('#ffffff', 30, 250);
  private readonly sky: THREE.ShaderMaterial;
  private readonly clouds: { mesh: THREE.Mesh; speed: number }[] = [];
  private readonly cloudMaterials: THREE.MeshBasicMaterial[] = [];
  private readonly goal = new THREE.Vector3();
  private readonly a = new THREE.Color();
  private readonly b = new THREE.Color();

  constructor(scene: THREE.Scene) {
    this.sky = new THREE.ShaderMaterial({
      vertexShader: SKY_VERTEX,
      fragmentShader: SKY_FRAGMENT,
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uZenith: { value: new THREE.Color() },
        uHorizon: { value: new THREE.Color() },
        uSun: { value: new THREE.Color() },
        uSunDirection: { value: new THREE.Vector3() },
        uMoonDirection: { value: new THREE.Vector3(0.13, 0.27, -0.95) },
        uStars: { value: 0 },
        uTime: { value: 0 },
        uSunVisible: { value: 1 },
      },
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), this.sky);
    dome.renderOrder = 1; // after the town, so only the pixels nothing covers are shaded
    scene.add(dome);

    for (let i = 0; i < 3; i++) {
      this.cloudMaterials.push(
        new THREE.MeshBasicMaterial({ map: cloudTexture(41 + i * 7), alphaTest: 0.5, fog: false, transparent: true, depthWrite: false })
      );
    }
    for (let i = 0; i < 11; i++) {
      const size = 46 + ((i * 37) % 40);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size * 0.44), this.cloudMaterials[i % 3]);
      mesh.position.set(-190 + i * 38, 42 + ((i * 29) % 48), -205 - ((i * 13) % 30));
      mesh.renderOrder = 2;
      scene.add(mesh);
      this.clouds.push({ mesh, speed: 0.5 + ((i * 7) % 5) * 0.16 });
    }

    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.bias = -0.0006;
    this.key.shadow.normalBias = 0.045;
    this.key.shadow.radius = 2.5;
    Object.assign(this.key.shadow.camera, { left: -21, right: 21, top: 16, bottom: -14, near: 1, far: 80 });
    this.bounce.position.set(2, 5, 14);
    scene.add(this.key, this.key.target, this.fill, this.bounce);
    scene.fog = this.fog;
  }

  private blend(target: THREE.Color, from: string, to: string, k: number) {
    return target.copy(this.a.set(from)).lerp(this.b.set(to), k);
  }

  update(dt: number, time: number, hour: number, wind: number) {
    let i = 0;
    while (i < HOURS.length - 2 && hour >= HOURS[i + 1].at) i++;
    const from = HOURS[i];
    const to = HOURS[i + 1];
    const k = THREE.MathUtils.clamp((hour - from.at) / (to.at - from.at), 0, 1);
    const lerp = (x: number, y: number) => x + (y - x) * k;
    const u = this.sky.uniforms;

    this.blend(u.uZenith.value, from.zenith, to.zenith, k);
    this.blend(u.uHorizon.value, from.horizon, to.horizon, k);
    this.blend(this.key.color, from.sun, to.sun, k);
    this.key.intensity = lerp(from.sunPower, to.sunPower);
    this.keyDirection.fromArray(from.sunDirection).lerp(this.goal.fromArray(to.sunDirection), k).normalize();
    this.disc.fromArray(from.disc).lerp(this.goal.fromArray(to.disc), k).normalize();
    this.key.position.copy(this.keyDirection).multiplyScalar(38);
    this.key.target.position.set(0, 0, -4);
    this.key.position.add(this.key.target.position);

    this.blend(this.fill.color, from.skyFill, to.skyFill, k);
    this.blend(this.fill.groundColor, from.groundFill, to.groundFill, k);
    this.lamps.value = lerp(from.lamps, to.lamps);
    this.fill.intensity = lerp(from.fill, to.fill);
    this.bounce.color.copy(this.fill.color).lerp(this.a.set('#ffc890'), 0.35 + this.lamps.value * 0.3);
    this.bounce.intensity = 0.75 + this.lamps.value * 0.75;
    this.fog.color.copy(u.uHorizon.value);

    this.sunVisible = hour < 0.7 ? 1 : 0;
    u.uSun.value.copy(this.key.color);
    u.uSunDirection.value.copy(this.disc);
    u.uSunVisible.value = hour < 0.55 ? 1 : Math.max(0, (0.7 - hour) / 0.15);
    u.uStars.value = lerp(from.stars, to.stars);
    u.uTime.value = time;

    this.night.value = THREE.MathUtils.smoothstep(hour, 0.5, 0.9);
    for (const material of this.cloudMaterials) this.blend(material.color, from.cloud, to.cloud, k);
    for (const { mesh, speed } of this.clouds) {
      mesh.position.x += dt * speed * (0.7 + wind);
      if (mesh.position.x > 230) mesh.position.x = -230;
    }
  }
}
