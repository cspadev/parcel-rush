import { cn } from "@/lib/utils";
import { useEffect, useReducer } from "react";
import { Package, Gauge, Star, Volume2, VolumeX, MapPin, Check, Circle, Zap, ArrowUp, ArrowDown, ArrowLeft, ArrowRight, Timer, Sun, CloudRain, CloudLightning, AlertTriangle, Hand } from "lucide-react";
import { Button } from "@/components/ui/button";
import { type Game, SWEET, GREEN, YELLOW, BOOST_DURATION, CHECKPOINT_INTERVAL, LOW_TIME_WARNING, slope, worldName, assistedDelivery, hitchCandidate } from "./sim";
import { input } from "./input";
import { isMuted, setMuted } from "./audio";
import type { Input } from "./sim";
import { upcomingDelivery } from "./presentation";

const panel = "rounded-lg border border-hud-border bg-hud/85 text-hud-foreground backdrop-blur-sm shadow-hud";
const TNAME = { mailbox: "Mailbox", porch: "Shop Porch", kiosk: "Zoo Kiosk" };

function Speedo({ kmh, heat, combo }: { kmh: number; heat: number; combo: number }) {
  const r = 54, c = 2 * Math.PI * r, arc = 0.75;
  const frac = Math.min(1, kmh / 160);
  return (
    <div className={cn(panel, "relative grid size-28 place-items-center rounded-full sm:size-44")}>
      <svg viewBox="0 0 128 128" className="absolute inset-0 size-full -rotate-[225deg]">
        <circle cx="64" cy="64" r={r} fill="none" strokeWidth="9" className="stroke-muted/40" strokeDasharray={`${c * arc} ${c}`} />
        <circle cx="64" cy="64" r={r} fill="none" strokeWidth="9" strokeLinecap="round" className={heat > 0.6 ? "stroke-heat" : "stroke-speed"} strokeDasharray={`${c * arc * frac} ${c}`} />
        <circle cx="64" cy="64" r={r - 9} fill="none" strokeWidth="3" className="stroke-heat" strokeDasharray={`${c * 0.7 * arc * heat} ${c}`} opacity={0.8} />
      </svg>
      <div className="text-center leading-none">
        <div className="font-display text-4xl sm:text-5xl tabular-nums">{Math.round(kmh)}</div>
        <div className="text-sm opacity-80">km/h</div>
        <div className="mt-1 flex items-center justify-center gap-1 text-sm font-bold"><Gauge className="size-3.5" />x{combo}</div>
      </div>
    </div>
  );
}

