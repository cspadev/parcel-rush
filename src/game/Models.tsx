import { Suspense, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Html, useGLTF, useTexture } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { KTX2Loader } from "three-stdlib";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import bicycle from "@/assets/models/road-bicycle.glb.asset.json";
import cyclist from "@/assets/models/cyclist.glb.asset.json";
import apartment from "@/assets/models/apartment-block.glb.asset.json";
import aspen from "@/assets/models/aspen.glb.asset.json";
import decoderJs from "@/assets/decoders/basis_transcoder.js.asset.json";
import decoderWasm from "@/assets/decoders/basis_transcoder.wasm.asset.json";
import { height, slope, zoneAt, worldAt, type Game, type Obstacle, type ObKind } from "./sim";
import sedan from "@/assets/models/family-sedan.glb.asset.json";
import walker from "@/assets/models/casual-walker.glb.asset.json";
import goose from "@/assets/models/goose.glb.asset.json";
import flamingo from "@/assets/models/flamingo.glb.asset.json";
import dog from "@/assets/models/dog.glb.asset.json";
import cart from "@/assets/models/street-food-stall-cart.glb.asset.json";
import bench from "@/assets/models/park-bench.glb.asset.json";
import banana from "@/assets/models/banana.glb.asset.json";
import mower from "@/assets/models/mower.glb.asset.json";
import sprinkler from "@/assets/models/sprinkler.glb.asset.json";
import tractor from "@/assets/models/farm-tractor.glb.asset.json";
import pickup from "@/assets/models/pickup-truck.glb.asset.json";
import barrel from "@/assets/models/wooden-barrel.glb.asset.json";
import barn from "@/assets/models/hay-barn.glb.asset.json";
import apple from "@/assets/models/red-apple.glb.asset.json";
import elephant from "@/assets/models/elephant.glb.asset.json";
import giraffe from "@/assets/models/giraffe.glb.asset.json";
import fallenLog from "@/assets/models/fallen-log.glb.asset.json";
import { buildingGround, buildingOffset, streetStations, terrainSurfaceHeight } from "./presentation";
import facade from "@/assets/stone-facade.jpg";

const decoders = new WeakMap<THREE.WebGLRenderer, KTX2Loader>();
function useModelAsset(url: string) {
  const gl = useThree((s) => s.gl);
  const decoder = useMemo(() => {
    const existing = decoders.get(gl);
    if (existing) return existing;
    const manager = new THREE.LoadingManager();
    manager.setURLModifier((path) => path.endsWith("basis_transcoder.js") ? decoderJs.url : path.endsWith("basis_transcoder.wasm") ? decoderWasm.url : path);
    const decoder = new KTX2Loader(manager).setTranscoderPath("/basis/").detectSupport(gl);
    decoders.set(gl, decoder);
    return decoder;
  }, [gl]);
  return useGLTF(url, false, true, (loader) => { loader.setKTX2Loader(decoder); });
}
function useModel(url: string) { return useModelAsset(url).scene; }

function copyModel(source: THREE.Object3D, targetHeight?: number) {
  const model = clone(source);
  model.traverse((o) => {
    if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true; }
  });
  if (targetHeight) {
    const bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const scale = targetHeight / Math.max(0.01, size.y);
    const wrapper = new THREE.Group();
    model.scale.multiplyScalar(scale);
    model.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
    wrapper.add(model);
    return wrapper;
  }
  return model;
}

const axis = new THREE.Vector3(0, 1, 0);
function aim(bone: THREE.Object3D | undefined, destination: THREE.Vector3) {
  if (!bone?.parent) return;
  const start = bone.getWorldPosition(new THREE.Vector3());
  const parentQ = bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
  const direction = destination.clone().sub(start).normalize().applyQuaternion(parentQ);
  bone.quaternion.setFromUnitVectors(axis, direction);
  bone.updateWorldMatrix(false, true);
}

