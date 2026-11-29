import { useMemo, useRef, useEffect, Suspense, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Html, Lightformer, useTexture } from "@react-three/drei";
import * as THREE from "three";
import { height, slope, step, TRACK_LENGTH, TARGET_X, SWEET, GREEN, YELLOW, zoneAt, type Game, type Obstacle, type Target, worldAt, assistedDelivery } from "./sim";
import { input } from "./input";
import { DetailedCyclist, DetailedStreet, DetailedObstacles, ZooHabitats } from "./Models";
import facade from "@/assets/stone-facade.jpg";
import asphalt from "@/assets/textures/asphalt-Diffuse.jpg.asset.json";
import asphaltNormal from "@/assets/textures/asphalt-nor_gl.jpg.asset.json";
import asphaltRough from "@/assets/textures/asphalt-Rough.jpg.asset.json";
import { play, updateAudio } from "./audio";
import { buildingGround, roadSurfaceHeight, speedBlur, upcomingDelivery } from "./presentation";
import { useState } from "react";

const ZONE_COL = [
  { road: "#5b5f66", side: "#b9b2a6", grass: "#6f9a4a" },
  { road: "#c9b48f", side: "#d8c7a3", grass: "#7aa556" },
  { road: "#9a7346", side: "#a8875a", grass: "#5d9a3c" },
  { road: "#b49a8a", side: "#cdb59c", grass: "#86a94b" },
  { road: "#4d4a52", side: "#7a6f66", grass: "#5a6b40" },
  { road: "#c2a06a", side: "#a88a5c", grass: "#5f9a3a" }, // zoo sandy path
  { road: "#7a5a38", side: "#8d7a4e", grass: "#7f9a3e" }, // village dirt track
];

function noiseTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const x = c.getContext("2d");
  if (!x) return new THREE.CanvasTexture(c);
  x.fillStyle = "#fff"; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 2200; i++) { const v = 200 + Math.random() * 55; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(Math.random() * 128, Math.random() * 128, 2, 2); }
  x.strokeStyle = "rgba(0,0,0,0.12)"; x.lineWidth = 2;
  for (let i = 0; i <= 128; i += 32) { x.beginPath(); x.moveTo(0, i); x.lineTo(128, i); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}

