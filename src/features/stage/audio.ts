export type SoundName =
  | 'shot' | 'enemyshot' | 'cock' | 'jam' | 'tick' | 'fall' | 'ricochet' | 'step' | 'hawk' | 'bell' | 'win' | 'lose'
  | 'menace' | 'slam' | 'aura' | 'timestop' | 'boom' | 'blade' | VoiceName;
type VoiceName = 'round1' | 'round2' | 'round3' | 'round4' | 'round5' | 'ora';
type LoopName = 'wind' | 'night' | 'music' | 'duel';

const VOICES: VoiceName[] = ['round1', 'round2', 'round3', 'round4', 'round5', 'ora'];
const SOUNDS: SoundName[] = [
  'shot', 'enemyshot', 'cock', 'jam', 'tick', 'fall', 'ricochet', 'step', 'hawk', 'bell', 'win', 'lose',
  'menace', 'slam', 'aura', 'timestop', 'boom', 'blade', ...VOICES,
];
const LOOPS: LoopName[] = ['wind', 'night', 'music', 'duel'];
/** What the first round opens with: it starts on the very click that lets us make sound, so it must be ready by then. */
const OPENING: (SoundName | LoopName)[] = ['round1', 'menace', 'slam', 'aura', 'duel'];
const MUTE_KEY = 'typeout-muted';

interface PlayOptions {
  gain?: number;
  rate?: number;
  /** -1 left … 1 right, taken from where the thing is on screen. */
  pan?: number;
  delay?: number;
}

async function load(name: string, context: BaseAudioContext) {
  const response = await fetch(`/assets/audio/${name}.mp3`);
  if (!response.ok) throw new Error(`${response.status}`);
  return context.decodeAudioData(await response.arrayBuffer());
}