function pedalLeg(thigh: THREE.Object3D | undefined, calf: THREE.Object3D | undefined, foot: THREE.Object3D | undefined, pedal: THREE.Vector3) {
  if (!thigh || !calf || !foot?.parent) return;
  const hip = thigh.getWorldPosition(new THREE.Vector3());
  const upper = calf.position.length(), lower = foot.position.length();
  const delta = pedal.clone().sub(hip);
  const distance = Math.max(0.01, Math.min(delta.length(), upper + lower - 0.001));
  const direction = delta.normalize();
  const forward = thigh.parent?.localToWorld(new THREE.Vector3(0, 0, 1)).sub(thigh.parent.getWorldPosition(new THREE.Vector3())) ?? new THREE.Vector3(0, 0, 1);
  const bend = forward.addScaledVector(direction, -forward.dot(direction)).normalize();
  const along = (upper * upper - lower * lower + distance * distance) / (2 * distance);
  const knee = hip.clone().addScaledVector(direction, along).addScaledVector(bend, Math.sqrt(Math.max(0, upper * upper - along * along)));
  aim(thigh, knee);
  aim(calf, pedal);
  // The shoe's toe bone runs along local +Y; keep it level, pointing bike-forward (+Z).
  const rider = thigh.parent?.parent;
  const facing = rider?.getWorldQuaternion(new THREE.Quaternion()) ?? new THREE.Quaternion();
  facing.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2));
  foot.quaternion.copy(foot.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(facing));
  foot.updateWorldMatrix(false, true);
}

export function DetailedCyclist({ g }: { g: Game }) {
  const bikeSource = useModel(bicycle.url);
  const riderSource = useModel(cyclist.url);
  const bike = useMemo(() => copyModel(bikeSource), [bikeSource]);
  const rider = useMemo(() => copyModel(riderSource), [riderSource]);
  const standing = useRef(0);
  const bag = useRef<THREE.Group>(null);
  const cadence = useRef(0);
  const bones = useMemo(() => {
    const map: Record<string, THREE.Object3D> = {};
    rider.traverse((o) => { if (o instanceof THREE.Bone) map[o.name] = o; });
    return map;
  }, [rider]);
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    standing.current += ((g.boostTime > 0 ? 1 : 0) - standing.current) * (1 - Math.exp(-10 * dt));
    cadence.current += dt * (g.boostTime > 0 ? 18 : Math.max(3, g.v * 0.5));
    for (const name of ["wheel_F", "wheel_R"]) {
      const wheel = bike.getObjectByName(name);
      if (wheel) wheel.rotation.x += g.v * dt / 0.336;
    }
    const crank = bike.getObjectByName("cranks");
    if (crank) crank.rotation.x = cadence.current;
    for (const suffix of ["L", "R"]) {
      const pedal = bike.getObjectByName(`pedal_${suffix}`);
      if (pedal) pedal.rotation.x = -cadence.current;
    }
    bike.updateMatrixWorld(true);
    const hips = bones["hips"];
    if (!hips) return;
    const rise = standing.current;
    if (bag.current) {
      bag.current.position.y = 1.27 + rise * 0.24;
      bag.current.position.z = -0.34 + rise * 0.08;
    }
    hips.position.set(0, 0.88 + rise * 0.28, -0.17 + rise * 0.08);
    hips.rotation.set(0.36 - rise * 0.16, 0, Math.sin(cadence.current) * rise * 0.065);
    rider.updateMatrixWorld(true);
    // Pose real skin joints toward pedal and handlebar positions in model space.
    for (const [side, suffix] of [[-1, "R"], [1, "L"]] as const) {
      const pedal = bike.getObjectByName(`pedal_${suffix}`);
      if (pedal) {
        const contact = pedal.localToWorld(new THREE.Vector3(side * 0.035, 0.075, -0.075));
        pedalLeg(bones[`thigh_${suffix}`], bones[`calf_${suffix}`], bones[`foot_${suffix}`], contact);
      }
      const elbow = rider.localToWorld(new THREE.Vector3(side * 0.28, 1.05 + rise * 0.12, 0.28));
      const hand = rider.localToWorld(g.towing !== null && suffix === "R" ? new THREE.Vector3(side * 0.25, 1.32, 1.03) : new THREE.Vector3(side * 0.21, 0.91, 0.51));
      aim(bones[`upperarm_${suffix}`], elbow);
      aim(bones[`forearm_${suffix}`], hand);
    }
  });
  return <group rotation-y={Math.PI}>
    <primitive object={bike} />
    <primitive object={rider} />
    <group ref={bag} position={[0, 1.27, -0.34]} rotation-x={-0.22}>
      <mesh castShadow><boxGeometry args={[0.53, 0.52, 0.35]} /><meshStandardMaterial color="goldenrod" roughness={0.9} /></mesh>
      <mesh position={[0, 0, -0.18]}><boxGeometry args={[0.46, 0.4, 0.015]} /><meshStandardMaterial color="darkgoldenrod" roughness={0.85} /></mesh>
      {[-0.22, 0.22].map((x) => <mesh key={x} position={[x, 0, -0.19]}><boxGeometry args={[0.035, 0.51, 0.025]} /><meshStandardMaterial color="black" roughness={0.85} /></mesh>)}
    </group>
  </group>;
}

