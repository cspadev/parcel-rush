import type { SoundEvent, Weather } from "./sim";
import heyAsset from "@/assets/audio/pedestrian-hey.ogg.asset.json";
import hornAsset from "@/assets/audio/car-horn.ogg.asset.json";
import rainAsset from "@/assets/audio/rain-loop.ogg.asset.json";
import thunderAsset from "@/assets/audio/thunder.ogg.asset.json";
import dogAsset from "@/assets/audio/dog-bark.ogg.asset.json";
import birdAsset from "@/assets/audio/bird-squawk.ogg.asset.json";

let ctx: AudioContext | null = null;
let master: GainNode, windGain: GainNode, windFilter: BiquadFilterNode, rainGain: GainNode, analyser: AnalyserNode;
let muted = false;
let chainT = 0;
let rainStarted = false;
const buffers = new Map<SoundEvent, AudioBuffer>();
const recordedUrls = { yell: heyAsset.url, honk: hornAsset.url, thunder: thunderAsset.url, bark: dogAsset.url, "flamingo-call": birdAsset.url } satisfies Partial<Record<SoundEvent, string>>;

async function decode(url: string) {
  if (!ctx) throw new Error("Audio is not initialized");
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Audio request failed: ${response.status}`);
  return ctx.decodeAudioData(await response.arrayBuffer());
}

function startRain(buffer: AudioBuffer) {
  if (!ctx || rainStarted) return;
  rainStarted = true;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.connect(rainGain);
  source.start();
}

export function initAudio() {
  if (ctx) { void ctx.resume(); return; }
  ctx = new AudioContext();
  master = ctx.createGain(); master.gain.value = 0.5;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -8; limiter.knee.value = 6; limiter.ratio.value = 12; limiter.attack.value = 0.003; limiter.release.value = 0.25;
  analyser = ctx.createAnalyser(); analyser.fftSize = 512;
  master.connect(limiter).connect(analyser).connect(ctx.destination);
  rainGain = ctx.createGain(); rainGain.gain.value = 0; rainGain.connect(master);
  const len = ctx.sampleRate * 2; const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  windFilter = ctx.createBiquadFilter(); windFilter.type = "bandpass"; windFilter.frequency.value = 500; windFilter.Q.value = 0.6;
  windGain = ctx.createGain(); windGain.gain.value = 0;
  src.connect(windFilter).connect(windGain).connect(master); src.start();
  for (const [event, url] of Object.entries(recordedUrls) as [SoundEvent, string][]) {
    void decode(url).then((buffer) => buffers.set(event, buffer)).catch(() => undefined);
  }
  void decode(rainAsset.url).then(startRain).catch(() => undefined);
}

export function setMuted(m: boolean) {
  muted = m;
  if (master && ctx) master.gain.setTargetAtTime(m ? 0 : 0.5, ctx.currentTime, 0.025);
}
export function isMuted() { return muted; }

export function audioLevels() {
  if (!analyser) return { peak: 0, rms: 0 };
  const samples = new Float32Array(analyser.fftSize);
  analyser.getFloatTimeDomainData(samples);
  let peak = 0, sum = 0;
  for (const sample of samples) { peak = Math.max(peak, Math.abs(sample)); sum += sample * sample; }
  return { peak, rms: Math.sqrt(sum / samples.length) };
}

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

function recording(event: SoundEvent, volume: number, rate = 1) {
  const buffer = buffers.get(event);
  if (!ctx || !buffer) return false;
  const source = ctx.createBufferSource(); const gain = ctx.createGain();
  source.buffer = buffer; gain.gain.value = volume; source.playbackRate.value = rate;
  source.connect(gain).connect(master); source.start();
  return true;
}

export function play(e: SoundEvent) {
  if (e === "bark") {
    if (!recording(e, 0.95)) { noise(0.22, 900, 0.25, "bandpass"); tone(165, 0.24, "sawtooth", 0.15, 85); }
    return;
  }
  if (e === "goose-call") {
    // Nasal honk fallback: no suitable CC0 goose recording could be downloaded.
    tone(210, 0.4, "sawtooth", 0.18, 120); tone(420, 0.32, "triangle", 0.1, 270);
    noise(0.18, 1100, 0.1, "bandpass");
    return;
  }
  if (e === "flamingo-call") {
    if (!recording(e, 0.85, 0.9)) { tone(650, 0.35, "sawtooth", 0.12, 310); noise(0.2, 1600, 0.15, "bandpass"); }
    return;
  }
  if (e === "honk") {
    if (!recording(e, 0.75)) { tone(370, 0.38, "square", 0.12); tone(440, 0.34, "square", 0.09); }
    return;
  }
  if (e === "yell") {
    if (!recording(e, 0.85)) { tone(190, 0.32, "sawtooth", 0.12, 115); tone(285, 0.24, "square", 0.04, 160); }
    return;
  }
  if (e === "thunder") {
    if (!recording(e, 0.9)) { noise(1.8, 420, 0.7); tone(72, 1.4, "sawtooth", 0.16, 34); }
    return;
  }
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

export function updateAudio(kmh: number, pedaling: boolean, dt: number, running: boolean, weather: Weather = "sun") {
  if (!ctx) return;
  const w = running ? Math.min(0.5, (kmh / 90) ** 2 * 0.6) : 0;
  windGain.gain.setTargetAtTime(w, ctx.currentTime, 0.1);
  windFilter.frequency.setTargetAtTime(300 + kmh * 15, ctx.currentTime, 0.1);
  rainGain.gain.setTargetAtTime(running ? weather === "storm" ? 0.65 : weather === "rain" ? 0.42 : 0 : 0, ctx.currentTime, 0.5);
  if (!running) return;
  chainT += dt * (kmh / 6) * (pedaling ? 1.6 : 0.6);
  if (chainT > 1) { chainT = 0; tone(3200 + Math.random() * 400, 0.025, "square", pedaling ? 0.04 : 0.02); }
}