function Ground({ g: game }: { g: Game }) {
  const roadMaterial = useRef<THREE.MeshStandardMaterial>(null);
  const maps = useTexture([asphalt.url, asphaltNormal.url, asphaltRough.url]);
  useFrame((_, dt) => {
    const material = roadMaterial.current;
    if (material) material.roughness = THREE.MathUtils.lerp(material.roughness, game.weather === "sun" ? 0.92 : game.weather === "rain" ? 0.42 : 0.3, 1 - Math.exp(-2 * dt));
  });
  useEffect(() => { maps.forEach((t, i) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (i === 0) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; }); }, [maps]);
  const { geo, tex } = useMemo(() => {
    const xs = [-60, -9, -6.6, -4.6, 4.6, 6.6, 9, 60];
    const band = ["grass", "grass", "side", "road", "road", "side", "grass", "grass"] as const;
    const pos: number[] = [], col: number[] = [], uv: number[] = [], idx: number[] = [];
    const c = new THREE.Color();
    let rows = 0;
    for (let s = -60; s <= game.trackLength + 120; s += 3) {
      const world = worldAt(s, game.level); const z = world === "zoo" ? 5 : world === "village" ? 6 : zoneAt(s); const h = height(s, game.level);
      xs.forEach((x, i) => {
        const edge = Math.abs(x) > 9 ? 0.6 : 0;
        pos.push(x, h + edge - (band[i] === "road" ? 0.02 : 0), -s);
        c.set((ZONE_COL[z] ?? { road: "gray", side: "silver", grass: "green" })[band[i] ?? "grass"]); col.push(c.r, c.g, c.b);
        uv.push(x / 3, s / 3);
      });
      rows++;
    }
    const n = xs.length;
    for (let r = 0; r < rows - 1; r++) for (let i = 0; i < n - 1; i++) {
      const a = r * n + i, b = a + 1, d = a + n, e = d + 1;
      idx.push(a, b, d, b, e, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    // Two contiguous material groups keep the entire road to two draw calls.
    const verge: number[] = [], road: number[] = [];
    for (let r = 0; r < rows - 1; r++) for (let i = 0; i < n - 1; i++) {
      const offset = (r * (n - 1) + i) * 6;
      (i === 3 ? road : verge).push(...idx.slice(offset, offset + 6));
    }
    g.setIndex([...verge, ...road]);
    g.addGroup(0, verge.length, 0); g.addGroup(verge.length, road.length, 1);
    return { geo: g, tex: noiseTexture() };
  }, [game.level]);
  return <mesh geometry={geo} receiveShadow>
    <meshStandardMaterial attach="material-0" vertexColors map={tex} roughness={0.95} />
    <meshStandardMaterial ref={roadMaterial} attach="material-1" vertexColors map={maps[0] ?? null} normalMap={maps[1] ?? null} normalScale={new THREE.Vector2(0.6, 0.6)} roughnessMap={maps[2] ?? null} roughness={0.92} metalness={0.08} />
  </mesh>;
}

function RoadPaint({ g }: { g: Game }) {
  const geometry = useMemo(() => {
    const vertices: number[] = [];
    for (let s = 0; s < g.trackLength; s += 18) {
      if (worldAt(s, g.level) !== "city" || (zoneAt(s) !== 0 && zoneAt(s) !== 4)) continue;
      for (let d = s; d < s + 3; d += 0.5) {
        const a = roadSurfaceHeight(d, g.level) + 0.006;
        const b = roadSurfaceHeight(d + 0.5, g.level) + 0.006;
        vertices.push(-0.09, a, -d, 0.09, a, -d, -0.09, b, -(d + 0.5),
          0.09, a, -d, 0.09, b, -(d + 0.5), -0.09, b, -(d + 0.5));
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    geo.computeVertexNormals();
    return geo;
  }, [g.level]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} receiveShadow><meshStandardMaterial color="ivory" roughness={0.96} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} /></mesh>;
}

const MARKER_MAGENTA = new THREE.Color("#ff35d3");
const MARKER_CYAN = new THREE.Color("#39e7ff");

function DeliveryBeacon({ g }: { g: Game }) {
  const root = useRef<THREE.Group>(null);
  const floating = useRef<THREE.Group>(null);
  const arrow = useRef<THREE.MeshBasicMaterial>(null);
  const halo = useRef<THREE.MeshBasicMaterial>(null);
  const echo = useRef<THREE.MeshBasicMaterial>(null);
  const beam = useRef<THREE.MeshBasicMaterial>(null);
  const geometry = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, -2.2); shape.lineTo(-0.65, -0.9); shape.lineTo(-0.2, -0.9);
    shape.lineTo(-0.2, 2.2); shape.lineTo(0.2, 2.2); shape.lineTo(0.2, -0.9);
    shape.lineTo(0.65, -0.9); shape.closePath();
    return new THREE.ShapeGeometry(shape);
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame(({ camera }) => {
    const marker = root.current;
    if (!marker) return;
    const target = upcomingDelivery(g);
    marker.visible = Boolean(target && g.phase === "run");
    if (!target) return;
    marker.position.set(target.side * TARGET_X, roadSurfaceHeight(target.s, g.level) + 6.5, -target.s);
    marker.quaternion.copy(camera.quaternion);
    const color = assistedDelivery(g)?.id === target.id ? MARKER_CYAN : MARKER_MAGENTA;
    arrow.current?.color.copy(color); halo.current?.color.copy(color); echo.current?.color.copy(color); beam.current?.color.copy(color);
    const wave = Math.sin(g.time * 5.5);
    if (floating.current) {
      // Steady position: only glow and size pulse, so the drop-off never looks like it hops.
      const pulse = 1.08 + Math.sin(g.time * 4) * 0.06;
      floating.current.scale.setScalar(pulse);
    }
    if (halo.current) halo.current.opacity = 0.3 + (wave + 1) * 0.12;
    if (beam.current) beam.current.opacity = 0.1 + (wave + 1) * 0.045;
  });
  return <group ref={root} name="delivery-arrow" visible={false} renderOrder={20}>
    <mesh position={[0, -1.4, -0.08]}>
      <cylinderGeometry args={[0.16, 0.5, 10, 12, 1, true]} />
      <meshBasicMaterial ref={beam} transparent opacity={0.14} blending={THREE.AdditiveBlending} toneMapped={false} depthWrite={false} side={THREE.DoubleSide} />
    </mesh>
    <group ref={floating}>
      <mesh geometry={geometry} scale={[2.05, 1.42, 1]} position={[0, 0, -0.03]} renderOrder={21}>
        <meshBasicMaterial ref={halo} transparent opacity={0.4} blending={THREE.AdditiveBlending} toneMapped={false} depthWrite={false} depthTest={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={geometry} scale={[1.35, 1.14, 1]} renderOrder={22}>
        <meshBasicMaterial ref={arrow} transparent opacity={1} toneMapped={false} depthWrite={false} depthTest={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={geometry} position={[0, -3.25, 0]} scale={[0.72, 0.58, 1]} renderOrder={22}>
        <meshBasicMaterial ref={echo} color={MARKER_MAGENTA} transparent opacity={0.8} toneMapped={false} depthWrite={false} depthTest={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  </group>;
}

function RefillStops({ g, portal }: { g: Game; portal: RefObject<HTMLDivElement | null> }) {
  const [, refresh] = useState(0);
  useEffect(() => { const id = setInterval(() => refresh((n) => n + 1), 150); return () => clearInterval(id); }, []);
  return <>{g.refills.filter((r) => r.s - g.s < 180 && r.s - g.s > -20).map((r) => <group key={r.s} position={[0, height(r.s, g.level), -r.s]}>
    {[-7, 7].map((x) => <mesh key={x} position={[x, 2.6, 0]} castShadow><cylinderGeometry args={[0.12, 0.15, 5.2, 8]} /><meshStandardMaterial color="steelblue" metalness={0.5} roughness={0.4} /></mesh>)}
    <mesh position={[0, 5.1, 0]}><boxGeometry args={[14.4, 0.6, 0.4]} /><meshStandardMaterial color="steelblue" roughness={0.6} /></mesh>
    <mesh position={[0, 0.035, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[12.4, 1.5]} /><meshStandardMaterial color="skyblue" transparent opacity={r.collected ? 0.2 : 0.65} polygonOffset polygonOffsetFactor={-4} /></mesh>
    <Html {...(portal.current ? { portal: { current: portal.current } } : {})} position={[0, 5.5, 0]} center zIndexRange={[15, 0]}><div className="whitespace-nowrap rounded-md border border-speed bg-hud/95 px-3 py-1 font-hud font-bold text-speed">{r.collected ? "RESTOCKED ✓" : "📦 PARCEL REFILL"}</div></Html>
    {[-1, 1].map((side) => <group key={side} position={[side * 8, 0, 0]}>{[0, 1, 2].map((i) => <mesh key={i} position={[i % 2 * 0.65, 0.3 + Math.floor(i / 2) * 0.6, 0]} castShadow><boxGeometry args={[0.6, 0.6, 0.6]} /><meshStandardMaterial color="burlywood" roughness={0.9} /></mesh>)}</group>)}
  </group>)}</>;
}

function seeded(n: number) { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }

function Scenery({ g }: { g: Game }) {
  const facadeMap = useTexture(facade);
  facadeMap.colorSpace = THREE.SRGBColorSpace;
  const bRef = useRef<THREE.InstancedMesh>(null); const tRef = useRef<THREE.InstancedMesh>(null); const cRef = useRef<THREE.InstancedMesh>(null);

  const data = useMemo(() => {
    const builds: [number, number, number, number, number, string][] = [];
    const trees: [number, number, number][] = [];

    const pal = ["#e8a87c", "#d4766a", "#f1d98a", "#8fb8c9", "#c98fb0", "#f2efe6", "#9cc59a"];
    let i = 0;
    for (let s = -40; s < g.trackLength + 100; s += 9) {
      const world = worldAt(s, g.level); const z = world === "city" ? zoneAt(s) : 2;
      for (const side of [-1, 1]) {
        i++;
        const r = seeded(i);
        if (z === 0 || z === 1 || z === 4) {
          const w = 7 + r * 3; const h = (z === 4 ? 12 : 7) + seeded(i + 3) * 7;
          const x = side * (z === 4 ? 24 : 25 + r * 3);
          const ground = buildingGround(x, s, -w / 2, w / 2, -4, 4, g.level);
          const fullHeight = h + ground.top - ground.bottom + 0.1;
          builds.push([x, ground.bottom - 0.1 + fullHeight / 2, -s, w, fullHeight, pal[Math.floor(seeded(i + 7) * pal.length)] ?? "linen"]);
        } else if (r > 0.25 && world !== "zoo") trees.push([side * (11 + r * 10), height(s, g.level), -s]);
      }

    }
    return { builds, trees };
  }, [g.level]);
  useEffect(() => {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
    data.builds.forEach(([x, y, z, w, h, col], i) => { m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(w, h, 8)); bRef.current?.setMatrixAt(i, m); bRef.current?.setColorAt(i, c.set(col)); });
    data.trees.forEach(([x, y, z], i) => {
      const k = 0.8 + seeded(i) * 0.7;
      m.compose(new THREE.Vector3(x, y + 1.5 * k, z), q, new THREE.Vector3(k, k, k)); tRef.current?.setMatrixAt(i, m);
      m.compose(new THREE.Vector3(x, y + 4 * k, z), q, new THREE.Vector3(k * 2.4, k * 2.6, k * 2.4)); cRef.current?.setMatrixAt(i, m);
      cRef.current?.setColorAt(i, c.set(zoneAt(-z) === 3 ? "#7cae3c" : "#4f8a34").offsetHSL(seeded(i + 1) * 0.06, 0, (seeded(i + 2) - 0.5) * 0.1));
    });
    [bRef, tRef, cRef].forEach((r) => { const mesh = r.current; if (!mesh) return; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; });
  }, [data]);
  return (
    <>
      <instancedMesh ref={bRef} args={[undefined, undefined, data.builds.length]} castShadow receiveShadow><boxGeometry /><meshStandardMaterial map={facadeMap} roughness={0.85} /></instancedMesh>
      <instancedMesh ref={tRef} args={[undefined, undefined, data.trees.length]}><cylinderGeometry args={[0.2, 0.3, 3]} /><meshStandardMaterial color="#6b4a2f" /></instancedMesh>
      <instancedMesh ref={cRef} args={[undefined, undefined, data.trees.length]} castShadow><icosahedronGeometry args={[1, 2]} /><meshStandardMaterial roughness={0.9} /></instancedMesh>
      <RoadPaint g={g} />
      <Landmarks g={g} />
    </>
  );
}

function Arch({ s, color, label, g }: { s: number; color: string; label: string; g: Game }) {
  const h = height(s, g.level);
  return (
    <group position={[0, h, -s]}>
      {[-8, 8].map((x) => <mesh key={x} position={[x, 3.5, 0]} castShadow><boxGeometry args={[1.4, 7, 1.4]} /><meshStandardMaterial color="#8c8374" /></mesh>)}
      <mesh position={[0, 7.4, 0]} castShadow><boxGeometry args={[18, 1.4, 1.2]} /><meshStandardMaterial color={color} /></mesh>
      <mesh position={[0, 7.4, 0.62]}><planeGeometry args={[6, 1]} /><meshStandardMaterial color="#f2c230" emissive="#f2c230" emissiveIntensity={0.3} /></mesh>
      <group name={label} />
    </group>
  );
}

function Landmarks({ g }: { g: Game }) {
  const fs = 900, fh = height(fs, g.level);
  return (
    <>
      <group visible={g.level === "city" || g.level === "all"} position={[-15, fh, -fs]}>
        <mesh position={[0, 0.4, 0]}><cylinderGeometry args={[5, 5.4, 0.8, 24]} /><meshStandardMaterial color="#d9d2c3" /></mesh>
        <mesh position={[0, 0.82, 0]}><cylinderGeometry args={[4.4, 4.4, 0.05, 24]} /><meshStandardMaterial color="#4aa3c7" metalness={0.2} roughness={0.15} /></mesh>
        <mesh position={[0, 2, 0]}><cylinderGeometry args={[0.5, 0.8, 2.4]} /><meshStandardMaterial color="#d9d2c3" /></mesh>
        <mesh position={[0, 3.3, 0]}><sphereGeometry args={[0.9, 12, 8]} /><meshStandardMaterial color="#9fd8ef" transparent opacity={0.7} /></mesh>
      </group>
      <Arch g={g} s={g.level === "all" ? 3000 : g.level === "zoo" ? 40 : 1800} color="#2f6b3c" label="zoo" />
      <Arch g={g} s={g.trackLength} color="#d8392b" label="finish" />
      {Array.from({ length: 8 }).map((_, i) => (
        <mesh key={i} position={[-8 + i * 2.3, height(g.trackLength, g.level) + 0.03, -g.trackLength]}><boxGeometry args={[1.15, 0.02, 1.2]} /><meshStandardMaterial color={i % 2 ? "#111" : "#fafafa"} /></mesh>
      ))}
    </>
  );
}

const M = {
  red: new THREE.MeshStandardMaterial({ color: "#d8392b", roughness: 0.4, metalness: 0.3 }),
  blue: new THREE.MeshStandardMaterial({ color: "#2f6fc0", roughness: 0.4, metalness: 0.3 }),
  glass: new THREE.MeshStandardMaterial({ color: "#20303a", roughness: 0.1 }),
  tire: new THREE.MeshStandardMaterial({ color: "#1c1c1c", roughness: 0.8 }),
  skin: new THREE.MeshStandardMaterial({ color: "#e2b08a" }),
  shirt: new THREE.MeshStandardMaterial({ color: "#5aa0d8" }),
  pants: new THREE.MeshStandardMaterial({ color: "#c79a5d" }),
  white: new THREE.MeshStandardMaterial({ color: "#f5f2ea" }),
  orange: new THREE.MeshStandardMaterial({ color: "#f08a24" }),
  pink: new THREE.MeshStandardMaterial({ color: "#f27fa6" }),
  green: new THREE.MeshStandardMaterial({ color: "#3d9a4a" }),
  wood: new THREE.MeshStandardMaterial({ color: "#8a5a32" }),
  stone: new THREE.MeshStandardMaterial({ color: "#c9c2b4" }),
  yellow: new THREE.MeshStandardMaterial({ color: "#f2c230" }),
  brown: new THREE.MeshStandardMaterial({ color: "#8a5f3a" }),
};

function TargetModel({ t }: { t: Target }) {
  if (t.kind === "mailbox") return (<group>
    <mesh position={[0, 0.6, 0]} material={M.wood}><boxGeometry args={[0.12, 1.2, 0.12]} /></mesh>
    <mesh position={[0, 1.35, 0]} material={M.blue}><boxGeometry args={[0.5, 0.45, 0.8]} /></mesh>
    <mesh position={[0.28, 1.5, 0]} material={M.red}><boxGeometry args={[0.04, 0.35, 0.08]} /></mesh>
  </group>);
  if (t.kind === "kiosk") return (<group>
    <mesh position={[0, 0.6, 0]} material={M.wood}><boxGeometry args={[1.6, 1.2, 1.2]} /></mesh>
    <mesh position={[0, 2, 0]} material={M.green}><coneGeometry args={[1.3, 0.8, 4]} /></mesh>
  </group>);
  return (<group>
    <mesh position={[0, 0.15, 0]} material={M.stone}><boxGeometry args={[2, 0.3, 1.6]} /></mesh>
    <mesh position={[t.side * 1.2, 1.6, 0]} material={M.white}><boxGeometry args={[0.2, 3, 2]} /></mesh>
    <mesh position={[t.side * 1.05, 1.1, 0]} material={M.red}><boxGeometry args={[0.1, 2, 0.9]} /></mesh>
  </group>);
}

function Targets({ g }: { g: Game }) {
  const rings = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const parcels = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(() => {
    g.targets.forEach((t, i) => {
      const m = rings.current[i]; if (!m) return;
      const dz = t.s - g.s; const off = Math.abs(dz - SWEET);
      const col = t.delivered ? (t.result === "perfect" ? "#3fd16b" : "#f2c230") : off <= GREEN ? "#3fd16b" : assistedDelivery(g)?.id === t.id ? "#f2c230" : "#ff6a3d";
      m.color.set(col); m.emissive.set(col); m.emissiveIntensity = t.delivered ? 0.3 : 1 + Math.sin(g.time * 8) * 0.4;
      m.opacity = t.delivered ? 0.25 : 0.85;
      const p = parcels.current[i]; if (p) p.visible = t.delivered;
    });
  });
  return <>{g.targets.map((t, i) => (
    <group key={t.id} position={[t.side * TARGET_X, roadSurfaceHeight(t.s, g.level), -t.s]}>
      <TargetModel t={t} />
      <mesh position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.3, 1.7, 32]} />
        <meshStandardMaterial ref={(el) => { rings.current[i] = el; }} transparent toneMapped={false} />
      </mesh>
      <mesh ref={(el) => { parcels.current[i] = el; }} position={[-t.side * 0.4, 0.45, 0.6]} visible={false}><boxGeometry args={[0.5, 0.4, 0.5]} /><meshStandardMaterial color="#c8924d" /></mesh>
    </group>
  ))}</>;
}

function Rider({ g }: { g: Game }) {
  const root = useRef<THREE.Group>(null);
  const parcel = useRef<THREE.Mesh>(null);
  useFrame(() => {
    if (!root.current) return;
    root.current.position.set(g.x, height(g.s, g.level) + g.y, -g.s);
    root.current.rotation.set(Math.atan(slope(g.s, g.level)), -g.vx * 0.035, g.lean);
    const p = parcel.current;
    if (!p) return;
    const k = g.lastToss ? (g.time - g.lastToss.t) / 0.45 : 2;
    p.visible = k >= 0 && k <= 1;
    const flight = g.lastToss?.flight;
    if (p.visible && flight) {
      const fromY = height(flight.s, g.level) + flight.y + 1.6;
      const toY = roadSurfaceHeight(flight.targetS, g.level) + 0.5;
      p.position.set(flight.x + (flight.targetX - flight.x) * k, fromY + (toY - fromY) * k + Math.sin(k * Math.PI) * 2.2, -(flight.s + (flight.targetS - flight.s) * k));
      p.rotation.set(k * 9, k * 6, 0);
    }
  });
  return <>
    <mesh ref={parcel} visible={false}><boxGeometry args={[0.45, 0.35, 0.45]} /><meshStandardMaterial color="burlywood" /></mesh>
    <group ref={root}><Suspense fallback={null}><DetailedCyclist g={g} /></Suspense></group>
  </>;
}

const SKY_COLORS = {
  sun: new THREE.Color("#b8d5e5"),
  rain: new THREE.Color("#718592"),
  storm: new THREE.Color("#354453"),
  flash: new THREE.Color("#d9e9ff"),
};

function Rain({ g }: { g: Game }) {
  const root = useRef<THREE.Group>(null);
  const material = useRef<THREE.LineBasicMaterial>(null);
  const { geometry, positions } = useMemo(() => {
    const drops = 420;
    const array = new Float32Array(drops * 6);
    for (let i = 0; i < drops; i++) {
      const x = (seeded(i * 3 + 1) - 0.5) * 52;
      const y = seeded(i * 3 + 2) * 25;
      const z = (seeded(i * 3 + 3) - 0.65) * 62;
      array.set([x, y, z, x - 0.12, y + 0.85, z + 0.18], i * 6);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(array, 3));
    return { geometry: geo, positions: array };
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame((_, rawDt) => {
    if (!root.current) return;
    root.current.visible = g.weather !== "sun" && g.phase === "run";
    if (!root.current.visible) return;
    const dt = Math.min(rawDt, 0.05);
    const fall = (g.weather === "storm" ? 34 : 25) * dt;
    for (let i = 0; i < positions.length; i += 6) {
      let y = (positions[i + 1] ?? 0) - fall;
      if (y < 0) y = 22 + seeded(i + g.time) * 5;
      positions[i + 1] = y; positions[i + 4] = y + 0.85;
    }
    const attribute = geometry.getAttribute("position") as THREE.BufferAttribute;
    attribute.needsUpdate = true;
    root.current.position.set(g.x, height(g.s, g.level), -g.s);
    if (material.current) material.current.opacity = g.weather === "storm" ? 0.62 : 0.4;
  });
  return <group ref={root} visible={false}>
    <lineSegments geometry={geometry} frustumCulled={false}>
      <lineBasicMaterial ref={material} color="#c4e5f2" transparent opacity={0.45} depthWrite={false} toneMapped={false} />
    </lineSegments>
  </group>;
}

function WeatherRig({ g }: { g: Game }) {
  const { scene } = useThree();
  const hemisphere = useRef<THREE.HemisphereLight>(null);
  useFrame((_, dt) => {
    const blend = 1 - Math.exp(-1.6 * dt);
    const target = g.lightning > 0.35 ? SKY_COLORS.flash : SKY_COLORS[g.weather];
    if (scene.background instanceof THREE.Color) scene.background.lerp(target, blend);
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.color.lerp(target, blend);
      scene.fog.near = THREE.MathUtils.lerp(scene.fog.near, g.weather === "sun" ? 100 : g.weather === "rain" ? 48 : 32, blend);
      scene.fog.far = THREE.MathUtils.lerp(scene.fog.far, g.weather === "sun" ? 340 : g.weather === "rain" ? 230 : 180, blend);
    }
    if (hemisphere.current) hemisphere.current.intensity = (g.weather === "sun" ? 0.9 : g.weather === "rain" ? 0.65 : 0.52) + g.lightning * 1.4;
  });
  return <><hemisphereLight ref={hemisphere} args={["#cfe9ff", "#6f8a4a", 0.9]} /><Rain g={g} /></>;
}

function Stepper({ g, onReady }: { g: Game; onReady: () => void }) {
  const { camera, gl } = useThree();
  const blur = useRef(0);
  const cam = camera as THREE.PerspectiveCamera;
  const first = useRef(true); const look = useMemo(() => new THREE.Vector3(), []);
  const pos = useMemo(() => new THREE.Vector3(3, 100, 8), []);
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    step(g, input, dt);
    // Preserve road readability until 110 km/h; full blur only at 140 km/h.
    const wantedBlur = g.phase === "run" ? speedBlur(g.v * 3.6) : 0;
    blur.current = g.phase === "run" ? THREE.MathUtils.lerp(blur.current, wantedBlur, 1 - Math.exp(-8 * dt)) : 0;
    gl.domElement.style.setProperty("--ride-blur", blur.current.toFixed(3));
    for (const s of g.sounds) play(s); g.sounds.length = 0;
    updateAudio(g.v * 3.6, input.up || g.boostTime > 0, dt, g.phase === "run", g.weather);
    const h = height(g.s, g.level); const sl = slope(g.s, g.level);
    const back = 4.2 + g.heat * 0.7; const up = 2.35 + Math.min(0, sl) * 1.5;
    const want = new THREE.Vector3(g.x * 0.75, height(g.s - back, g.level) + g.y * 0.6 + up, -(g.s - back));
    if (g.phase === "start") { want.set(3 + Math.sin(g.time) * 2, h + 3, -g.s + 6); }
    pos.lerp(want, first.current ? 1 : 1 - Math.exp(-7 * dt));
    // Track travel immediately: forward lag would leave the rider tiny at sprint speed.
    pos.z = want.z;
    pos.y += (want.y - pos.y) * (1 - Math.exp(-18 * dt));
    camera.position.copy(pos);
    if (g.shake > 0) camera.position.add(new THREE.Vector3((Math.random() - 0.5) * g.shake * 0.4, (Math.random() - 0.5) * g.shake * 0.4, 0));
    const ahead = g.s + 14;
    look.set(g.x * 0.9, height(ahead, g.level) + 1.0, -ahead);
    camera.lookAt(look);
    camera.rotateZ(g.lean * 0.35);
    const fov = 64 + g.heat * 18 + (g.boostTime > 0 ? 7 : 0);
    cam.fov += (fov - cam.fov) * (1 - Math.exp(-4 * dt)); cam.updateProjectionMatrix();
    if (first.current) { first.current = false; requestAnimationFrame(onReady); }
  });
  return null;
}

function AssetsReady({ onReady }: { onReady: () => void }) {
  const frame = useRef(0);
  useFrame(() => { frame.current++; if (frame.current === 3) onReady(); });
  return null;
}

function SunFollow({ g }: { g: Game }) {
  const l = useRef<THREE.DirectionalLight>(null);
  useFrame(() => {
    const light = l.current; if (!light) return;
    const h = height(g.s, g.level);
    light.position.set(g.x - 30, h + 45, -g.s + 30);
    light.target.position.set(g.x, h, -g.s - 15); light.target.updateMatrixWorld();
    light.intensity = (g.weather === "sun" ? 3.2 : g.weather === "rain" ? 1.35 : 0.65) + g.lightning * 7;
    light.color.set(g.lightning > 0.2 ? "#e5efff" : g.weather === "sun" ? "#fff1d6" : "#c5d8e5");
  });
  return <directionalLight ref={l} intensity={3.2} color="#fff1d6" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0002} shadow-normalBias={0.025} shadow-camera-left={-25} shadow-camera-right={25} shadow-camera-top={30} shadow-camera-bottom={-20} />;
}