export function Hud({ g }: { g: Game }) {
  const [, tick] = useReducer((x: number) => x + 1, 0);
  useEffect(() => { const id = setInterval(tick, 66); return () => clearInterval(id); }, []);
  const kmh = g.v * 3.6;
  const t = upcomingDelivery(g);
  const dz = t ? t.s - g.s : 0;
  const prog = g.s / g.trackLength;
  const speedBonus = kmh > 60 ? 0.8 : kmh > 40 ? 0.4 : 0;
  const inRange = assistedDelivery(g);
  const refill = g.refills.find((r) => !r.collected);
  const checkpointS = Math.min(g.trackLength, g.checkpoint * CHECKPOINT_INTERVAL);
  const checkpointSeconds = Math.ceil(g.checkpointTime);
  const lowTime = g.checkpointTime <= LOW_TIME_WARNING;
  const WeatherIcon = g.weather === "sun" ? Sun : g.weather === "rain" ? CloudRain : CloudLightning;
  return (
    <div className="pointer-events-none absolute inset-0 select-none p-2 font-hud sm:p-4">
      <div className="speed-lines absolute inset-0" style={{ opacity: Math.max(0, g.heat * 0.9 - 0.1) }} />
      <div className="relative flex items-start justify-between gap-2">
        <div className={`${panel} w-48 p-2 text-xs sm:w-60 sm:p-2.5 sm:text-sm`}>
          <div className="flex items-center gap-1.5 font-display text-base text-primary"><MapPin className="size-4" />DELIVER THE PACKAGE</div>
          <div className="font-bold">{t ? `${TNAME[t.kind]} · ${t.side < 0 ? "left" : "right"} · ${Math.max(0, Math.round(dz))} m` : "Ride to the next drop"}</div>
          <div className="mt-1 text-xs opacity-75">{worldName(g)}</div>
          {slope(g.s, g.level) < -0.3 && <div className="mt-1 font-bold text-heat">STEEP DESCENT · {Math.round(-slope(g.s, g.level) * 100)}% GRADE</div>}
          {slope(g.s, g.level) > 0.05 && <div className="mt-1 font-bold text-speed">UPHILL · {Math.round(slope(g.s, g.level) * 100)}% GRADE</div>}
          {(g.towing !== null || hitchCandidate(g)) && <div className="mt-1 flex items-center gap-1 font-bold text-primary"><Hand className="size-4" />{g.towing !== null ? "HOLDING ON" : "HITCH · HOLD SHIFT"}</div>}
          <ul className="mt-1.5 hidden space-y-0.5 text-xs sm:block">
            <li className="flex items-center gap-1.5">{kmh >= 40 ? <Check className="size-3 text-good" /> : <Circle className="size-3" />}Stay above 40 km/h</li>
            <li className="flex items-center gap-1.5">{g.damage < 50 ? <Check className="size-3 text-good" /> : <Circle className="size-3" />}Avoid major damage</li>
            <li className="flex items-center gap-1.5"><Circle className="size-3" />Time {g.time.toFixed(1)}s</li>
          </ul>
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className={`${panel} w-36 p-2 text-xs sm:w-56 sm:p-2.5 sm:text-sm`}>
            <div className="flex items-center justify-between font-display"><span className="flex items-center gap-1"><Star className="size-4 fill-primary text-primary" />RISK BONUS</span><span className="text-xl text-primary">{g.risk.toFixed(2)}x</span></div>
            <div className="mt-1 hidden grid-cols-[1fr_auto] gap-x-2 text-xs sm:grid">
              <span>Near Misses</span><span className="text-primary">{g.nearMisses}</span>
              <span>Delivery Combo</span><span className="text-primary">x{g.combo}</span>
              <span>High Speed</span><span className="text-primary">+{speedBonus.toFixed(1)}x</span>
              <span>Risk Score</span><span className="text-primary">{g.riskScore}</span>
            </div>
          </div>
          <div className={`${panel} flex items-center gap-3 px-3 py-1.5 text-sm font-bold`}>
            <span className="flex items-center gap-1"><Package className="size-4" />{g.packages}/{g.packageCount}</span>
            <span className="text-good">${g.tips}</span>
          </div>
          {refill && <div className="rounded-md bg-hud/85 px-2 py-1 text-xs font-bold text-speed">REFILL · {Math.max(0, Math.round(refill.s - g.s))} m</div>}
          <Button variant="ghost" size="icon" className="pointer-events-auto rounded-md bg-hud/80 text-hud-foreground" onClick={() => { setMuted(!isMuted()); tick(); }} aria-label="Toggle sound">
            {isMuted() ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
          </Button>
        </div>
      </div>

      <div className={`${panel} absolute left-1/2 top-[7.6rem] w-48 -translate-x-1/2 px-2.5 py-1.5 sm:top-2 sm:w-56`} role="status" aria-live="polite">
        <div className="flex items-center justify-between gap-2 text-xs font-bold">
          <span className="flex items-center gap-1.5"><Timer className="size-4 text-speed" />{Math.max(0, Math.round(checkpointS - g.s))} m TO CHECKPOINT</span>
          <span className={`font-display text-lg tabular-nums ${lowTime ? "text-destructive" : "text-hud-foreground"}`}>0:{String(checkpointSeconds).padStart(2, "0")}</span>
        </div>
        <div className="mt-0.5 whitespace-nowrap text-center text-[11px] font-bold">
          {lowTime ? <span className="flex items-center justify-center gap-1 text-destructive"><AlertTriangle className="size-3.5" />TIME RUNNING LOW</span> : <span className="flex items-center justify-center gap-1 opacity-75"><WeatherIcon className="size-3.5" />{g.weather === "sun" ? "SUNNY" : g.weather === "rain" ? "RAIN" : "THUNDERSTORM"}</span>}
        </div>
      </div>

      {/* popups */}
      <div className="absolute left-1/2 top-[30%] flex -translate-x-1/2 flex-col items-center gap-1">
        {g.popups.slice(-4).map((p) => (
          <div key={p.id} className={`popup font-display text-xl sm:text-3xl ${p.tone === "bad" ? "text-destructive" : p.tone === "great" ? "text-primary" : p.tone === "info" ? "text-hud-foreground" : "text-good"}`}>{p.text}</div>
        ))}
      </div>

      {/* timing meter */}
      {t && dz <= 55 && (
        <div className={`${panel} absolute bottom-48 left-1/2 w-72 -translate-x-1/2 p-2 sm:bottom-10`}>
          <div className="mb-1 flex justify-between text-xs font-bold text-good"><span>{t.side < 0 ? "◀" : ""}</span><span>{inRange ? (t.side < 0 ? "LOCKED · ◀ + SPACE" : "LOCKED · SPACE + ▶") : "NEXT DROP-OFF"}</span><span>{t.side > 0 ? "▶" : ""}</span></div>
          <div className="relative h-3 overflow-hidden rounded-full bg-primary">
            {(() => { const toX = (d: number) => `${(1 - (d + 8) / 63) * 100}%`; return (<>
              <div className="absolute inset-y-0 bg-good" style={{ left: toX(SWEET + GREEN), right: `calc(100% - ${toX(SWEET - GREEN)})` }} />
              <div className="absolute -top-1 h-5 w-1.5 rounded bg-hud-foreground" style={{ left: `clamp(0%, ${toX(dz)}, calc(100% - 6px))` }} />
            </>); })()}
          </div>
          {g.y > 0.25 && <div className="mt-1 text-center text-xs font-bold text-primary">AIRBORNE — STUNT TOSS ×2</div>}
        </div>
      )}

      <div className="absolute bottom-2 left-2 sm:bottom-4 sm:left-4 pointer-coarse:bottom-44">
        <Speedo kmh={kmh} heat={g.heat} combo={g.combo} />
        <div className={`${panel} mt-2 w-28 p-2 sm:w-44`}>
          <div className="flex items-center justify-between gap-1 text-xs font-bold"><Zap className="size-3.5 text-primary" /><span>{g.boostTime > 0 ? "SPRINT!" : g.boostCooldown > 0 ? `${Math.ceil(g.boostCooldown)}s` : "SPRINT"}</span><span className="hidden text-primary sm:inline">SHIFT</span></div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted/30"><div className="h-full bg-primary transition-[width]" style={{ width: `${g.boostTime > 0 ? g.boostTime / BOOST_DURATION * 100 : Math.max(0, 1 - g.boostCooldown / 8.4) * 100}%` }} /></div>
        </div>
      </div>
      <div className="absolute bottom-2 right-2 flex flex-col items-end gap-2 sm:bottom-4 sm:right-4 pointer-coarse:bottom-44">
        <div className={cn(panel, "relative size-20 rounded-full sm:size-28")}>
          <svg viewBox="0 0 100 100" className="size-full">
            <path d="M50 92 C 30 75, 70 60, 50 45 S 35 20, 50 8" fill="none" strokeWidth="5" className="stroke-primary" strokeLinecap="round" />
            {Array.from({ length: 5 }, (_, i) => <circle key={i} cx={50} cy={92 - i * 21} r="2.5" className="fill-hud-foreground" />)}
            <circle cx={50 + Math.sin(prog * 9) * 10} cy={92 - prog * 84} r="5" className="fill-speed stroke-hud stroke-2" />
          </svg>
        </div>
        <div className={`${panel} w-44 p-2 sm:w-56`}>
          <div className="flex justify-between text-xs font-bold"><span className="flex items-center gap-1"><Package className="size-3.5" />PACKAGE DAMAGE</span><span>{Math.round(g.damage)}%</span></div>
          <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-muted/40"><div className={`h-full ${g.damage > 60 ? "bg-destructive" : g.damage > 30 ? "bg-primary" : "bg-good"}`} style={{ width: `${g.damage}%` }} /></div>
        </div>
      </div>
    </div>
  );
}

function TouchBtn({ k, label, children, className = "" }: { k: keyof Input; label: string; children: React.ReactNode; className?: string }) {
  const on = (v: boolean) => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault(); input[k] = v;
    if (v) e.currentTarget.setPointerCapture(e.pointerId);
  };
  return (
    <Button variant="ghost" aria-label={label} title={label} onPointerDown={on(true)} onPointerUp={on(false)} onPointerCancel={on(false)} onLostPointerCapture={on(false)}
      className={`grid size-16 touch-none place-items-center rounded-full border-2 border-hud-border bg-hud/70 p-0 font-display text-lg text-hud-foreground active:bg-primary active:text-primary-foreground ${className}`}>{children}</Button>
  );
}