function StreetModel({ url, s, side, g, tree }: { url: string; s: number; side: -1 | 1; g: Game; tree: boolean }) {
  const source = useModel(url);
  const variant = Math.abs(Math.floor(s / (tree ? 16 : 32)) * 2 + (side === 1 ? 0 : 1));
  const model = useMemo(() => {
    const copy = copyModel(source, tree ? 8 + variant % 3 : 13 + variant % 4);
    copy.rotation.y = tree ? variant * 1.73 : side * Math.PI / 2;
    copy.updateMatrixWorld(true);
    return copy;
  }, [source, tree, variant, side]);
  const placement = useMemo(() => {
    const bounds = new THREE.Box3().setFromObject(model);
    const x = tree ? side * (worldAt(s, g.level) === "zoo" ? 11 + (variant % 3) * 0.5 : 10.5) : buildingOffset(side, bounds.min.x, bounds.max.x);
    const ground = buildingGround(x, s, bounds.min.x, bounds.max.x, bounds.min.z, bounds.max.z, g.level);
    return { x, bounds, y: tree ? terrainSurfaceHeight(x, s, g.level) : ground.top + 0.02 };
  }, [model, tree, side, s, g.level, variant]);
  return <group name={`${tree ? "street-tree" : "street-building"}:${s}:${side}`} position={[placement.x, placement.y, -s]} dispose={null}>
    <primitive object={model} />
    {!tree && <BuildingFoundation x={placement.x} s={s} y={placement.y} bounds={placement.bounds} level={g.level} />}
  </group>;
}

