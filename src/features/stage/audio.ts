export type SoundName =
  | 'shot' | 'enemyshot' | 'cock' | 'jam' | 'tick' | 'fall' | 'ricochet' | 'step' | 'hawk' | 'bell' | 'win' | 'lose';
type LoopName = 'wind' | 'night' | 'music';

const SOUNDS: SoundName[] = ['shot', 'enemyshot', 'cock', 'jam', 'tick', 'fall', 'ricochet', 'step', 'hawk', 'bell', 'win', 'lose'];
const LOOPS: LoopName[] = ['wind', 'night', 'music'];
const MUTE_KEY = 'typeout-muted';

interface PlayOptions {
  gain?: number;
  rate?: number;
  /** -1 left … 1 right, taken from where the thing is on screen. */
  pan?: number;
  delay?: number;
}

/** Browsers only allow sound after a gesture, so nothing is loaded until `unlock` is called from one. */
class GameAudio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambience: GainNode | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private loops = new Map<LoopName, GainNode>();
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
      fetch(`/assets/audio/${name}.mp3`)
        .then((response) => {
          if (!response.ok) throw new Error(`${response.status}`);
          return response.arrayBuffer();
        })
        .then((data) => context.decodeAudioData(data))
        .then((buffer) => {
          this.buffers.set(name, buffer);
          if ((LOOPS as string[]).includes(name)) this.startLoop(name as LoopName, buffer);
        })
        .catch((error) => console.warn(`Sound "${name}" is unavailable`, error));
    }
  };

  private startLoop(name: LoopName, buffer: AudioBuffer) {
    const { context, ambience } = this;
    if (!context || !ambience) return;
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
    this.loops.set(name, gain);
    this.mixLoops();
  }

  private mixLoops() {
    if (!this.context) return;
    const level: Record<LoopName, number> = { wind: 0.34 - this.night * 0.2, night: this.night * 0.34, music: 0.2 };
    for (const [name, gain] of this.loops) gain.gain.setTargetAtTime(level[name], this.context.currentTime, 1.2);
  }

  /** 0 = wind of the afternoon, 1 = crickets. */
  setNight(amount: number) {
    if (Math.abs(amount - this.night) < 0.02) return;
    this.night = amount;
    this.mixLoops();
  }

  play(name: SoundName, { gain = 1, rate = 1, pan = 0, delay = 0 }: PlayOptions = {}) {
    const { context, master } = this;
    const buffer = this.buffers.get(name);
    if (!context || !master || !buffer || this._muted) return;
    const at = context.currentTime + delay;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    const volume = context.createGain();
    volume.gain.value = gain;
    const panner = context.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    source.connect(volume).connect(panner).connect(master);
    source.start(at);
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