export function GameScene({ g, onReady }: { g: Game; onReady: () => void }) {
  const portal = useRef<HTMLDivElement>(null);
  return (
    <div className="absolute inset-0">
      <div ref={portal} className="pointer-events-none absolute inset-0" />
    <Canvas className="riding-scene" shadows dpr={[1, 1.75]} camera={{ fov: 62, near: 0.1, far: 600 }} gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}>
      <color attach="background" args={["#b8d5e5"]} />
      <fog attach="fog" args={["#d5e1e6", 100, 340]} />
      <WeatherRig g={g} />
      <SunFollow g={g} />
      <Environment resolution={64}>
        <Lightformer intensity={2} position={[0, 5, 0]} scale={[10, 10, 1]} rotation-x={Math.PI / 2} />
        <Lightformer intensity={1} color="#ffd9a0" position={[-5, 1, -1]} rotation-y={Math.PI / 2} scale={[20, 1, 1]} />
      </Environment>
      <Suspense fallback={null}><Ground g={g} /><Scenery g={g} /><AssetsReady onReady={onReady} /></Suspense>
      <DetailedStreet g={g} />
      <Targets g={g} />
      {g.level === "village" || g.level === "all" ? <VillageProps g={g} /> : null}
      <Suspense fallback={null}><DetailedObstacles g={g} /></Suspense>
      <DeliveryBeacon g={g} />
      <RefillStops g={g} portal={portal} />
      <ZooHabitats g={g} portal={portal} />
      <Rider g={g} />
      <Stepper g={g} onReady={() => undefined} />
    </Canvas>
    </div>
  );
}

