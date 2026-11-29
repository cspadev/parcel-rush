import { step, type Game } from "./sim";
import { input } from "./input";
import { audioLevels } from "./audio";

export function installDebug(getGame: () => Game) {
  if (!import.meta.env.DEV) return;
  const debug = {
    get state() { const g = getGame(); return { s: g.s, v: g.v, phase: g.phase, level: g.level, trackLength: g.trackLength, packages: g.packages, delivered: g.delivered, lastToss: g.lastToss, boostTime: g.boostTime, cooldown: g.boostCooldown, damage: g.damage, weather: g.weather, weatherTime: g.weatherTime, lightning: g.lightning, checkpoint: g.checkpoint, checkpointTime: g.checkpointTime, endReason: g.endReason }; },
    get towing() { return { attached: getGame().towing, cars: getGame().obstacles.filter((o) => o.towStop !== undefined) }; },
    get audio() { return audioLevels(); },
    sim(seconds: number) { for (let i = 0; i < Math.min(seconds, 120) * 60; i++) step(getGame(), input, 1 / 60); },
    set(values: Partial<Game>) { Object.assign(getGame(), values); },
  };
  Object.assign(window, { __game: debug });
  return () => { Reflect.deleteProperty(window, "__game"); };
}