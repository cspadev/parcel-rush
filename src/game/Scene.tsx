import { useMemo, useRef, useEffect } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import { height, slope, step, TRACK_LENGTH, TARGET_X, SWEET, GREEN, YELLOW, zoneAt, type Game, type Obstacle, type Target } from "./sim";
import { input } from "./input";
import { play, updateAudio } from "./audio";

const ZONE_COL = [
  { road: "#5b5f66", side: "#b9b2a6", grass: "#6f9a4a" },
  { road: "#c9b48f", side: "#d8c7a3", grass: "#7aa556" },
  { road: "#9a7346", side: "#a8875a", grass: "#5d9a3c" },
  { road: "#b49a8a", side: "#cdb59c", grass: "#86a94b" },
  { road: "#4d4a52", side: "#7a6f66", grass: "#5a6b40" },
];

function noiseTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const x = c.getContext("2d")!;
  x.fillStyle = "#fff"; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 2200; i++) { const v = 200 + Math.random() * 55; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(Math.random() * 128, Math.random() * 128, 2, 2); }
  x.strokeStyle = "rgba(0,0,0,0.12)"; x.lineWidth = 2;
  for (let i = 0; i <= 128; i += 32) { x.beginPath(); x.moveTo(0, i); x.lineTo(128, i); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}

