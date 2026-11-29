import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useReducer, useRef, useState } from "react";
import { GameScene } from "@/game/Scene";
import { Hud, TouchControls } from "@/game/Hud";
import { newGame, LEVELS, type Game, type LevelId } from "@/game/sim";
import { bindKeyboard, input } from "@/game/input";
import { Building2, Bird, Tractor, Route as RouteIcon, ArrowLeft } from "lucide-react";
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

const panel = "rounded-lg border border-hud-border bg-hud/90 text-hud-foreground shadow-hud backdrop-blur";
const btn = "rounded-lg bg-primary px-8 py-3 font-display text-xl text-primary-foreground shadow-hud";
const levelIcons = { city: Building2, zoo: Bird, village: Tractor, all: RouteIcon };

function GamePage() {
  const g = useRef<Game>(newGame());
  const [run, setRun] = useState(0);
  const [ready, setReady] = useState(false);
  const [level, setLevel] = useState<LevelId>("city");
  const [, tick] = useReducer((x: number) => x + 1, 0);
  const phase = g.current.phase;

  useEffect(() => bindKeyboard(), []);
  useEffect(() => installDebug(() => g.current), []);
  useEffect(() => { const id = setInterval(tick, 150); return () => clearInterval(id); }, []);
  const resetInput = () => { for (const key of Object.keys(input) as (keyof typeof input)[]) input[key] = false; };
  const selectLevel = (next: LevelId) => {
    resetInput(); setLevel(next); g.current = newGame(undefined, next); setReady(false); setRun((r) => r + 1);
  };
  const start = () => { initAudio(); resetInput(); if (g.current.phase !== "start") { g.current = newGame(undefined, g.current.level); setReady(false); setRun((r) => r + 1); } g.current.phase = "run"; tick(); };
  const menu = () => { selectLevel(g.current.level); tick(); };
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
      {phase === "run" && <><Hud g={s} /><TouchControls g={s} /><Button variant="ghost" size="icon" className="absolute right-2 top-52 bg-hud/80 text-hud-foreground sm:right-4" aria-label="Back to levels" title="Back to levels" onClick={menu}><ArrowLeft className="size-4" /></Button></>}
      {!ready && <div className="absolute inset-0 grid place-items-center bg-background font-display text-2xl text-foreground">Pumping the tires…</div>}
      {phase === "start" && (
        <div className="absolute inset-0 grid place-items-center overflow-y-auto bg-hud/30 p-4">
          <div className={`${panel} max-w-xl p-6 text-center`}>
            <p className="font-hud text-sm font-bold uppercase text-primary">Express courier · {s.trackLength / 1000} km · {s.packageCount} parcels</p>
            <h1 className="mt-1 font-display text-5xl leading-none sm:text-6xl">RUSH HOUR <span className="text-primary">RIDER</span></h1>
            <div className="mt-5 grid grid-cols-2 gap-2 text-left">
              {LEVELS.map((item) => { const Icon = levelIcons[item.id]; return <Button key={item.id} variant="ghost" aria-pressed={level === item.id} onClick={() => selectLevel(item.id)} className={`h-auto min-h-16 justify-start gap-3 whitespace-normal rounded-md border p-3 ${level === item.id ? "border-primary bg-primary/15 text-primary" : "border-hud-border bg-hud/60 text-hud-foreground"}`}><Icon className="size-6 shrink-0" /><span><span className="block font-display text-base">{item.name}</span><span className="block text-xs opacity-80">{item.subtitle}</span></span></Button>; })}
            </div>
            <Button className={`${btn} mt-5 h-auto`} onClick={start}>START RIDE</Button>
          </div>
        </div>
      )}
      {(phase === "over" || phase === "win") && (
        <div className="absolute inset-0 grid place-items-center overflow-y-auto bg-hud/50 p-4">
          <div className={`${panel} w-full max-w-md p-6 text-center`}>
            <h2 className={`font-display text-4xl ${phase === "win" ? "text-primary" : "text-destructive"}`}>{phase === "win" ? "DELIVERED!" : s.endReason === "time" ? "TIME'S UP" : "CARGO WRECKED"}</h2>
            <p className="mt-1 text-sm opacity-80">{phase === "win" ? `Finished the route in ${s.time.toFixed(1)}s with a condition bonus.` : s.endReason === "time" ? `You missed the ${Math.min(s.trackLength, s.checkpoint * 600)} m checkpoint. Sprint and keep moving!` : `Your parcels gave out ${Math.round(s.s)} m into the route.`}</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {[["Top Speed", `${Math.round(s.topSpeed)} km/h`], ["Tips Earned", `$${s.tips}`], ["Perfect Deliveries", `${s.perfect} / ${s.delivered}`], ["Risk Score", `${s.riskScore}`]].map(([k, v]) => (
                <div key={k} className="rounded-lg bg-muted/20 p-3"><div className="text-xs uppercase opacity-75">{k}</div><div className="font-display text-2xl">{v}</div></div>
              ))}
            </div>
            <Button className={`${btn} mt-5 h-auto`} onClick={start}>RIDE AGAIN</Button>
            <Button variant="ghost" className="mt-2 w-full text-hud-foreground" onClick={menu}><ArrowLeft className="size-4" />Choose level</Button>
          </div>
        </div>
      )}
    </main>
  );
}