/** Browsers only allow sound after a gesture, so all but the opening is loaded once `unlock` is called from one. */
class GameAudio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambience: GainNode | null = null;
  private opening = new Map<string, Promise<AudioBuffer>>();
  private buffers = new Map<string, AudioBuffer>();
  private loops = new Map<LoopName, { source: AudioBufferSourceNode; gain: GainNode }>();
  private awaited = new Map<SoundName, { since: number; options: PlayOptions }>();
  /** What is being said over a scene, which stops with it when it is skipped. */
  private scene = new Set<GainNode>();
  private showdown = false;
  private frozen = false;
  private night = 0;
  private listeners = new Set<() => void>();
  private _muted = false;

  constructor() {
    if (typeof window === 'undefined') return;
    try {
      this._muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      // storage can be blocked; the game just forgets the preference
    }
  }

  get muted() {
    return this._muted;
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  setMuted(muted: boolean) {
    this._muted = muted;
    try {
      localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    } catch {
      // see constructor
    }
    if (this.context && this.master) this.master.gain.setTargetAtTime(muted ? 0 : 0.9, this.context.currentTime, 0.05);
    this.listeners.forEach((l) => l());
  }

  /** An offline context may decode before the player has touched anything. */
  preload() {
    if (this.context || this.opening.size > 0) return;
    const decoder = new OfflineAudioContext(1, 1, 44100);
    for (const name of OPENING) {
      const buffer = load(name, decoder);
      buffer.catch(() => this.opening.delete(name)); // `unlock` will try again
      this.opening.set(name, buffer);
    }
  }

  unlock = () => {
    if (this.context) {
      if (this.context.state === 'suspended') void this.context.resume();
      return;
    }
    const context = new AudioContext();
    this.context = context;
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -8;
    limiter.ratio.value = 8;
    limiter.connect(context.destination);
    this.master = context.createGain();
    this.master.gain.value = this._muted ? 0 : 0.9;
    this.master.connect(limiter);
    this.ambience = context.createGain();
    this.ambience.connect(this.master);

    for (const name of [...SOUNDS, ...LOOPS]) {
      (this.opening.get(name) ?? load(name, context))
        .then((buffer) => {
          this.buffers.set(name, buffer);
          if ((LOOPS as string[]).includes(name)) this.startLoop(name as LoopName, buffer);
          const late = this.awaited.get(name as SoundName);
          this.awaited.delete(name as SoundName);
          // it joins in where it would be by now, so the narrator stays with the picture
          if (late) this.play(name as SoundName, late.options, context.currentTime - late.since);
        })
        .catch((error) => console.warn(`Sound "${name}" is unavailable`, error));
    }
  };

  private startLoop(name: LoopName, buffer: AudioBuffer) {
    const { context, ambience } = this;
    if (!context || !ambience) return;
    this.loops.get(name)?.source.stop();
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    // skip the padding MP3 adds at both ends, which would be heard as a gap
    source.loopStart = 0.06;
    source.loopEnd = buffer.duration - 0.06;
    const gain = context.createGain();
    gain.gain.value = 0;
    source.connect(gain).connect(ambience);
    source.start(0, 0.06);
    this.loops.set(name, { source, gain });
    this.mixLoops();
  }

  private mixLoops() {
    if (!this.context) return;
    const level: Record<LoopName, number> = {
      wind: 0.34 - this.night * 0.2,
      night: this.night * 0.34,
      music: this.showdown ? 0 : 0.2,
      duel: this.showdown ? 0.2 : 0,
    };
    for (const [name, { gain }] of this.loops) {
      if (this.frozen) {
        gain.gain.setTargetAtTime(0, this.context.currentTime, 0.03);
        continue;
      }
      // the showdown theme opens on a hit, so it can't fade in
      const ease = name === 'duel' ? (this.showdown ? 0.01 : 0.5) : name === 'music' && this.showdown ? 0.15 : 1.2;
      gain.gain.setTargetAtTime(level[name], this.context.currentTime, ease);
    }
  }

  /** 0 = wind of the afternoon, 1 = crickets. */
  setNight(amount: number) {
    if (Math.abs(amount - this.night) < 0.02) return;
    this.night = amount;
    this.mixLoops();
  }

  /** Swaps the town's music for the duel's own theme, from its first beat. */
  setShowdown(on: boolean) {
    if (on === this.showdown) return;
    this.showdown = on;
    const theme = this.buffers.get('duel');
    if (on && theme) this.startLoop('duel', theme);
    else this.mixLoops();
  }

  /** Time stands still: wind, crickets and music go silent until it runs again. */
  setFrozen(on: boolean) {
    if (on === this.frozen) return;
    this.frozen = on;
    this.mixLoops();
  }

  /** Cuts off whatever the scene was still saying. */
  hush() {
    this.awaited.clear();
    if (!this.context) return;
    for (const gain of this.scene) gain.gain.setTargetAtTime(0, this.context.currentTime, 0.06);
    this.scene.clear();
  }

  play(name: SoundName, options: PlayOptions = {}, late = 0) {
    const { gain = 1, rate = 1, pan = 0, delay = 0 } = options;
    const { context, master } = this;
    const buffer = this.buffers.get(name);
    if (!context || !master || this._muted) return;
    if (!buffer) {
      this.awaited.set(name, { since: context.currentTime, options });
      return;
    }
    const at = context.currentTime + Math.max(0, delay - late);
    const skipped = Math.max(0, late - delay) * rate;
    if (skipped >= buffer.duration) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    const volume = context.createGain();
    volume.gain.value = gain;
    const panner = context.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    source.connect(volume).connect(panner).connect(master);
    source.start(at, skipped);
    const spoken = (VOICES as string[]).includes(name);
    if (spoken || name === 'menace') {
      this.scene.add(volume);
      source.onended = () => this.scene.delete(volume);
    }
    if (spoken && this.ambience) {
      // the music steps back while someone speaks
      const duck = this.ambience.gain;
      duck.cancelScheduledValues(at);
      duck.setTargetAtTime(0.55, at, 0.05);
      duck.setTargetAtTime(1, at + buffer.duration - skipped, 0.3);
    }
    if ((name === 'shot' || name === 'enemyshot') && this.ambience) {
      // the ear closes for a moment after a shot
      const duck = this.ambience.gain;
      duck.cancelScheduledValues(at);
      duck.setTargetAtTime(0.3, at, 0.01);
      duck.setTargetAtTime(1, at + 0.25, 0.5);
    }
  }
}

export const audio = new GameAudio();