function Ground() {
  const { geo, tex } = useMemo(() => {
    const xs = [-60, -9, -6.6, -4.6, 4.6, 6.6, 9, 60];
    const band = ["grass", "grass", "side", "road", "road", "side", "grass", "grass"] as const;
    const pos: number[] = [], col: number[] = [], uv: number[] = [], idx: number[] = [];
    const c = new THREE.Color();
    let rows = 0;
    for (let s = -60; s <= TRACK_LENGTH + 120; s += 3) {
      const z = zoneAt(s); const h = height(s);
      xs.forEach((x, i) => {
        const edge = Math.abs(x) > 9 ? 0.6 : 0;
        pos.push(x, h + edge - (band[i] === "road" ? 0.02 : 0), -s);
        c.set(ZONE_COL[z]![band[i]!]); col.push(c.r, c.g, c.b);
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
    return { geo: g, tex: noiseTexture() };
  }, []);
  return <mesh geometry={geo} receiveShadow><meshStandardMaterial vertexColors map={tex} roughness={0.9} /></mesh>;
}

function seeded(n: number) { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }

function Scenery() {
  const bRef = useRef<THREE.InstancedMesh>(null); const tRef = useRef<THREE.InstancedMesh>(null); const cRef = useRef<THREE.InstancedMesh>(null);
  const dRef = useRef<THREE.InstancedMesh>(null);
  const data = useMemo(() => {
    const builds: [number, number, number, number, number, string][] = [];
    const trees: [number, number, number][] = [];
    const dashes: number[] = [];
    const pal = ["#e8a87c", "#d4766a", "#f1d98a", "#8fb8c9", "#c98fb0", "#f2efe6", "#9cc59a"];
    let i = 0;
    for (let s = -40; s < TRACK_LENGTH + 100; s += 9) {
      const z = zoneAt(s);
      for (const side of [-1, 1]) {
        i++;
        const r = seeded(i);
        if (z === 0 || z === 1 || z === 4) {
          const w = 6 + r * 4; const h = (z === 4 ? 10 : 5) + seeded(i + 3) * 9;
          builds.push([side * (z === 4 ? 10.5 : 14 + r * 3), height(s) + h / 2, -s, w, h, pal[Math.floor(seeded(i + 7) * pal.length)]!]);
        } else if (r > 0.25) trees.push([side * (11 + r * 10), height(s), -s]);
      }
      if ((z === 0 || z === 4) && Math.floor(s / 9) % 2 === 0) dashes.push(s);
    }
    return { builds, trees, dashes };
  }, []);
  useEffect(() => {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
    data.builds.forEach(([x, y, z, w, h, col], i) => { m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(w, h, 8)); bRef.current!.setMatrixAt(i, m); bRef.current!.setColorAt(i, c.set(col)); });
    data.trees.forEach(([x, y, z], i) => {
      const k = 0.8 + seeded(i) * 0.7;
      m.compose(new THREE.Vector3(x, y + 1.5 * k, z), q, new THREE.Vector3(k, k, k)); tRef.current!.setMatrixAt(i, m);
      m.compose(new THREE.Vector3(x, y + 4 * k, z), q, new THREE.Vector3(k * 2.4, k * 2.6, k * 2.4)); cRef.current!.setMatrixAt(i, m);
      cRef.current!.setColorAt(i, c.set(zoneAt(-z) === 3 ? "#7cae3c" : "#4f8a34").offsetHSL(seeded(i + 1) * 0.06, 0, (seeded(i + 2) - 0.5) * 0.1));
    });
    data.dashes.forEach((s, i) => { const e = new THREE.Euler(-Math.atan(slope(s)), 0, 0); m.compose(new THREE.Vector3(0, height(s) + 0.02, -s), new THREE.Quaternion().setFromEuler(e), new THREE.Vector3(0.18, 0.02, 3)); dRef.current!.setMatrixAt(i, m); });
    [bRef, tRef, cRef, dRef].forEach((r) => { r.current!.instanceMatrix.needsUpdate = true; if (r.current!.instanceColor) r.current!.instanceColor.needsUpdate = true; });
  }, [data]);
  return (
    <>
      <instancedMesh ref={bRef} args={[undefined, undefined, data.builds.length]} castShadow receiveShadow><boxGeometry /><meshStandardMaterial roughness={0.8} /></instancedMesh>
      <instancedMesh ref={tRef} args={[undefined, undefined, data.trees.length]}><cylinderGeometry args={[0.2, 0.3, 3]} /><meshStandardMaterial color="#6b4a2f" /></instancedMesh>
      <instancedMesh ref={cRef} args={[undefined, undefined, data.trees.length]} castShadow><icosahedronGeometry args={[1, 0]} /><meshStandardMaterial flatShading roughness={0.9} /></instancedMesh>
      <instancedMesh ref={dRef} args={[undefined, undefined, data.dashes.length]}><boxGeometry /><meshStandardMaterial color="#f4f1e8" /></instancedMesh>
      <Landmarks />
    </>
  );
}

function Arch({ s, color, label }: { s: number; color: string; label: string }) {
  const h = height(s);
  return (
    <group position={[0, h, -s]}>
      {[-8, 8].map((x) => <mesh key={x} position={[x, 3.5, 0]} castShadow><boxGeometry args={[1.4, 7, 1.4]} /><meshStandardMaterial color="#8c8374" /></mesh>)}
      <mesh position={[0, 7.4, 0]} castShadow><boxGeometry args={[18, 1.4, 1.2]} /><meshStandardMaterial color={color} /></mesh>
      <mesh position={[0, 7.4, 0.62]}><planeGeometry args={[6, 1]} /><meshStandardMaterial color="#f2c230" emissive="#f2c230" emissiveIntensity={0.3} /></mesh>
      <group name={label} />
    </group>
  );
}

function Landmarks() {
  const fs = 900, fh = height(fs);
  return (
    <>
      <group position={[-15, fh, -fs]}>
        <mesh position={[0, 0.4, 0]}><cylinderGeometry args={[5, 5.4, 0.8, 24]} /><meshStandardMaterial color="#d9d2c3" /></mesh>
        <mesh position={[0, 0.82, 0]}><cylinderGeometry args={[4.4, 4.4, 0.05, 24]} /><meshStandardMaterial color="#4aa3c7" metalness={0.2} roughness={0.15} /></mesh>
        <mesh position={[0, 2, 0]}><cylinderGeometry args={[0.5, 0.8, 2.4]} /><meshStandardMaterial color="#d9d2c3" /></mesh>
        <mesh position={[0, 3.3, 0]}><sphereGeometry args={[0.9, 12, 8]} /><meshStandardMaterial color="#9fd8ef" transparent opacity={0.7} /></mesh>
      </group>
      <Arch s={1800} color="#2f6b3c" label="zoo" />
      {[-1, 1].map((sd) => [0, 1, 2].map((k) => (
        <group key={`${sd}${k}`} position={[sd * (12 + k * 3), height(1790 - k * 4), -(1790 - k * 4)]}>
          <mesh position={[0, 3, 0]}><cylinderGeometry args={[0.15, 0.15, 6]} /><meshStandardMaterial color="#e0b04a" /></mesh>
          <mesh position={[0, 6.2, 0.4]}><boxGeometry args={[0.6, 0.8, 1.2]} /><meshStandardMaterial color="#e0b04a" /></mesh>
        </group>
      )))}
      <Arch s={TRACK_LENGTH} color="#d8392b" label="finish" />
      {Array.from({ length: 8 }).map((_, i) => (
        <mesh key={i} position={[-8 + i * 2.3, height(TRACK_LENGTH) + 0.03, -TRACK_LENGTH]}><boxGeometry args={[1.15, 0.02, 1.2]} /><meshStandardMaterial color={i % 2 ? "#111" : "#fafafa"} /></mesh>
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

function ObModel({ o }: { o: Obstacle }) {
  switch (o.kind) {
    case "car": {
      const mat = o.id % 2 ? M.red : M.blue;
      return (<group rotation={[0, o.vx !== 0 ? Math.PI / 2 : 0, 0]}>
        <mesh position={[0, 0.65, 0]} material={mat} castShadow><boxGeometry args={[1.9, 0.8, 4.1]} /></mesh>
        <mesh position={[0, 1.3, 0.2]} material={M.glass}><boxGeometry args={[1.6, 0.6, 2]} /></mesh>
        {([[-0.95, 1.3], [0.95, 1.3], [-0.95, -1.3], [0.95, -1.3]] as [number, number][]).map(([x, z], i) => <mesh key={i} position={[x, 0.35, z]} rotation={[0, 0, Math.PI / 2]} material={M.tire}><cylinderGeometry args={[0.35, 0.35, 0.3, 12]} /></mesh>)}
      </group>);
    }
    case "pedestrian": return (<group>
      <mesh position={[0, 0.45, 0]} material={M.pants}><boxGeometry args={[0.4, 0.9, 0.3]} /></mesh>
      <mesh position={[0, 1.25, 0]} material={M.shirt} castShadow><boxGeometry args={[0.55, 0.7, 0.35]} /></mesh>
      <mesh position={[0, 1.8, 0]} material={M.skin}><sphereGeometry args={[0.22, 10, 8]} /></mesh>
      <mesh position={[0, 2.0, 0]} material={M.white}><cylinderGeometry args={[0.35, 0.35, 0.06, 12]} /></mesh>
      <mesh position={[0.4, 1.5, 0]} rotation={[0, 0, -1]} material={M.skin}><boxGeometry args={[0.12, 0.6, 0.12]} /></mesh>
      <mesh position={[-0.4, 1.5, 0]} rotation={[0, 0, 1]} material={M.skin}><boxGeometry args={[0.12, 0.6, 0.12]} /></mesh>
    </group>);
    case "mower": return (<group>
      <mesh position={[0, 0.35, 0]} material={M.red} castShadow><boxGeometry args={[0.9, 0.4, 1]} /></mesh>
      <mesh position={[0, 0.8, 0.6]} rotation={[0.6, 0, 0]} material={M.tire}><boxGeometry args={[0.7, 0.08, 1]} /></mesh>
    </group>);
    case "goose": case "flamingo": {
      const body = o.kind === "goose" ? M.white : M.pink; const legH = o.kind === "goose" ? 0.3 : 1.0;
      return (<group>
        <mesh position={[0, legH / 2, 0]} material={M.orange}><cylinderGeometry args={[0.03, 0.03, legH]} /></mesh>
        <mesh position={[0, legH + 0.25, 0]} scale={[0.35, 0.3, 0.55]} material={body} castShadow><sphereGeometry args={[1, 10, 8]} /></mesh>
        <mesh position={[0, legH + 0.65, 0.3]} rotation={[0.3, 0, 0]} material={body}><cylinderGeometry args={[0.05, 0.07, 0.7]} /></mesh>
        <mesh position={[0, legH + 1.0, 0.42]} material={body}><sphereGeometry args={[0.1, 8, 6]} /></mesh>
        <mesh position={[0, legH + 0.98, 0.55]} rotation={[Math.PI / 2, 0, 0]} material={M.orange}><coneGeometry args={[0.05, 0.18, 6]} /></mesh>
      </group>);
    }
    case "cart": return (<group>
      <mesh position={[0, 0.7, 0]} material={M.wood} castShadow><boxGeometry args={[1.7, 0.6, 1.2]} /></mesh>
      {[-0.6, -0.2, 0.2, 0.6].map((x) => <mesh key={x} position={[x, 1.1, 0]} material={x > 0 ? M.orange : M.yellow}><sphereGeometry args={[0.18, 8, 6]} /></mesh>)}
      <mesh position={[0, 2, 0]} material={M.green}><boxGeometry args={[2, 0.1, 1.5]} /></mesh>
      {[-0.9, 0.9].map((x) => <mesh key={x} position={[x, 0.35, 0]} rotation={[0, 0, Math.PI / 2]} material={M.tire}><cylinderGeometry args={[0.35, 0.35, 0.1, 12]} /></mesh>)}
    </group>);
    case "banana": return <mesh position={[0, 0.05, 0]} rotation={[0, 0, Math.PI / 2]} material={M.yellow}><torusGeometry args={[0.22, 0.06, 6, 12, Math.PI]} /></mesh>;
    case "bench": return (<group>
      <mesh position={[0, 0.45, 0]} material={M.wood} castShadow><boxGeometry args={[2.2, 0.1, 0.6]} /></mesh>
      {[-0.9, 0.9].map((x) => <mesh key={x} position={[x, 0.22, 0]} material={M.tire}><boxGeometry args={[0.08, 0.45, 0.5]} /></mesh>)}
    </group>);
    case "curb": return <mesh position={[0, 0.15, 0]} material={M.stone} castShadow><boxGeometry args={[4.5, 0.3, 0.6]} /></mesh>;
    case "fruit": return (<group>{Array.from({ length: 7 }).map((_, i) => <mesh key={i} position={[(seeded(o.id + i) - 0.5) * 1.3, 0.12, (seeded(o.id * 3 + i) - 0.5) * 0.7]} material={i % 2 ? M.orange : M.yellow}><sphereGeometry args={[0.13, 8, 6]} /></mesh>)}</group>);
    case "sprinkler": return (<group>
      <mesh position={[0, 0.1, 0]} material={M.green}><cylinderGeometry args={[0.15, 0.2, 0.2]} /></mesh>
      <mesh position={[0, 0.8, 0]}><coneGeometry args={[0.9, 1.4, 12, 1, true]} /><meshStandardMaterial color="#9fd8ef" transparent opacity={0.35} side={THREE.DoubleSide} /></mesh>
    </group>);
    case "dog": return (<group>
      <mesh position={[0, 0.45, 0]} scale={[0.3, 0.3, 0.6]} material={M.brown} castShadow><sphereGeometry args={[1, 10, 8]} /></mesh>
      <mesh position={[0, 0.75, 0.5]} material={M.brown}><sphereGeometry args={[0.2, 8, 6]} /></mesh>
      {([[-0.15, 0.3], [0.15, 0.3], [-0.15, -0.3], [0.15, -0.3]] as [number, number][]).map(([x, z], i) => <mesh key={i} position={[x, 0.15, z]} material={M.brown}><boxGeometry args={[0.08, 0.3, 0.08]} /></mesh>)}
    </group>);
  }
}

function Obstacles({ g }: { g: Game }) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  useFrame((_, dt) => {
    g.obstacles.forEach((o, i) => {
      const r = refs.current[i]; if (!r) return;
      const near = o.s - g.s < 160 && o.s - g.s > -20;
      r.visible = near; if (!near) return;
      r.position.set(o.x, height(o.s), -o.s);
      const facing = o.vs < 0 ? 0 : o.vx !== 0 ? (o.vx > 0 ? Math.PI / 2 : -Math.PI / 2) : Math.PI;
      if (o.kind !== "car") r.rotation.y = facing;
      if (o.kind === "flamingo" || o.kind === "goose" || o.kind === "pedestrian") r.position.y += Math.abs(Math.sin(g.time * 8 + o.id)) * 0.1;
      if (o.hit) { r.rotation.z += dt * 6; r.rotation.x += dt * 3; r.position.y += 0.6; }
    });
  });
  return <>{g.obstacles.map((o, i) => <group key={o.id} ref={(el) => { refs.current[i] = el; }}><ObModel o={o} /></group>)}</>;
}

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
      const col = t.delivered ? (t.result === "perfect" ? "#3fd16b" : "#f2c230") : off <= GREEN ? "#3fd16b" : off <= YELLOW ? "#f2c230" : "#ff6a3d";
      m.color.set(col); m.emissive.set(col); m.emissiveIntensity = t.delivered ? 0.3 : 1 + Math.sin(g.time * 8) * 0.4;
      m.opacity = t.delivered ? 0.25 : 0.85;
      const p = parcels.current[i]; if (p) p.visible = t.delivered;
    });
  });
  return <>{g.targets.map((t, i) => (
    <group key={t.id} position={[t.side * TARGET_X, height(t.s), -t.s]}>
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
  const root = useRef<THREE.Group>(null); const lean = useRef<THREE.Group>(null);
  const wheels = useRef<THREE.Mesh[]>([]); const legs = useRef<THREE.Group>(null);
  const parcel = useRef<THREE.Mesh>(null); const tossStart = useRef(-10); const lastT = useRef<number | null>(null);
  useFrame((_, dt) => {
    const h = height(g.s);
    root.current!.position.set(g.x, h + g.y, -g.s);
    root.current!.rotation.x = Math.atan(slope(g.s));
    lean.current!.rotation.z = g.lean;
    lean.current!.rotation.y = -g.vx * 0.04;
    wheels.current.forEach((w) => w && (w.rotation.x -= g.v * dt / 0.36));
    legs.current!.rotation.x = (input.up ? g.time * 10 : g.time * 2);
    if (g.lastToss && g.lastToss.t !== lastT.current) { lastT.current = g.lastToss.t; tossStart.current = g.time; }
    const k = (g.time - tossStart.current) / 0.45;
    const p = parcel.current!;
    if (k >= 0 && k <= 1 && g.lastToss) {
      p.visible = true;
      p.position.set(g.lastToss.side * TARGET_X * k, 1.6 + Math.sin(k * Math.PI) * 2.2, -SWEET * k * 0.6);
      p.rotation.set(k * 9, k * 6, 0);
    } else p.visible = false;
  });
  return (
    <group ref={root}>
      <mesh ref={parcel} visible={false}><boxGeometry args={[0.45, 0.35, 0.45]} /><meshStandardMaterial color="#c8924d" /></mesh>
      <group ref={lean}>
        {[0.55, -0.55].map((z, i) => (
          <mesh key={z} ref={(el) => { if (el) wheels.current[i] = el; }} position={[0, 0.36, z]} rotation={[0, Math.PI / 2, 0]} castShadow>
            <torusGeometry args={[0.33, 0.045, 8, 24]} /><meshStandardMaterial color="#1c1c1c" />
          </mesh>
        ))}
        <mesh position={[0, 0.6, 0]} rotation={[Math.PI / 2, 0, 0]} material={M.blue}><cylinderGeometry args={[0.035, 0.035, 1.05]} /></mesh>
        <mesh position={[0, 0.62, -0.5]} rotation={[0.3, 0, 0]} material={M.blue}><cylinderGeometry args={[0.03, 0.03, 0.6]} /></mesh>
        <mesh position={[0, 0.95, -0.58]} rotation={[0, 0, Math.PI / 2]} material={M.tire}><cylinderGeometry args={[0.025, 0.025, 0.6]} /></mesh>
        <mesh position={[0, 0.88, 0.3]} material={M.tire}><boxGeometry args={[0.14, 0.05, 0.25]} /></mesh>
        <mesh position={[0, 0.7, 0.62]}><boxGeometry args={[0.06, 0.06, 0.03]} /><meshStandardMaterial color="#ff2a2a" emissive="#ff2a2a" emissiveIntensity={2} toneMapped={false} /></mesh>
        <group ref={legs} position={[0, 0.55, 0.05]}>
          {[-1, 1].map((sd) => <mesh key={sd} position={[sd * 0.15, 0, sd * 0.15]} material={M.tire}><boxGeometry args={[0.04, 0.04, 0.3]} /></mesh>)}
        </group>
        {[-1, 1].map((sd) => <mesh key={sd} position={[sd * 0.15, 0.75, 0.1]} rotation={[0.4, 0, 0]} material={M.tire}><boxGeometry args={[0.13, 0.55, 0.14]} /></mesh>)}
        <mesh position={[0, 1.15, 0.05]} rotation={[-0.5, 0, 0]} castShadow><boxGeometry args={[0.45, 0.65, 0.3]} /><meshStandardMaterial color="#e9a92a" /></mesh>
        <mesh position={[0, 1.35, 0.3]} rotation={[-0.4, 0, 0]} castShadow><boxGeometry args={[0.6, 0.55, 0.42]} /><meshStandardMaterial color="#f2c230" roughness={0.5} /></mesh>
        {[-1, 1].map((sd) => <mesh key={sd} position={[sd * 0.22, 1.15, -0.25]} rotation={[-1.1, 0, 0]} material={M.yellow}><boxGeometry args={[0.1, 0.55, 0.1]} /></mesh>)}
        <mesh position={[0, 1.6, -0.18]}><sphereGeometry args={[0.17, 12, 10]} /><meshStandardMaterial color="#222" roughness={0.3} /></mesh>
      </group>
    </group>
  );
}

function Stepper({ g, onReady }: { g: Game; onReady: () => void }) {
  const { camera } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const first = useRef(true); const look = useMemo(() => new THREE.Vector3(), []);
  const pos = useMemo(() => new THREE.Vector3(3, 100, 8), []);
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    step(g, input, dt);
    for (const s of g.sounds) play(s); g.sounds.length = 0;
    updateAudio(g.v * 3.6, input.up, dt, g.phase === "run");
    const h = height(g.s); const sl = slope(g.s);
    const back = 5.2 + g.heat * 1.2; const up = 2.9 - Math.min(0, sl) * -4 * 0.25;
    const want = new THREE.Vector3(g.x * 0.75, height(g.s - back) + g.y * 0.6 + up, -(g.s - back));
    if (g.phase === "start") { want.set(3 + Math.sin(g.time) * 2, h + 3, -g.s + 6); }
    pos.lerp(want, first.current ? 1 : 1 - Math.exp(-7 * dt));
    camera.position.copy(pos);
    if (g.shake > 0) camera.position.add(new THREE.Vector3((Math.random() - 0.5) * g.shake * 0.4, (Math.random() - 0.5) * g.shake * 0.4, 0));
    const ahead = g.s + 14;
    look.set(g.x * 0.9, height(ahead) + 1.0, -ahead);
    camera.lookAt(look);
    camera.rotateZ(g.lean * 0.35);
    const fov = 62 + g.heat * 20;
    cam.fov += (fov - cam.fov) * (1 - Math.exp(-4 * dt)); cam.updateProjectionMatrix();
    if (first.current) { first.current = false; requestAnimationFrame(onReady); }
  });
  return null;
}

function SunFollow({ g }: { g: Game }) {
  const l = useRef<THREE.DirectionalLight>(null);
  useFrame(() => { const h = height(g.s); l.current!.position.set(g.x + 20, h + 40, -g.s + 15); l.current!.target.position.set(g.x, h, -g.s - 10); l.current!.target.updateMatrixWorld(); });
  return <directionalLight ref={l} intensity={2.4} color="#fff1d6" castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-25} shadow-camera-right={25} shadow-camera-top={30} shadow-camera-bottom={-20} />;
}

export function GameScene({ g, onReady }: { g: Game; onReady: () => void }) {
  return (
    <Canvas shadows dpr={[1, 1.75]} camera={{ fov: 62, near: 0.1, far: 400 }} gl={{ antialias: true }}>
      <color attach="background" args={["#9fd3f0"]} />
      <fog attach="fog" args={["#bfe0ee", 60, 220]} />
      <hemisphereLight args={["#cfe9ff", "#6f8a4a", 0.9]} />
      <SunFollow g={g} />
      <Environment resolution={64}>
        <Lightformer intensity={2} position={[0, 5, 0]} scale={[10, 10, 1]} rotation-x={Math.PI / 2} />
        <Lightformer intensity={1} color="#ffd9a0" position={[-5, 1, -1]} rotation-y={Math.PI / 2} scale={[20, 1, 1]} />
      </Environment>
      <Ground />
      <Scenery />
      <Targets g={g} />
      <Obstacles g={g} />
      <Rider g={g} />
      <Stepper g={g} onReady={onReady} />
    </Canvas>
  );
}
