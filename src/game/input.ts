import type { Input } from "./sim";
export const input: Input = { left: false, right: false, up: false, down: false, hop: false, tossL: false, tossR: false, toss: false, boost: false, hitch: false };
const map: Record<string, keyof Input> = {
  KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right",
  KeyW: "up", ArrowUp: "up", KeyS: "down", ArrowDown: "down",
  Space: "hop", KeyQ: "tossL", KeyE: "tossR", ShiftLeft: "boost", ShiftRight: "boost",
  KeyF: "toss",
  KeyR: "hitch",
};
export function bindKeyboard() {
  const set = (v: boolean) => (e: KeyboardEvent) => {
    const k = map[e.code]; if (!k) return;
    e.preventDefault(); input[k] = v;
  };
  const d = set(true), u = set(false);
  const blur = () => (Object.keys(input) as (keyof Input)[]).forEach((k) => (input[k] = false));
  window.addEventListener("keydown", d); window.addEventListener("keyup", u); window.addEventListener("blur", blur);
  return () => { window.removeEventListener("keydown", d); window.removeEventListener("keyup", u); window.removeEventListener("blur", blur); };
}