export function TouchControls({ g }: { g: Game }) {
  return (
    <div className="pointer-events-auto absolute inset-x-0 bottom-0 hidden items-end justify-between gap-2 p-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] pointer-coarse:flex">
      <div className="grid grid-cols-2 gap-1.5">
        <TouchBtn k="up" label="Pedal"><ArrowUp /></TouchBtn><TouchBtn k="down" label="Brake"><ArrowDown /></TouchBtn>
        <TouchBtn k="left" label="Steer left"><ArrowLeft /></TouchBtn><TouchBtn k="right" label="Steer right"><ArrowRight /></TouchBtn>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <TouchBtn k="alt" label={g.towing !== null || hitchCandidate(g) ? "Hold on to car" : "Sprint"} className="size-20">{g.towing !== null || hitchCandidate(g) ? <span className="flex flex-col items-center text-xs"><Hand className="size-6" />HITCH</span> : <span className="flex flex-col items-center text-xs"><Zap className="size-6" />BOOST</span>}</TouchBtn>
        <TouchBtn k="action" label="Jump or throw" className="size-20 border-primary bg-primary text-primary-foreground"><span className="flex flex-col items-center text-xs"><Package className="size-6" />JUMP · THROW</span></TouchBtn>
      </div>
    </div>
  );
}
