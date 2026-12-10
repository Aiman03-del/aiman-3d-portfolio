// Ambient sound zones, fully synthesized with WebAudio — no audio
// files, no downloads, nothing to license. Starts only on the
// visitor's click (no autoplay). Zones follow journey progress:
//   road      wind + occasional birdsong chirps
//   door      a soft creak as the camera crosses the main door
//   hall      HAUNTED DRONE inside the palace (owner's choice, the
//             06-haunted-drone style) — low detuned minor drone,
//             slow breathing noise, rare distant swells. NO piano.
//   cinema    projector hum + film clicks over the same drone
//   guestbook night crickets (Room 3)
//   finale    high wind + distant plane rumble
export type Zone = "road" | "hall" | "cinema" | "guestbook" | "finale";

export function zoneForProgress(p: number): Zone {
  if (p < 0.21) return "road";
  if (p < 0.375) return "hall";
  if (p < 0.475) return "cinema";
  if (p < 0.785) return "hall";
  if (p < 0.885) return "guestbook";
  return "finale";
}

class AmbientEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private zoneGains = new Map<Zone, GainNode>();
  private timer: number | null = null;
  private zone: Zone = "road";
  private creakedDoors = new Set<number>();

  get running() {
    return !!this.ctx;
  }

  start() {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(ctx.destination);

    // shared looped noise buffer for wind / hum / room tone
    const len = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02; // pinkish
      data[i] = last * 3.2;
    }
    const noise = (type: BiquadFilterType, freq: number, q = 0.6) => {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = freq;
      filter.Q.value = q;
      src.connect(filter);
      src.start();
      return filter;
    };

    const mkZone = (zone: Zone, build: (out: GainNode) => void) => {
      const g = ctx.createGain();
      g.gain.value = 0;
      g.connect(this.master!);
      this.zoneGains.set(zone, g);
      build(g);
    };

    mkZone("road", (out) => {
      const wind = noise("bandpass", 480, 0.4);
      const wg = ctx.createGain(); wg.gain.value = 0.5;
      wind.connect(wg); wg.connect(out);
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
      const lfoG = ctx.createGain(); lfoG.gain.value = 190;
      lfo.connect(lfoG); lfoG.connect((wind as BiquadFilterNode).frequency);
      lfo.start();
    });
    mkZone("hall", (out) => {
      // haunted drone: low root + minor-second shimmer + fifth,
      // slow LFO breathing so it never sits still
      const tone = noise("lowpass", 160);
      const tg = ctx.createGain(); tg.gain.value = 0.22;
      tone.connect(tg); tg.connect(out);
      for (const [f, v] of [[55, 0.075], [58.27, 0.045], [82.41, 0.04], [110, 0.03], [116.54, 0.018]] as const) {
        const o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = f;
        const g = ctx.createGain(); g.gain.value = v;
        const lfo = ctx.createOscillator(); lfo.frequency.value = 0.05 + f / 4000;
        const lfoG = ctx.createGain(); lfoG.gain.value = v * 0.55;
        lfo.connect(lfoG); lfoG.connect(g.gain);
        o.connect(g); g.connect(out); o.start(); lfo.start();
      }
      // faint high dissonant partial, like a far-off organ pipe
      const o = ctx.createOscillator(); o.type = "triangle"; o.frequency.value = 466.16;
      const g = ctx.createGain(); g.gain.value = 0.006;
      o.connect(g); g.connect(out); o.start();
    });
    mkZone("cinema", (out) => {
      const hum = noise("bandpass", 900, 2.2);
      const hg = ctx.createGain(); hg.gain.value = 0.07;
      hum.connect(hg); hg.connect(out);
      const o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = 96;
      const g = ctx.createGain(); g.gain.value = 0.02;
      o.connect(g); g.connect(out); o.start();
      // haunted drone continues under the projector
      for (const [f, v] of [[55, 0.05], [58.27, 0.03], [82.41, 0.026]] as const) {
        const d = ctx.createOscillator(); d.type = "sine"; d.frequency.value = f;
        const dg = ctx.createGain(); dg.gain.value = v;
        d.connect(dg); dg.connect(out); d.start();
      }
    });
    mkZone("guestbook", (out) => {
      const tone = noise("lowpass", 180);
      const tg = ctx.createGain(); tg.gain.value = 0.1;
      tone.connect(tg); tg.connect(out);
    });
    mkZone("finale", (out) => {
      const wind = noise("bandpass", 700, 0.35);
      const wg = ctx.createGain(); wg.gain.value = 0.65;
      wind.connect(wg); wg.connect(out);
      const rumble = noise("lowpass", 120);
      const rg = ctx.createGain(); rg.gain.value = 0.5;
      rumble.connect(rg); rg.connect(out);
    });

    // sparse scheduled events per zone (birds / drone swells / clicks / crickets)
    this.timer = window.setInterval(() => this.tick(), 420);
  }

  stop() {
    if (this.timer) window.clearInterval(this.timer);
    this.timer = null;
    if (this.ctx) void this.ctx.close();
    this.ctx = null;
    this.zoneGains.clear();
    this.creakedDoors.clear();
  }

  setProgress(p: number) {
    if (!this.ctx) return;
    const zone = zoneForProgress(p);
    if (zone !== this.zone) {
      this.zone = zone;
      const t = this.ctx.currentTime;
      for (const [z, g] of this.zoneGains) {
        g.gain.cancelScheduledValues(t);
        g.gain.linearRampToValueAtTime(z === zone ? 1 : 0, t + 1.6);
      }
    }
    // door creak as EACH palace door swings open (panels open over
    // cross-0.028 .. cross-0.008 in the scene; creak at the start)
    const crosses = [0.202, 0.378, 0.488, 0.556, 0.638, 0.713, 0.783];
    crosses.forEach((cross, i) => {
      const openStart = cross - 0.028;
      if (p >= openStart && p < cross + 0.01 && !this.creakedDoors.has(i)) {
        this.creakedDoors.add(i);
        this.creak();
      }
      if (p < openStart - 0.03) this.creakedDoors.delete(i);
    });
  }

  private env(freq: number, type: OscillatorType, peak: number, dur: number, glideTo?: number) {
    if (!this.ctx || !this.master) return;
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, ctx.currentTime);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, ctx.currentTime + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, ctx.currentTime);
    g.gain.linearRampToValueAtTime(peak, ctx.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    o.connect(g); g.connect(this.master);
    o.start(); o.stop(ctx.currentTime + dur + 0.05);
  }

  private creak() {
    // slow bending sawtooth through a narrow filter = old door
    if (!this.ctx || !this.master) return;
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(140, ctx.currentTime);
    o.frequency.linearRampToValueAtTime(82, ctx.currentTime + 1.1);
    const f = ctx.createBiquadFilter();
    f.type = "bandpass"; f.frequency.value = 620; f.Q.value = 9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, ctx.currentTime);
    g.gain.linearRampToValueAtTime(0.06, ctx.currentTime + 0.25);
    g.gain.linearRampToValueAtTime(0, ctx.currentTime + 1.2);
    o.connect(f); f.connect(g); g.connect(this.master);
    o.start(); o.stop(ctx.currentTime + 1.3);
  }

  private tick() {
    if (!this.ctx) return;
    const r = Math.random();
    switch (this.zone) {
      case "road":
        if (r < 0.32) {
          const base = 2400 + Math.random() * 1400;
          this.env(base, "sine", 0.028, 0.16, base * 1.35);
          setTimeout(() => this.env(base * 1.15, "sine", 0.02, 0.13, base * 0.9), 170);
        }
        break;
      case "hall":
        if (r < 0.1) {
          // rare distant swell in the drone — no piano, ever
          this.env(110, "sine", 0.035, 4.5, 103.8);
          this.env(220, "triangle", 0.008, 3.5, 207.7);
        }
        break;
      case "cinema":
        if (r < 0.75) this.env(1500 + Math.random() * 600, "square", 0.006, 0.03);
        break;
      case "guestbook":
        if (r < 0.55) {
          const base = 4200 + Math.random() * 500;
          for (let i = 0; i < 3; i++)
            setTimeout(() => this.env(base, "sine", 0.016, 0.07), i * 110);
        }
        break;
      case "finale":
        if (r < 0.12) this.env(1900, "sine", 0.012, 0.2, 2600);
        break;
    }
  }
}

export const ambient = new AmbientEngine();
