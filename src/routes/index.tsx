import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useReducer, useRef, useState } from "react";
import { GameScene } from "@/game/Scene";
import { Hud, TouchControls } from "@/game/Hud";
import { newGame, START_PACKAGES, type Game } from "@/game/sim";
import { bindKeyboard } from "@/game/input";
import { initAudio } from "@/game/audio";
import { Button } from "@/components/ui/button";
import { installDebug } from "@/game/debug";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Rush Hour Rider — 3D Bike Delivery Game" },
      { name: "description", content: "Bomb downhill on a bike, dodge flamingos and traffic, and toss parcels for tips in this Paperboy-inspired 3D arcade game." },
      { property: "og:title", content: "Rush Hour Rider — 3D Bike Delivery Game" },
      { property: "og:description", content: "Risk, speed and slapstick parcel tossing across five roller-coaster zones." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: GamePage,
});

const panel = "rounded-2xl border border-hud-border bg-hud/90 text-hud-foreground shadow-hud backdrop-blur";
const btn = "rounded-xl bg-primary px-8 py-3 font-display text-xl text-primary-foreground shadow-hud transition hover:scale-105 active:scale-95";

function GamePage() {
  const g = useRef<Game>(newGame());
  const [run, setRun] = useState(0);
  const [ready, setReady] = useState(false);
  const [, tick] = useReducer((x: number) => x + 1, 0);
  const phase = g.current.phase;

  useEffect(() => bindKeyboard(), []);
  useEffect(() => installDebug(() => g.current), []);
  useEffect(() => { const id = setInterval(tick, 150); return () => clearInterval(id); }, []);
  const start = () => { initAudio(); if (g.current.phase !== "start") { g.current = newGame(); setRun((r) => r + 1); } g.current.phase = "run"; tick(); };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const p = g.current.phase;
      if ((p === "start" && (e.code === "Enter" || e.code === "Space")) || ((p === "over" || p === "win") && (e.code === "KeyR" || e.code === "Enter"))) start();
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, []);

  const s = g.current;
  return (
    <main className="relative h-dvh w-full overflow-hidden bg-background font-hud" data-scene-ready={ready ? "" : undefined}>
      <GameScene key={run} g={s} onReady={() => setReady(true)} />
      {phase === "run" && <><Hud g={s} /><TouchControls /></>}
      {!ready && <div className="absolute inset-0 grid place-items-center bg-background font-display text-2xl text-foreground">Pumping the tires…</div>}
      {phase === "start" && (
        <div className="absolute inset-0 grid place-items-center overflow-y-auto bg-hud/30 p-4">
          <div className={`${panel} max-w-xl p-6 text-center`}>
            <p className="font-hud text-sm font-bold uppercase tracking-widest text-primary">Express courier · 5 zones · {START_PACKAGES} parcels</p>
            <h1 className="mt-1 font-display text-5xl leading-none sm:text-6xl">RUSH HOUR <span className="text-primary">RIDER</span></h1>
            <p className="mt-3 text-sm opacity-90">Bomb down the boulevard, hop the plaza, outrun the geese and survive the zoo. Cut it close for a bigger risk multiplier — but every crash dents your cargo.</p>
            <div className="mt-4 grid grid-cols-2 gap-2 text-left text-sm">
              {[["A / D  ◀ ▶", "Lean & weave"], ["W / S", "Pedal / brake"], ["Space", "Bunny hop"], ["Q / E", "Toss left / right"], ["Shift / ⚡", "Stand & sprint"]].map(([k, v]) => (
                <div key={k} className="rounded-lg bg-muted/20 px-3 py-2"><span className="font-display text-primary">{k}</span><br />{v}</div>
              ))}
            </div>
            <p className="mt-3 text-xs opacity-80">Throw when the target ring glows <span className="font-bold text-good">green</span>. Toss mid-hop for an Airborne Stunt ×2.</p>
            <Button className={`${btn} mt-5 h-auto`} onClick={start}>START RIDE</Button>
            <p className="mt-2 text-xs opacity-60">Press Enter to start</p>
          </div>
        </div>
      )}
      {(phase === "over" || phase === "win") && (
        <div className="absolute inset-0 grid place-items-center overflow-y-auto bg-hud/50 p-4">
          <div className={`${panel} w-full max-w-md p-6 text-center`}>
            <h2 className={`font-display text-4xl ${phase === "win" ? "text-primary" : "text-destructive"}`}>{phase === "win" ? "DELIVERED!" : "CARGO WRECKED"}</h2>
            <p className="mt-1 text-sm opacity-80">{phase === "win" ? `Finished the route in ${s.time.toFixed(1)}s with a condition bonus.` : `Your parcels gave out ${Math.round(s.s)} m into the route.`}</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {[["Top Speed", `${Math.round(s.topSpeed)} km/h`], ["Tips Earned", `$${s.tips}`], ["Perfect Deliveries", `${s.perfect} / ${s.delivered}`], ["Risk Score", `${s.riskScore}`]].map(([k, v]) => (
                <div key={k} className="rounded-lg bg-muted/20 p-3"><div className="text-xs uppercase opacity-75">{k}</div><div className="font-display text-2xl">{v}</div></div>
              ))}
            </div>
            <Button className={`${btn} mt-5 h-auto`} onClick={start}>RIDE AGAIN</Button>
            <p className="mt-2 text-xs opacity-60">Press R to restart</p>
          </div>
        </div>
      )}
    </main>
  );
}