function BuildingFoundation({ x, s, y, bounds, level }: { x: number; s: number; y: number; bounds: THREE.Box3; level: Game["level"] }) {
  const map = useTexture(facade);
  const geometry = useMemo(() => {
    const vertices: number[] = [], uv: number[] = [];
    const corners = [[bounds.min.x, bounds.min.z], [bounds.max.x, bounds.min.z], [bounds.max.x, bounds.max.z], [bounds.min.x, bounds.max.z]] as const;
    for (let edge = 0; edge < 4; edge++) {
      const a = corners[edge], b = corners[(edge + 1) % 4];
      if (!a || !b) continue;
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const steps = Math.ceil(length / 1.5);
      for (let i = 0; i < steps; i++) {
        const ax = a[0] + (b[0] - a[0]) * i / steps, az = a[1] + (b[1] - a[1]) * i / steps;
        const bx = a[0] + (b[0] - a[0]) * (i + 1) / steps, bz = a[1] + (b[1] - a[1]) * (i + 1) / steps;
        const ay = terrainSurfaceHeight(x + ax, s - az, level) - y - 0.08;
        const by = terrainSurfaceHeight(x + bx, s - bz, level) - y - 0.08;
        vertices.push(ax, 0, az, ax, ay, az, bx, 0, bz, bx, 0, bz, ax, ay, az, bx, by, bz);
        uv.push(i / steps, 1, i / steps, 0, (i + 1) / steps, 1, (i + 1) / steps, 1, i / steps, 0, (i + 1) / steps, 0);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
    return geo;
  }, [x, s, y, bounds, level]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh name="terrain-foundation" geometry={geometry} castShadow receiveShadow><meshStandardMaterial map={map} roughness={0.95} side={THREE.DoubleSide} /></mesh>;
}

export function DetailedStreet({ g }: { g: Game }) {
  const [, refresh] = useState(0);
  useEffect(() => { const id = setInterval(() => refresh((n) => n + 1), 200); return () => clearInterval(id); }, []);
  return <>
    {streetStations(g.s, 32).filter((s) => {
      const world = worldAt(s, g.level), zone = zoneAt(s);
      return s <= g.trackLength && (world === "village" || (world === "city" && (zone === 0 || zone === 1 || zone === 4)));
    }).flatMap((s) => ([-1, 1] as const).map((side) => <Suspense key={`b:${s}:${side}`} fallback={null}><StreetModel url={worldAt(s, g.level) === "village" ? barn.url : apartment.url} s={s} side={side} g={g} tree={false} /></Suspense>))}
    {streetStations(g.s, 16).filter((s) => s <= g.trackLength).flatMap((s) => ([-1, 1] as const).map((side) => <Suspense key={`t:${s}:${side}`} fallback={null}><StreetModel url={aspen.url} s={s} side={side} g={g} tree /></Suspense>))}
  </>;
}

const obstacleAssets: Record<Exclude<ObKind, "stream" | "gravel">, { url: string; height: number }> = {
  curb: { url: fallenLog.url, height: 0.3 },
  car: { url: sedan.url, height: 1.24 },
  tractor: { url: tractor.url, height: 2.6 },
  pickup: { url: pickup.url, height: 1.65 },
  barrel: { url: barrel.url, height: 0.9 },
  pedestrian: { url: walker.url, height: 1.8 },
  goose: { url: goose.url, height: 0.92 },
  flamingo: { url: flamingo.url, height: 1.65 },
  dog: { url: dog.url, height: 0.75 },
  cart: { url: cart.url, height: 1.35 },
  bench: { url: bench.url, height: 0.85 },
  banana: { url: banana.url, height: 0.08 },
  mower: { url: mower.url, height: 1.0 },
  sprinkler: { url: sprinkler.url, height: 0.35 },
  fruit: { url: apple.url, height: 0.26 },
};

function ImportedObstacle({ o, g }: { o: Obstacle; g: Game }) {
  const spec = obstacleAssets[o.kind === "stream" || o.kind === "gravel" ? "bench" : o.kind];
  const asset = useModelAsset(spec.url);
  const model = useMemo(() => {
    if (o.kind !== "curb") return copyModel(asset.scene, spec.height);
    // Retain the low hurdle's collision footprint, but draw bark and cut ends instead of a box.
    const log = copyModel(asset.scene);
    const bounds = new THREE.Box3().setFromObject(log);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const scale = new THREE.Vector3(o.w / Math.max(size.x, 0.01), spec.height / Math.max(size.y, 0.01), o.d / Math.max(size.z, 0.01));
    log.scale.multiply(scale);
    log.position.set(-center.x * scale.x, -bounds.min.y * scale.y, -center.z * scale.z);
    const wrapper = new THREE.Group();
    wrapper.name = `fallen-log:${o.id}`;
    wrapper.add(log);
    return wrapper;
  }, [asset.scene, spec.height, o.kind, o.w, o.d, o.id]);
  const fruitModels = useMemo(() => o.kind === "fruit" ? Array.from({ length: 7 }, () => model.clone(true)) : [], [model, o.kind]);
  const mixer = useMemo(() => {
    const m = new THREE.AnimationMixer(model);
    const clip = asset.animations.find((a) => a.name === "walk") ?? asset.animations[0];
    if (clip) m.clipAction(clip).play();
    return m;
  }, [model, asset.animations]);
  useEffect(() => () => { mixer.stopAllAction(); mixer.uncacheRoot(model); }, [mixer, model]);
  useFrame(() => { mixer.setTime(g.time); });
  if (o.kind === "fruit") return <>{fruitModels.map((fruit, i) => <primitive key={i} object={fruit} position={[(Math.sin(o.id + i * 7) * 0.5), 0, Math.cos(o.id + i * 11) * 0.25]} />)}</>;
  return <primitive object={model} />;
}

function ObstacleInstance({ o, g }: { o: Obstacle; g: Game }) {
  const root = useRef<THREE.Group>(null);
  useFrame(() => {
    const r = root.current;
    if (!r) return;
    const ahead = o.s - g.s;
    r.visible = ahead < 180 && ahead > -20;
    const surface = o.kind === "stream" || o.kind === "gravel";
    const vehicle = o.kind === "car" || o.kind === "tractor" || o.kind === "pickup";
    const facing = vehicle ? (o.vx ? Math.sign(o.vx) * Math.PI / 2 : o.towStop !== undefined ? Math.PI : 0) : o.vx ? Math.sign(o.vx) * Math.PI / 2 : Math.PI;
    r.position.set(o.x, height(o.s, g.level) + (o.hit && !surface ? 0.6 : 0), -o.s);
    r.rotation.set((vehicle && !o.vx) || o.kind === "curb" ? Math.atan(slope(o.s, g.level)) : 0, surface ? 0 : facing, o.hit && !surface ? Math.min(1.6, g.time % 3) : 0);
  });
  return <group ref={root}>
    {o.kind === "stream" || o.kind === "gravel" ? <SurfaceHazard o={o} g={g} /> : <ImportedObstacle o={o} g={g} />}
  </group>;
}

function SurfaceHazard({ o, g }: { o: Obstacle; g: Game }) {
  const water = useRef<THREE.Mesh>(null);
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas"); canvas.width = canvas.height = 128;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = o.kind === "stream" ? "#368d99" : "#797d77"; ctx.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 450; i++) {
        ctx.fillStyle = o.kind === "stream" ? "rgba(223,250,249,0.38)" : i % 2 ? "#bbbcb4" : "#4f554f";
        const x = (Math.sin(i * 17 + o.id) + 1) * 64, y = (Math.cos(i * 31) + 1) * 64;
        ctx.fillRect(x, y, o.kind === "stream" ? 16 : 3, 2);
      }
    }
    const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(o.kind === "stream" ? 4 : 2, 2); return t;
  }, [o.id, o.kind]);
  useEffect(() => () => texture.dispose(), [texture]);
  useFrame(() => { if (o.kind === "stream") texture.offset.x = g.time * 0.12; });
  return <group rotation-x={Math.atan(slope(o.s, g.level))}>
    <mesh ref={water} position={[0, 0.025, 0]} rotation-x={-Math.PI / 2} receiveShadow>
      <planeGeometry args={[o.w, o.d]} />
      <meshStandardMaterial map={texture} roughness={o.kind === "stream" ? 0.15 : 0.95} metalness={o.kind === "stream" ? 0.25 : 0} polygonOffset polygonOffsetFactor={-3} />
    </mesh>
    {o.kind === "stream" && [-1, 1].map((side) => <mesh key={side} position={[side * 5.8, 0.08, 0]} castShadow><sphereGeometry args={[0.25, 8, 6]} /><meshStandardMaterial color="gray" roughness={0.95} /></mesh>)}
  </group>;
}