// Countryside verges: rail fences and round hay bales so the village is not a bare dirt strip.
function VillageProps({ g }: { g: Game }) {
  const posts = useRef<THREE.InstancedMesh>(null); const rails = useRef<THREE.InstancedMesh>(null); const bales = useRef<THREE.InstancedMesh>(null);
  const data = useMemo(() => {
    const p: [number, number, number][] = []; const r: [number, number, number, number][] = []; const b: [number, number, number, number][] = [];
    for (let s = 0; s < g.trackLength; s += 4) {
      if (worldAt(s, g.level) !== "village") continue;
      for (const side of [-1, 1]) {
        const x = side * 9.6; const h = height(s, g.level); const h2 = height(s + 4, g.level);
        p.push([x, h, -s]);
        r.push([x, (h + h2) / 2, -(s + 2), Math.atan2(h2 - h, 4)]);
        if (seeded(s * 0.37 + side) > 0.82) b.push([side * (13 + seeded(s + side * 7) * 9), h, -s, seeded(s * 1.3) * Math.PI]);
      }
    }
    return { p, r, b };
  }, [g.level, g.trackLength]);
  useEffect(() => {
    const m = new THREE.Matrix4(); const q = new THREE.Quaternion(); const e = new THREE.Euler(); const v = new THREE.Vector3(); const one = new THREE.Vector3(1, 1, 1);
    data.p.forEach(([x, y, z], i) => { m.compose(v.set(x, y + 0.6, z), q.identity(), one); posts.current?.setMatrixAt(i, m); });
    data.r.forEach(([x, y, z, a], i) => { m.compose(v.set(x, y + 0.85, z), q.setFromEuler(e.set(a, 0, 0)), one); rails.current?.setMatrixAt(i, m); });
    data.b.forEach(([x, y, z, a], i) => { m.compose(v.set(x, y + 0.7, z), q.setFromEuler(e.set(0, a, Math.PI / 2)), one); bales.current?.setMatrixAt(i, m); });
    for (const ref of [posts, rails, bales]) if (ref.current) { ref.current.instanceMatrix.needsUpdate = true; ref.current.computeBoundingSphere(); }
  }, [data]);
  return <>
    <instancedMesh ref={posts} args={[undefined, undefined, data.p.length]} castShadow><boxGeometry args={[0.14, 1.2, 0.14]} /><meshStandardMaterial color="#6b4a2c" roughness={0.95} /></instancedMesh>
    <instancedMesh ref={rails} args={[undefined, undefined, data.r.length]} castShadow><boxGeometry args={[0.06, 0.12, 4.05]} /><meshStandardMaterial color="#8a6440" roughness={0.95} /></instancedMesh>
    <instancedMesh ref={bales} args={[undefined, undefined, data.b.length]} castShadow receiveShadow><cylinderGeometry args={[0.7, 0.7, 1.2, 18]} /><meshStandardMaterial color="#d8b860" roughness={1} /></instancedMesh>
  </>;
}
