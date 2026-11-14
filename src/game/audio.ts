import type { SoundEvent } from "./sim";
let ctx: AudioContext | null = null;
let master: GainNode, windGain: GainNode, windFilter: BiquadFilterNode;
let muted = false;
let chainT = 0;

export function initAudio() {
  if (ctx) { void ctx.resume(); return; }
  ctx = new AudioContext();
  master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
  const len = ctx.sampleRate * 2; const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  windFilter = ctx.createBiquadFilter(); windFilter.type = "bandpass"; windFilter.frequency.value = 500; windFilter.Q.value = 0.6;
  windGain = ctx.createGain(); windGain.gain.value = 0;
  src.connect(windFilter).connect(windGain).connect(master); src.start();
}
export function setMuted(m: boolean) { muted = m; if (master) master.gain.value = m ? 0 : 0.5; }
export function isMuted() { return muted; }

function tone(f: number, dur: number, type: OscillatorType = "sine", vol = 0.3, f2?: number, delay = 0) {
  if (!ctx) return; const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(); const g = ctx.createGain(); o.type = type;
  o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur: number, freq: number, vol = 0.4, type: BiquadFilterType = "lowpass") {
  if (!ctx) return; const t = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * dur); const b = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = b.getChannelData(0); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = ctx.createBufferSource(); s.buffer = b; const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = vol; s.connect(f).connect(g).connect(master); s.start(t);
}

export function play(e: SoundEvent) {
  switch (e) {
    case "toss": noise(0.25, 1800, 0.35, "bandpass"); break;
    case "chime": tone(1046, 0.5, "triangle", 0.25); tone(1568, 0.6, "triangle", 0.2, undefined, 0.08); tone(2093, 0.7, "sine", 0.15, undefined, 0.16); break;
    case "good": tone(784, 0.3, "triangle", 0.25); break;
    case "crash": noise(0.6, 900, 0.8); tone(120, 0.4, "sawtooth", 0.3, 40); break;
    case "clang": tone(420, 0.6, "square", 0.12, 380); tone(631, 0.5, "square", 0.08); break;
    case "shatter": noise(0.45, 4000, 0.5, "highpass"); break;
    case "hop": tone(300, 0.15, "sine", 0.15, 600); break;
    case "land": noise(0.1, 300, 0.3); break;
    case "nearmiss": tone(500, 0.25, "sawtooth", 0.08, 1200); break;
    case "zone": tone(523, 0.2, "square", 0.08); tone(784, 0.3, "square", 0.08, undefined, 0.12); break;
  }
}

export function updateAudio(kmh: number, pedaling: boolean, dt: number, running: boolean) {
  if (!ctx) return;
  const w = running ? Math.min(0.5, (kmh / 90) ** 2 * 0.6) : 0;
  windGain.gain.setTargetAtTime(w, ctx.currentTime, 0.1);
  windFilter.frequency.setTargetAtTime(300 + kmh * 15, ctx.currentTime, 0.1);
  if (!running) return;
  chainT += dt * (kmh / 6) * (pedaling ? 1.6 : 0.6);
  if (chainT > 1) { chainT = 0; tone(3200 + Math.random() * 400, 0.025, "square", pedaling ? 0.04 : 0.02); }
}