export function DetailedObstacles({ g }: { g: Game }) {
  const [, refresh] = useState(0);
  useEffect(() => { const id = setInterval(() => refresh((n) => n + 1), 200); return () => clearInterval(id); }, []);
  return <>{g.obstacles.filter((o) => o.s - g.s < 210 && o.s - g.s > -30).map((o) => <Suspense key={o.id} fallback={null}><ObstacleInstance o={o} g={g} /></Suspense>)}</>;
}

function HabitatAnimal({ giraffeHabitat }: { giraffeHabitat: boolean }) {
  const source = useModel(giraffeHabitat ? giraffe.url : elephant.url);
  const animal = useMemo(() => copyModel(source, giraffeHabitat ? 5.1 : 3.6), [source, giraffeHabitat]);
  return <primitive object={animal} rotation-y={giraffeHabitat ? -0.7 : 0.9} />;
}

function Habitat({ s, side, g, portal }: { s: number; side: number; g: Game; portal: RefObject<HTMLDivElement | null> }) {
  const giraffeHabitat = side < 0;
  const bars = useRef<THREE.InstancedMesh>(null);
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas"); canvas.width = canvas.height = 128;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "darkkhaki"; ctx.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 900; i++) { ctx.fillStyle = i % 2 ? "olivedrab" : "tan"; ctx.fillRect((Math.sin(i * 17) + 1) * 64, (Math.cos(i * 23) + 1) * 64, 2, 2); }
    }
    const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 8); return t;
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);
  useEffect(() => {
    const mesh = bars.current; if (!mesh) return;
    const matrix = new THREE.Matrix4(); let i = 0;
    for (const x of [-6, 6]) for (let z = -10; z <= 10; z += 0.5) { matrix.makeTranslation(x, 1.8, z); mesh.setMatrixAt(i++, matrix); }
    for (const z of [-10, 10]) for (let x = -5.5; x <= 5.5; x += 0.5) { matrix.makeTranslation(x, 1.8, z); mesh.setMatrixAt(i++, matrix); }
    mesh.instanceMatrix.needsUpdate = true;
  }, []);
  return <group position={[side * 18, height(s, g.level) + 0.07, -s]} rotation-x={Math.atan(slope(s, g.level))}>
    <mesh rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[12, 20]} /><meshStandardMaterial map={texture} roughness={0.98} /></mesh>
    <instancedMesh ref={bars} args={[undefined, undefined, 128]} castShadow><cylinderGeometry args={[0.035, 0.035, 3.6, 5]} /><meshStandardMaterial color="dimgray" metalness={0.65} roughness={0.45} /></instancedMesh>
    {[-1, 1].map((edge) => <group key={edge}>
      {[0.25, 1.8, 3.6].map((y) => <group key={y}>
        <mesh position={[edge * 6, y, 0]}><boxGeometry args={[0.12, 0.12, 20.2]} /><meshStandardMaterial color="dimgray" metalness={0.6} roughness={0.45} /></mesh>
        <mesh position={[0, y, edge * 10]}><boxGeometry args={[12.2, 0.12, 0.12]} /><meshStandardMaterial color="dimgray" metalness={0.6} roughness={0.45} /></mesh>
      </group>)}
    </group>)}
    <Suspense fallback={null}><HabitatAnimal giraffeHabitat={giraffeHabitat} /></Suspense>
    <mesh position={[3, 0.25, -5]} rotation-x={-Math.PI / 2}><circleGeometry args={[1.8, 24]} /><meshStandardMaterial color="cadetblue" metalness={0.2} roughness={0.2} /></mesh>
    <mesh position={[-3, 0.8, 5]} castShadow><dodecahedronGeometry args={[1.3, 1]} /><meshStandardMaterial color="gray" roughness={0.95} /></mesh>
    {g.phase === "run" && <Html {...(portal.current ? { portal: { current: portal.current } } : {})} position={[-side * 6, 4.1, 4]} center zIndexRange={[8, 0]}><div className="whitespace-nowrap rounded-md border border-hud-border bg-hud/90 px-2 py-1 font-hud text-xs font-bold text-hud-foreground">{giraffeHabitat ? "RETICULATED GIRAFFE" : "AFRICAN ELEPHANT"}</div></Html>}
  </group>;
}

export function ZooHabitats({ g, portal }: { g: Game; portal: RefObject<HTMLDivElement | null> }) {
  const [, refresh] = useState(0);
  useEffect(() => { const id = setInterval(() => refresh((n) => n + 1), 200); return () => clearInterval(id); }, []);
  const start = g.level === "all" ? 3000 : 0;
  if (g.level !== "zoo" && g.level !== "all") return null;
  const habitats = Array.from({ length: 30 }, (_, i) => ({ s: start + 60 + i * 96, side: i % 2 ? -1 : 1 }));
  return <>{habitats.filter((h) => h.s - g.s < 170 && h.s - g.s > -30).map((h) => <Habitat key={h.s} {...h} g={g} portal={portal} />)}</>;
}
