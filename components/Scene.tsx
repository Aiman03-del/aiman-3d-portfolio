"use client";

import { Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF, useTexture } from "@react-three/drei";
import { clone as skeletonClone } from "three/examples/jsm/utils/SkeletonUtils.js";
import SafeBoundary from "./ErrorBoundary";
import { scrollStore } from "@/lib/store";
import { favourites, projects } from "@/lib/data";


/* ------------------------------------------------------------------ */
/* Safe asset loading: a missing/failed model or texture returns null  */
/* (and is skipped by the component) instead of throwing and crashing  */
/* the whole page. Suspense promises are re-thrown untouched so the    */
/* loader and per-group <Suspense> boundaries behave as before.        */
/* ------------------------------------------------------------------ */
const warnedAssets = new Set<string>();
function assetFailed(kind: string, url: string, err: unknown) {
  if (!warnedAssets.has(url)) {
    warnedAssets.add(url);
    console.warn(`[scene] ${kind} skipped (failed to load): ${url}`, err);
  }
  return null;
}
function isSuspensePromise(v: unknown): v is Promise<unknown> {
  return typeof (v as { then?: unknown } | null)?.then === "function";
}
function useSafeGLTF(url: string) {
  try {
    return useGLTF(url);
  } catch (err) {
    if (isSuspensePromise(err)) throw err;
    return assetFailed("model", url, err);
  }
}
function useSafeTexture(url: string) {
  try {
    return useTexture(url);
  } catch (err) {
    if (isSuspensePromise(err)) throw err;
    return assetFailed("texture", url, err);
  }
}
function useSafeTextures(urls: string[]) {
  try {
    return useTexture(urls);
  } catch (err) {
    if (isSuspensePromise(err)) throw err;
    return assetFailed("textures", urls.join(", "), err);
  }
}

/** One scene group behind its own error + suspense boundary: if anything
    in the group fails, only that group is skipped. */
function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <SafeBoundary label={label}>
      <Suspense fallback={null}>{children}</Suspense>
    </SafeBoundary>
  );
}

function StageGate({ min = 0, max = 1, children }: { min?: number; max?: number; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null!);
  useFrame(() => {
    if (ref.current) {
      const p = scrollStore.progress;
      ref.current.visible = p >= min && p <= max;
    }
  });
  return <group ref={ref}>{children}</group>;
}

/* ------------------------------------------------------------------ */
/* Camera journey keyframes: [progress, position, lookAt]              */
/* ------------------------------------------------------------------ */
const KEYS: [number, [number, number, number], [number, number, number]][] = [
  [0.0, [0, 5.0, 17], [0, 4.2, -40]], // hero: palace facade, road ahead
  [0.1, [0, 4.7, -8], [0, 4.4, -42]], // down the lamp-lit road
  [0.16, [0, 4.0, -26], [0, 3.8, -42]], // centred on the main door
  [0.19, [0, 3.6, -33], [0, 3.8, -46]], // door opening ahead, dead centre
  [0.202, [0, 3.6, -39.5], [0, 3.8, -54]], // THROUGH main door centre (x=0, z=-39.5)
  [0.225, [0, 3.8, -47], [-8, 5.2, -54]], // inside Room 1, turn to projects
  [0.26, [0, 5.4, -54], [-15.55, 5.65, -54]],
  // 0.27-0.355 project override (camera turns around Room 1 walls);
  // 0.375-0.465 cinema override
  [0.362, [-10, 4.6, -58], [-10, 4.6, -66]], // line up on Room 2 door centre
  [0.378, [-10, 4.6, -66], [-10, 4.8, -78]], // THROUGH door centre (x=-10, z=-66)
  [0.392, [-10, 4.8, -72], [-15.55, 5.9, -73]], // inside Room 2, Breaking Bad first (left wall)
  [0.472, [10, 4.6, -82], [10, 4.6, -90]], // line up on Room 3 door centre
  [0.488, [10, 4.6, -90], [10, 4.8, -102]], // THROUGH door centre (x=10, z=-90)
  [0.502, [7, 5.2, -98], [0.9, 5.7, -113.5]], // Room 3 office, portrait + name wall
  [0.54, [-10, 4.6, -106], [-10, 4.6, -114]], // line up on Room 4 door centre
  [0.556, [-10, 4.6, -114], [-10, 4.8, -126]], // THROUGH door centre (x=-10, z=-114)
  [0.57, [-6, 5.0, -121], [-15.55, 5.85, -126]], // Room 4: Navy board, left wall
  [0.618, [6, 4.8, -129], [10, 4.6, -138]], // turn toward Room 5 door
  [0.622, [10, 4.6, -130], [10, 4.6, -138]], // line up on Room 5 door centre
  [0.638, [10, 4.6, -138], [10, 4.8, -150]], // THROUGH door centre (x=10, z=-138)
  [0.652, [9, 5.2, -146], [5, 5.85, -161.5]], // Room 5 services boards
  [0.697, [-10, 4.6, -154], [-10, 4.6, -162]], // line up on Room 6 door centre
  [0.713, [-10, 4.6, -162], [-10, 4.8, -174]], // THROUGH door centre (x=-10, z=-162)
  [0.727, [-6, 5.0, -169], [0, 5.8, -185]], // Room 6 contact
  [0.767, [10, 4.6, -178], [10, 4.6, -186]], // line up on guestbook door centre
  [0.783, [10, 4.6, -186], [10, 5.2, -198]], // THROUGH door centre (x=10, z=-186)
  [0.797, [6, 5.2, -193], [0, 6.8, -210]], // Room 7 guestbook, window ahead
  [0.83, [0, 6.2, -196], [0, 7.6, -224]],
  [0.875, [0, 7.4, -202], [0, 10, -246]], // rising to window
  [0.91, [0, 9.6, -218], [0, 12.5, -272]], // out the window to sky
  [0.96, [3, 12.8, -240], [0, 12, -282]],
  [1.0, [3.5, 12.4, -250], [0, 12, -284]], // finale plane
];

const SKY: [number, string, number][] = [
  // [progress, sky/fog colour, environment intensity]
  [0.0, "#b9cdd8", 0.55],
  [0.2, "#c3cfd2", 0.5],
  [0.22, "#9a7350", 0.34], // warm glow spilling from the palace door
  [0.3, "#5a4632", 0.24],
  [0.7, "#33291f", 0.18],
  [0.79, "#10182e", 0.09],
  [0.83, "#070d1a", 0.05],
  [0.9, "#cfe3ee", 0.4],
  [1.0, "#dcecf4", 0.45],
];

function sampleKeys(p: number, outPos: THREE.Vector3, outTgt: THREE.Vector3) {
  let i = 0;
  while (i < KEYS.length - 2 && p > KEYS[i + 1][0]) i++;
  const [p0, a, at] = KEYS[i];
  const [p1, b, bt] = KEYS[i + 1];
  let t = THREE.MathUtils.clamp((p - p0) / (p1 - p0), 0, 1);
  t = t * t * (3 - 2 * t); // smoothstep
  outPos.set(
    THREE.MathUtils.lerp(a[0], b[0], t),
    THREE.MathUtils.lerp(a[1], b[1], t),
    THREE.MathUtils.lerp(a[2], b[2], t)
  );
  outTgt.set(
    THREE.MathUtils.lerp(at[0], bt[0], t),
    THREE.MathUtils.lerp(at[1], bt[1], t),
    THREE.MathUtils.lerp(at[2], bt[2], t)
  );
}

const _c1 = new THREE.Color();
const _c2 = new THREE.Color();
function sampleSky(p: number, out: THREE.Color): number {
  let i = 0;
  while (i < SKY.length - 2 && p > SKY[i + 1][0]) i++;
  const [p0, c0, e0] = SKY[i];
  const [p1, c1, e1] = SKY[i + 1];
  const t = THREE.MathUtils.clamp((p - p0) / (p1 - p0), 0, 1);
  _c1.set(c0);
  _c2.set(c1);
  out.copy(_c1).lerp(_c2, t);
  return THREE.MathUtils.lerp(e0, e1, t);
}

/* ------------------------------------------------------------------ */
/* Wall galleries: projects on the hall's left wall (arrow-driven),    */
/* movie posters two per wall on four walls (scroll-driven). Shared  */
/* so the camera stops line up with the frames exactly.                */
/* ------------------------------------------------------------------ */
/* Projects hang on THREE walls of Room 1 (left, back, right, front
   beside the entrance) — the camera stands near the room centre and
   turns around the room from one to the next. */
const PROJECT_SPOTS: {
  pos: [number, number, number];
  rotY: number;
  cam: [number, number, number];
  tgt: [number, number, number];
}[] = [
  { pos: [-15.55, 5.7, -54], rotY: Math.PI / 2, cam: [-3.4, 5.5, -54], tgt: [-15.55, 5.65, -54] }, // left wall
  { pos: [5, 5.7, -65.55], rotY: 0, cam: [5, 5.5, -52.5], tgt: [5, 5.65, -65.55] }, // back wall
  { pos: [15.55, 5.7, -54], rotY: -Math.PI / 2, cam: [3.4, 5.5, -54], tgt: [15.55, 5.65, -54] }, // right wall
  { pos: [7.5, 5.7, -42.45], rotY: Math.PI, cam: [7.5, 5.5, -55.5], tgt: [7.5, 5.65, -42.45] }, // front wall, beside entrance
];
/* History: FOUR boards, one per wall of Room 4 (z -114..-138),
   gilt-framed like the office portrait. Camera stands near the room
   centre (0,-126) and turns wall to wall: Navy (left) -> Programming
   Hero (back) -> Internship (right) -> Now + Skills (front).
   Front board clears the entry door (x=-10); back board clears the
   exit door (x=10). */
const HISTORY_SPOTS: {
  pos: [number, number, number];
  rotY: number;
  cam: [number, number, number];
  tgt: [number, number, number];
}[] = [
  { pos: [-15.55, 5.9, -126], rotY: Math.PI / 2, cam: [-1.2, 5.4, -126], tgt: [-15.55, 5.85, -126] },
  { pos: [-2, 5.9, -137.55], rotY: 0, cam: [-2, 5.4, -126], tgt: [-2, 5.85, -137.55] },
  { pos: [15.55, 5.9, -126], rotY: -Math.PI / 2, cam: [1.2, 5.4, -126], tgt: [15.55, 5.85, -126] },
  { pos: [2, 5.9, -114.45], rotY: Math.PI, cam: [2, 5.4, -126], tgt: [2, 5.85, -114.45] },
];
/* STANDARD FRAME SIZE everywhere: every wall board/poster/photo in
   every room uses the same outer frame 5.6 x 7.0 (project mockups
   use the same frame turned landscape, 7.0 x 5.6), gold inner trim,
   picture light on top. The suit portrait frame is the same size
   but specially ornate (double gilt trim, corner rosettes, crest). */
/* EVERY item in every room gets its own dedicated straight-on
   camera stop; scrolling moves item to item with a dwell on each.
   Projects (4), movies (8) and history boards (4) have their spots
   above; office items, service boards and the contact board below. */
type ItemStop = { cam: [number, number, number]; tgt: [number, number, number] };
const OFFICE_STOPS: ItemStop[] = [
  { cam: [0.1, 5.6, -100.5], tgt: [0.1, 5.9, -113.55] }, // portrait + name wall, straight-on
  { cam: [6, 4.6, -95.8], tgt: [6, 2.2, -104] }, // desk + chairs facing it
  { cam: [-4.2, 4.8, -99], tgt: [-10.5, 2.0, -103.5] }, // rest corner, around the side
  { cam: [7.5, 5.2, -102], tgt: [15.3, 4.6, -102] }, // bookshelf, right wall
];
/* Services: three boards on THREE walls (left, back, right); the
   front/door wall (z=-138, entry door x=10) stays empty. */
const SERVICE_SPOTS: { pos:[number,number,number]; rotY:number; cam:[number,number,number]; tgt:[number,number,number] }[] = [
  { pos: [-15.55, 5.9, -150], rotY: Math.PI/2, cam: [-1.2, 5.4, -150], tgt: [-15.55, 5.85, -150] }, // left
  { pos: [2, 5.9, -161.55], rotY: 0, cam: [2, 5.4, -150], tgt: [2, 5.85, -161.55] }, // back (clear of exit door x=-10)
  { pos: [15.55, 5.9, -150], rotY: -Math.PI/2, cam: [1.2, 5.4, -150], tgt: [15.55, 5.85, -150] }, // right
];
const SERVICE_STOPS: ItemStop[] = SERVICE_SPOTS.map((sp)=>({cam:sp.cam,tgt:sp.tgt}));
const CONTACT_STOPS: ItemStop[] = [
  { cam: [0, 5.4, -165.5], tgt: [0, 2.7, -177] }, // desk + seated working character
  { cam: [0, 5.6, -172.5], tgt: [0, 5.9, -185.55] }, // Let's Talk board
];
const GUESTBOOK_STOPS: ItemStop[] = [
  { cam: [-1.5, 4.6, -198], tgt: [-9.5, 1.8, -198] }, // bed from the side
  { cam: [0, 5.8, -196], tgt: [0, 6.4, -210] }, // then moon / window
];
const PROJECT_WALL_X = -15.55;
/* Every palace door: wall z, centre x, and the scroll progress at
   which the camera crosses it. Panels swing open just before that. */
const DOORS = [
  { z: -39.5, doorX: 0, cross: 0.202 },
  { z: -66, doorX: -10, cross: 0.378 },
  { z: -90, doorX: 10, cross: 0.488 },
  { z: -114, doorX: -10, cross: 0.556 },
  { z: -138, doorX: 10, cross: 0.638 },
  { z: -162, doorX: -10, cross: 0.713 },
  { z: -186, doorX: 10, cross: 0.783 },
];
/* Movies hang TWO per wall on all FOUR walls of Room 2 (z -66..-90),
   same style as the project room: camera stands near the room centre
   (0,-78) and turns wall to wall as you scroll. Order starts with
   Breaking Bad on the left wall, then back, right, front walls.
   Front-wall posters clear the entry door (x=-10); back-wall posters
   clear the exit door (x=10). */
const MOVIE_SPOTS: {
  pos: [number, number, number];
  rotY: number;
  cam: [number, number, number];
  tgt: [number, number, number];
}[] = [
  { pos: [-15.55, 5.9, -73], rotY: Math.PI / 2, cam: [-1.2, 5.4, -73], tgt: [-15.55, 5.85, -73] }, // Breaking Bad, left
  { pos: [-15.55, 5.9, -83], rotY: Math.PI / 2, cam: [-1.2, 5.4, -83], tgt: [-15.55, 5.85, -83] }, // Money Heist, left
  { pos: [-6.5, 5.9, -89.55], rotY: 0, cam: [-6.5, 5.4, -78], tgt: [-6.5, 5.85, -89.55] }, // Game of Thrones, back
  { pos: [0.5, 5.9, -89.55], rotY: 0, cam: [0.5, 5.4, -78], tgt: [0.5, 5.85, -89.55] }, // Dark, back
  { pos: [15.55, 5.9, -83], rotY: -Math.PI / 2, cam: [1.2, 5.4, -83], tgt: [15.55, 5.85, -83] }, // Interstellar, right
  { pos: [15.55, 5.9, -73], rotY: -Math.PI / 2, cam: [1.2, 5.4, -73], tgt: [15.55, 5.85, -73] }, // 13 Reasons Why, right
  { pos: [6.5, 5.9, -66.45], rotY: Math.PI, cam: [6.5, 5.4, -78], tgt: [6.5, 5.85, -66.45] }, // (500) Days of Summer, front
  { pos: [-0.5, 5.9, -66.45], rotY: Math.PI, cam: [-0.5, 5.4, -78], tgt: [-0.5, 5.85, -66.45] }, // The Body, front
];
function smooth01(t: number) {
  const c = THREE.MathUtils.clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

/* ------------------------------------------------------------------ */
/* Procedural canvas textures                                          */
/* ------------------------------------------------------------------ */
function makePosterTexture(title: string, hue: string) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 384;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createLinearGradient(0, 0, 0, 384);
  grad.addColorStop(0, hue);
  grad.addColorStop(1, "#14100c");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 384);
  // soft light disc
  const rg = ctx.createRadialGradient(128, 140, 10, 128, 140, 150);
  rg.addColorStop(0, "rgba(255,240,210,0.26)");
  rg.addColorStop(1, "rgba(255,240,210,0)");
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, 256, 384);
  ctx.strokeStyle = "rgba(246,239,221,0.55)";
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, 228, 356);
  ctx.fillStyle = "#f6efdd";
  ctx.textAlign = "center";
  ctx.font = "300 34px Georgia, serif";
  const words = title.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    if ((line + " " + w).trim().length > 12) {
      lines.push(line.trim());
      line = w;
    } else line += " " + w;
  }
  lines.push(line.trim());
  lines.forEach((l, idx) => ctx.fillText(l, 128, 268 + idx * 40));
  ctx.font = "600 11px Arial";
  ctx.fillStyle = "rgba(246,239,221,0.7)";
  ctx.fillText("C I N E O R B I T", 128, 348);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeBillboardTexture() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 640;
  const ctx = c.getContext("2d")!;
  ctx.scale(2, 2);
  ctx.fillStyle = "#f6efdd";
  ctx.fillRect(0, 0, 512, 320);
  ctx.strokeStyle = "#8a6a45";
  ctx.lineWidth = 6;
  ctx.strokeRect(16, 16, 480, 288);
  ctx.textAlign = "center";
  ctx.fillStyle = "#97794f";
  ctx.font = "600 22px Arial";
  ctx.fillText("O P E N   F O R   W O R K", 256, 84);
  ctx.fillStyle = "#2b2118";
  ctx.font = "italic 300 54px Georgia, serif";
  ctx.fillText("Websites that", 256, 158);
  ctx.fillText("people trust", 256, 220);
  ctx.fillStyle = "#b35c1e";
  ctx.font = "600 24px Arial";
  ctx.fillText("React · Next.js · Chattogram", 256, 272);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeNoteTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 640;
  const ctx = c.getContext("2d")!;
  ctx.scale(2, 2);
  ctx.fillStyle = "#fdfaf2";
  ctx.fillRect(0, 0, 256, 320);
  ctx.fillStyle = "#d8cfba";
  ctx.fillRect(28, 28, 200, 190);
  ctx.fillStyle = "#8a6a45";
  ctx.font = "italic 300 30px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("Aiman", 128, 150);
  ctx.fillStyle = "#4c3d2c";
  ctx.font = "italic 19px Georgia, serif";
  ctx.fillText("Built to last.", 128, 258);
  ctx.fillText("Scroll, let the wind take it.", 128, 286);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ------------------------------------------------------------------ */
/* Deterministic scatter helper                                        */
/* ------------------------------------------------------------------ */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/* ------------------------------------------------------------------ */
/* Landscape: hills, ground, path, trees, petals                       */
/* ------------------------------------------------------------------ */
function DaySky() {
  /* Clean light gradient sky for the hero (the forest-clearing skybox
     was removed at the owner's request — it made the scene messy).
     Fades out into hall/night/sunset. No model, no download. */
  const mat = useRef<THREE.ShaderMaterial>(null!);
  useFrame(() => {
    if (mat.current)
      mat.current.uniforms.uOpacity.value =
        THREE.MathUtils.clamp((0.34 - scrollStore.progress) / 0.1, 0, 1);
  });
  return (
    <mesh position={[0, 8, -60]} renderOrder={-11}>
      <sphereGeometry args={[240, 16, 12]} />
      <shaderMaterial
        ref={mat}
        side={THREE.BackSide}
        transparent
        depthWrite={false}
        fog={false}
        uniforms={{ uOpacity: { value: 1 } }}
        vertexShader={`varying vec3 vPos; void main(){ vPos=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`}
        fragmentShader={`varying vec3 vPos; uniform float uOpacity;
          void main(){
            float h = clamp(normalize(vPos).y * 0.5 + 0.5, 0.0, 1.0);
            vec3 horizon = vec3(0.98, 0.88, 0.74);
            vec3 mid     = vec3(0.66, 0.81, 0.90);
            vec3 zenith  = vec3(0.36, 0.62, 0.86);
            vec3 col = mix(horizon, mid, smoothstep(0.42, 0.58, h));
            col = mix(col, zenith, smoothstep(0.58, 0.9, h));
            gl_FragColor = vec4(col, uOpacity);
          }`}
      />
    </mesh>
  );
}

function Landscape({ mobile, lite = false }: { mobile: boolean; lite?: boolean }) {
  /* User's tileable grass texture (CC BY 4.0 by Aartee, extracted from
     "Generic grass" GLB, 512px WebP) as the grass floor. */
  const grassTextures = useSafeTextures([
    "/textures/grass-ground.webp",
    "/textures/grass-ground-normal.webp",
  ]);
  const grassMap = grassTextures?.[0] ?? null;
  const grassNormal = grassTextures?.[1] ?? null;
  const hillGrassMap = useMemo(() => {
    if (!grassMap) return null;
    const t = grassMap.clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(26, 13);
    t.needsUpdate = true;
    return t;
  }, [grassMap]);
  useMemo(() => {
    if (!grassMap || !grassNormal || !hillGrassMap) return;
    for (const tex of [grassMap, grassNormal]) {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(64, 64);
      tex.anisotropy = 4;
    }
    grassMap.colorSpace = THREE.SRGBColorSpace;
    hillGrassMap.colorSpace = THREE.SRGBColorSpace;
  }, [grassMap, grassNormal, hillGrassMap]);
  const sakura = useSafeGLTF("/models/sakura-tree.glb");
  /* Street Lamp by kotelev (CC Attribution) lining the road */
  const roadLamp = useSafeGLTF("/models/street-lamp.glb");
  const roadLamps = useMemo(() => {
    if (!roadLamp) return [];
    const out: { clone: THREE.Object3D; pos: [number, number, number]; light: boolean }[] = [];
    for (let i = 0; i < 6; i++) {
      for (const side of [-1, 1]) {
        const clone = roadLamp.scene.clone(true);
        clone.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) o.castShadow = true;
        });
        out.push({
          clone,
          pos: [side * 2.7, 0, 10 - i * 8.4],
          light: i % 3 === 1 && side === 1,
        });
      }
    }
    return out;
  }, [roadLamp]);
  const stones = useSafeGLTF("/models/stepping-stones.glb");
  const stonePath = useMemo(() => {
    if (!stones) return [];
    const rand = seeded(77);
    return Array.from({ length: 24 }, (_, i) => {
      const clone = stones.scene.clone(true);
      clone.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) o.receiveShadow = true;
      });
      return {
        clone,
        pos: [(rand() - 0.5) * 0.5, 0.015, 19 - i * 2.5] as [number, number, number],
        rot: Math.PI / 2 + (rand() - 0.5) * 0.14,
      };
    });
  }, [stones]);
  const trees = useMemo(() => {
    const rand = seeded(42);
    const list: { pos: [number, number, number]; scale: number; rot: number }[] = [];
    // side/front framing only — owner asked for no trees behind the house,
    // so nothing blocks the palace facade (front z=-40)
    const spots: [number, number][] = [
      [-10.4, -11], [10.8, -13], [-8.2, -12], [8.8, -15],
      [-9.6, -19], [10.2, -22], [-11, -26], [11.5, -28],
      // road rows flanking the approach to the castle door
      [-5.4, 6], [5.6, 3], [-11.2, -23], [11.4, -25], [-14.5, -34], [14.5, -34],
    ];
    for (const [x, z] of spots) {
      list.push({
        // portrait: pull the sakura rows inward — at desktop x they sit
        // outside the narrow horizontal FOV and the hero loses its frame
        pos: [
          x * (mobile ? 0.68 : 1) + (rand() - 0.5) * 2,
          -0.35,
          z + (mobile ? -7 : 0) + (rand() - 0.5) * 3,
        ],
        scale: (1.55 + rand() * 0.75) * (mobile ? 0.82 : 1),
        rot: rand() * Math.PI * 2,
      });
    }
    return list;
  }, [mobile]);

  const treeClones = useMemo(
    () =>
      !sakura
        ? []
        : trees.map((t, i) => {
        /* Owner's chosen sakura: "Sakura tree" by TatianaDevos
           (CC BY-NC-ND 4.0), optimised 2.05 MB -> 323 KB, joined.
           Stray box/sandals nodes in the source are hidden; the tree
           is normalised to ~6-8 units tall, centred on its trunk. */
        const clone = sakura.scene.clone(true);
        clone.traverse((o) => {
          if (/sandals|box002/i.test(o.name)) o.visible = false;
          if ((o as THREE.Mesh).isMesh) {
            o.castShadow = true;
            o.receiveShadow = true;
            const src = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
            if (src && /leaves/i.test(src.name)) {
              const mat = src.clone();
              mat.alphaTest = 0.015;
              mat.transparent = false;
              mat.side = THREE.DoubleSide;
              mat.color = new THREE.Color("#ffd9e8");
              mat.emissive = new THREE.Color("#f2a0bc");
              mat.emissiveIntensity = 0.24;
              if (src.map) mat.emissiveMap = src.map;
              (o as THREE.Mesh).material = mat;
            }
          }
        });
        const box = new THREE.Box3().setFromObject(clone);
        const size = box.getSize(new THREE.Vector3());
        const centre = box.getCenter(new THREE.Vector3());
        const k = (3.6 * t.scale) / Math.max(size.y, 0.001);
        const wrap = new THREE.Group();
        clone.position.set(-centre.x, -box.min.y, -centre.z);
        wrap.add(clone);
        /* The owner's sakura canopy is sparse (bare pink branches).
           Densify with the model's OWN leaves geometry only: two
           extra leaves-only copies rotated around the trunk and
           slightly shrunk/lifted. No invented blobs. */
        for (const [ry, s, dy] of (lite ? [[0.7, 1.18, 0.05]] : [[0.7, 1.18, 0.05], [2.15, 1.24, 0.1], [-1.6, 1.2, 0.15]]) as readonly (readonly [number, number, number])[]) {
          const extra = sakura.scene.clone(true);
          extra.traverse((o) => {
            if (/sandals|box002/i.test(o.name)) o.visible = false;
            if ((o as THREE.Mesh).isMesh) {
              const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
              if (!m || !/leaves/i.test(m.name)) o.visible = false;
              else {
                const mat = m.clone();
                mat.alphaTest = 0;
                mat.transparent = true;
                mat.opacity = 0.96;
                mat.depthWrite = false;
                mat.side = THREE.DoubleSide;
                mat.color = new THREE.Color("#ffd9e8");
                mat.emissive = new THREE.Color("#f2a0bc");
                mat.emissiveIntensity = 0.24;
                if (m.map) mat.emissiveMap = m.map;
                (o as THREE.Mesh).material = mat;
              }
            }
          });
          const holder = new THREE.Group();
          extra.position.set(-centre.x, -box.min.y, -centre.z);
          holder.add(extra);
          holder.rotation.y = ry;
          holder.scale.set(s, 1.02, s);
          holder.position.y = dy;
          wrap.add(holder);
        }
        return {
          ...t,
          clone: wrap,
          scale: k,
          pos: [t.pos[0], -0.05, t.pos[2]] as [number, number, number],
          };
        }),
    [sakura, trees, lite]
  );


  return (
    <group>
      {/* ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -40]} receiveShadow>
        <planeGeometry args={[280, 280]} />
        <meshStandardMaterial
          map={grassMap ?? undefined}
          normalMap={grassNormal ?? undefined}
          normalScale={new THREE.Vector2(0.5, 0.5)}
          color="#9cc474"
          roughness={1}
        />
      </mesh>
      {/* rolling hills */}
      {[
        [-58, -8, -24, 36], [60, -9, -40, 40], [-74, -10, -84, 46],
        [76, -11, -96, 48], [-46, -8, 24, 30], [48, -9, 18, 32],
      ].map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]} scale={[1, 0.42, 1]} receiveShadow>
          <sphereGeometry args={[r, 20, 14]} />
          <meshStandardMaterial
            map={hillGrassMap ?? undefined}
            color={i % 2 ? "#7cab58" : "#8cba66"}
            roughness={1}
          />
        </mesh>
      ))}
      {/* the road: foreground -> ruined church arch. Warm stone
          strip, pale kerbs, slate
          stepping stones (CC BY by Oyugi Mark) down the middle. */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, -10]} receiveShadow>
        <planeGeometry args={[3.4, 62]} />
        <meshStandardMaterial color="#a58d68" roughness={1} />
      </mesh>
      {[-1.82, 1.82].map((x) => (
        <mesh key={x} position={[x, 0.05, -10]} receiveShadow>
          <boxGeometry args={[0.28, 0.1, 62]} />
          <meshStandardMaterial color="#d8c9a8" roughness={0.9} />
        </mesh>
      ))}
      {/* front lawn: grass right up to the castle facade on both
          sides of the road — no grey plot in front of the palace */}
      {[-1, 1].map((side) => (
        <mesh
          key={`lawn${side}`}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[side * 10.2, 0.14, -30]}
          receiveShadow
        >
          <planeGeometry args={[16.8, 22]} />
          <meshStandardMaterial
            map={grassMap ?? undefined}
            normalMap={grassNormal ?? undefined}
            normalScale={new THREE.Vector2(0.5, 0.5)}
            color="#9cc474"
            roughness={1}
          />
        </mesh>
      ))}
      {/* lamps both sides of the road, warm bulbs (few real lights) */}
      {roadLamps.map((l, i) => (
        <group key={`rl${i}`} position={l.pos}>
          <primitive object={l.clone} position={[0.42, 0.4, -0.29]} scale={21} />
          <mesh position={[0, 1.4, 0]}>
            <sphereGeometry args={[0.11, 14, 12]} />
            <meshStandardMaterial color="#ffe3b0" emissive="#ffb45e" emissiveIntensity={3.4} />
          </mesh>
          {l.light && !lite && (
            <pointLight position={[0, 1.4, 0]} intensity={12} distance={12} decay={1.9} color="#ffc27d" />
          )}
        </group>
      ))}
      {/* flower beds edging the road: colourful instanced blooms */}
      <instancedMesh
        ref={(mesh) => {
          if (!mesh) return;
          const m = new THREE.Matrix4();
          const q = new THREE.Quaternion();
          const col = new THREE.Color();
          const palette = ["#f28bb4", "#ffd166", "#ffffff", "#b388eb", "#ff8a75"];
          const rand = seeded(31337);
          let idx = 0;
          for (let z = 16; z >= -38; z -= 1.65) {
            for (const side of [-1, 1]) {
              const r = 0.07 + rand() * 0.055;
              m.compose(
                new THREE.Vector3(
                  side * (2.25 + rand() * 0.35),
                  0.22 + rand() * 0.16,
                  z + (rand() - 0.5) * 0.8
                ),
                q.setFromEuler(new THREE.Euler(rand() * 3, rand() * 3, 0)),
                new THREE.Vector3(r, r * 0.5, r)
              );
              mesh.setMatrixAt(idx, m);
              col.set(palette[Math.floor(rand() * palette.length)]);
              mesh.setColorAt(idx, col);
              idx++;
            }
          }
          mesh.instanceMatrix.needsUpdate = true;
          if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        }}
        args={[undefined, undefined, 68]}
      >
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial flatShading roughness={0.85} emissive="#ffffff" emissiveIntensity={0.06} />
      </instancedMesh>
      <instancedMesh
        ref={(mesh) => {
          if (!mesh) return;
          const m = new THREE.Matrix4();
          const q = new THREE.Quaternion();
          const rand = seeded(777);
          let idx = 0;
          for (let z = 16; z >= -38; z -= 1.65) {
            for (const side of [-1, 1]) {
              m.compose(
                new THREE.Vector3(side * (2.25 + rand() * 0.35), 0.12, z),
                q.identity(),
                new THREE.Vector3(0.16, 0.26, 0.16)
              );
              mesh.setMatrixAt(idx, m);
              idx++;
            }
          }
          mesh.instanceMatrix.needsUpdate = true;
        }}
        args={[undefined, undefined, 68]}
      >
        <coneGeometry args={[1, 1, 6]} />
        <meshStandardMaterial flatShading roughness={1} color="#4e7d3a" />
      </instancedMesh>
      {stonePath.map((st, i) => (
        <group key={i} position={st.pos} rotation={[0, st.rot, 0]}>
          <primitive object={st.clone} position={[-1.34, 0, 0.04]} scale={[0.55, 3, 0.85]} />
        </group>
      ))}
      {/* all trees: owner's Sakura tree by TatianaDevos */}
      {(lite ? treeClones.slice(0, 8) : treeClones).map((t, i) => (
        <primitive
          key={i}
          object={t.clone}
          position={t.pos}
          scale={t.scale}
          rotation={[0, t.rot, 0]}
        />
      ))}
    </group>
  );
}

/* Decoration layer (pines, grass chunks/tufts, rocks) — mounts only
   after the visitor starts scrolling, so entry stays light. */
function MeadowGround({ mobile }: { mobile: boolean }) {
  /* User's pine (CC BY 4.0 by Wersaus33), optimised 127 KB -> 46 KB */
  const pine = useSafeGLTF("/models/pine-tree.glb");
  const pineClones = useMemo(() => {
    if (!pine) return [];
    const rand = seeded(31337);
    const spots: [number, number][] = [
      [-24, 8], [26, 4], [-27, -12], [28, -18],
    ]; // nothing behind the house (owner request)
    return spots.map(([x, z]) => {
      const clone = pine.scene.clone(true);
      clone.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
          const mat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
          if (mat) { mat.alphaTest = 0.04; mat.transparent = false; mat.side = THREE.DoubleSide; }
        }
      });
      return {
        clone,
        pos: [x + (rand() - 0.5) * 2, -0.1, z + (rand() - 0.5) * 2] as [number, number, number],
        scale: 0.85 + rand() * 0.5,
        rot: rand() * Math.PI * 2,
      };
    });
  }, [pine]);
  /* Grass-chunk pack REMOVED from the scene: on the owner's phone it
     read as white/black debris piles across the foreground. Ground is
     the grass texture + tufts + flowers only. Model no longer loads. */
  /* User's standing grass tufts (CC Attribution by Cosmic_dust),
     optimised 8 MB -> 154 KB, instanced densely over the ground. */
  const tuftModel = null as ReturnType<typeof useSafeGLTF>; // tufts removed: read as small black debris on the grass (desktop audit)
  const tufts = useMemo(() => {
    if (!tuftModel)
      return {
        parts: [] as { geo: THREE.BufferGeometry; mat: THREE.Material }[],
        spots: [] as { pos: [number, number, number]; scale: number; rot: number }[],
      };
    const parts: { geo: THREE.BufferGeometry; mat: THREE.Material }[] = [];
    tuftModel.scene.updateWorldMatrix(true, true);
    tuftModel.scene.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const geo = (o as THREE.Mesh).geometry.clone();
        geo.applyMatrix4(o.matrixWorld);
        geo.translate(-0.48, 0, -0.16);
        const src = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
        const mat = src.clone();
        mat.alphaTest = 0.16;
        mat.transparent = false;
        mat.side = THREE.DoubleSide;
        mat.roughness = 1;
        parts.push({ geo, mat });
      }
    });
    const rand = seeded(777);
    const spots: { pos: [number, number, number]; scale: number; rot: number }[] = [];
    const n = mobile ? 8 : 24;
    for (let i = 0; i < n; i++) {
      const side = rand() > 0.5 ? 1 : -1;
      // denser near path edges, sparser far out
      const x = side * (7.5 + Math.pow(rand(), 1.6) * 18);
      spots.push({
        pos: [x, -0.03, -2 - rand() * 44],
        scale: 0.32 + rand() * 0.3,
        rot: rand() * Math.PI * 2,
      });
    }
    return { parts, spots };
  }, [tuftModel, mobile]);
  const setTufts = (mesh: THREE.InstancedMesh | null) => {
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    tufts.spots.forEach((g, i) => {
      e.set(0, g.rot, 0);
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(...g.pos), q, new THREE.Vector3(g.scale, g.scale, g.scale));
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };

  /* Real rocks (CC Attribution by JonhGillessen): each rock in the pack
     becomes a reusable, recentred geometry with the pack's PBR material. */
  const rockPack = null as ReturnType<typeof useSafeGLTF>; // rocks removed: read as black/white debris piles on grass
  const rocks = useMemo(() => {
    if (!rockPack) return [];
    const parts: { geo: THREE.BufferGeometry; w: number; mat: THREE.Material }[] = [];
    rockPack.scene.updateWorldMatrix(true, true);
    rockPack.scene.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const geo = (o as THREE.Mesh).geometry.clone();
        geo.applyMatrix4(o.matrixWorld);
        geo.computeBoundingBox();
        const bb = geo.boundingBox!;
        const centre = bb.getCenter(new THREE.Vector3());
        const size = bb.getSize(new THREE.Vector3());
        geo.translate(-centre.x, -bb.min.y, -centre.z);
        parts.push({
          geo,
          w: Math.max(size.x, size.z, 0.01),
          mat: (o as THREE.Mesh).material as THREE.Material,
        });
      }
    });
    const rand = seeded(2024);
    const spots: { x: number; z: number; width: number }[] = [];
    for (let i = 0; i < 6; i++)
      spots.push({ x: (i % 2 ? 1 : -1) * (8.5 + rand() * 3), z: -8 - rand() * 34, width: 0.35 + rand() * 0.45 });
    for (let i = 0; i < 4; i++)
      spots.push({ x: (i % 2 ? 1 : -1) * (4.5 + rand() * 5), z: -30 - rand() * 11, width: 0.6 + rand() * 0.8 });
    for (const [x, z] of [[-14, -6], [15, -10], [-11, -18], [12, -22]])
      spots.push({ x: x + (rand() - 0.5) * 3, z: z + (rand() - 0.5) * 3, width: 0.5 + rand() * 0.6 });
    if (!parts.length) return [];
    const list = mobile ? spots.slice(0, 6) : spots.slice(0, 16);
    return list.map((s, i) => ({
      ...s,
      part: parts[i % parts.length],
      rot: rand() * Math.PI * 2,
    }));
  }, [rockPack, mobile]);

  const gateRef = useRef<THREE.Group>(null!);
  useFrame(() => {
    if (gateRef.current) gateRef.current.visible = scrollStore.progress < 0.095;
  });
  return (
    <group ref={gateRef}>
      {/* pines scattered individually at sides/back, sakura stays main */}
      {pineClones.map((t, i) => (
        <primitive key={i} object={t.clone} position={t.pos} scale={t.scale} rotation={[0, t.rot, 0]} />
      ))}
      {/* standing grass tufts, instanced */}
      {tufts.parts.map((part, i) => (
        <instancedMesh
          key={`tuft-${i}`}
          ref={setTufts}
          args={[part.geo, part.mat, tufts.spots.length]}
          receiveShadow
        />
      ))}
      {/* scattered real rocks, sunk slightly into the ground */}
      {rocks.map((r, i) => {
        const s = r.width / r.part.w;
        return (
          <mesh
            key={i}
            geometry={r.part.geo}
            material={r.part.mat}
            position={[r.x, -0.06, r.z]}
            rotation={[0, r.rot, 0]}
            scale={[s, s * 0.9, s]}
            castShadow
            receiveShadow
          />
        );
      })}
    </group>
  );
}

function MeadowExtras({ mobile, lite = false }: { mobile: boolean; lite?: boolean }) {
  /* User assets: Flower by alexerhart + Flowering Plant by yanix +
     Coconut Palm by iGauravRajput (all CC BY 4.0) + Street Lamp by
     kotelev (CC Attribution). Optimised: 1.64MB->55KB, 2.36MB->76KB,
     1.87MB->181KB, 74KB->18KB. */
  const flower = useSafeGLTF("/models/flower.glb");
  const plant = useSafeGLTF("/models/flowering-plant.glb");
  const palm = useSafeGLTF("/models/palm-tree.glb");
  const lamp = useSafeGLTF("/models/street-lamp.glb");
  const items = useMemo(() => {
    const rand = seeded(4242);
    const prep = (scene: THREE.Object3D) => {
      const clone = scene.clone(true);
      clone.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
          const mat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
          if (mat) { mat.alphaTest = Math.max(mat.alphaTest, 0.25); mat.side = THREE.DoubleSide; }
        }
      });
      return clone;
    };
    const flowers = Array.from({ length: lite ? 4 : mobile ? 6 : 10 }, (_, i) => {
      const side = rand() > 0.5 ? 1 : -1;
      const useFlower = i % 2 === 0;
      const model = useFlower ? flower : plant;
      if (!model) return null;
      return {
        clone: prep(model.scene),
        pos: [side * (7.5 + Math.pow(rand(), 1.5) * 15), 0, -4 - rand() * 42] as [number, number, number],
        scale: useFlower ? 0.005 + rand() * 0.003 : 0.9 + rand() * 0.8,
        offset: useFlower ? [-11.81, 3.6, -21.57] : [-0.116, 0, -0.077],
        rot: rand() * Math.PI * 2,
      };
    }).filter((f) => f !== null);
    const palms = !palm
      ? []
      : ([[-25, -4], [26, -12]] as [number, number][]) // side only, none behind house
      .map(([x, z]) => ({
        clone: prep(palm.scene),
        pos: [x, -0.1, z] as [number, number, number],
        scale: 9.5 + rand() * 3,
        rot: rand() * Math.PI * 2,
      }));
    const lamps = !lamp ? [] : Array.from({ length: 4 }, (_, i) => ({
      clone: prep(lamp.scene),
      // far from path + camera: in the owner's screenshot scale-55 lamps
      // at x=+-5.4 were giant grey lanterns filling the foreground
      pos: [(i % 2 ? 1 : -1) * 8.6, 0, -10 - i * 9] as [number, number, number],
      light: i === 1 || i === 3,
    }));
    return { flowers, palms, lamps };
  }, [flower, plant, palm, lamp, mobile, lite]);
  const gateRef = useRef<THREE.Group>(null!);
  useFrame(() => {
    if (gateRef.current) gateRef.current.visible = scrollStore.progress < 0.095;
  });
  return (
    <group ref={gateRef}>
      {items.flowers.map((f, i) => (
        <group key={`f${i}`} position={f.pos} rotation={[0, f.rot, 0]} scale={f.scale}>
          <primitive object={f.clone} position={f.offset as [number, number, number]} />
        </group>
      ))}
      {items.palms.map((t, i) => (
        <primitive key={`p${i}`} object={t.clone} position={t.pos} scale={t.scale} rotation={[0, t.rot, 0]} />
      ))}
      {items.lamps.map((l, i) => (
        <group key={`l${i}`} position={l.pos}>
          <primitive object={l.clone} position={[0.52, 0.5, -0.36]} scale={26} />
          <mesh position={[0, 1.72, 0]}>
            <sphereGeometry args={[0.1, 14, 12]} />
            <meshStandardMaterial color="#ffe3b0" emissive="#ffb45e" emissiveIntensity={3.2} />
          </mesh>
          {l.light && !lite && (
            <pointLight position={[0, 1.72, 0]} intensity={14} distance={13} decay={1.9} color="#ffc27d" />
          )}
        </group>
      ))}
    </group>
  );
}

function Petals({ mobile, lite = false }: { mobile: boolean; lite?: boolean }) {
  const ref = useRef<THREE.Points>(null!);
  const count = lite ? 12 : mobile ? 28 : 80;
  const { positions, speeds } = useMemo(() => {
    const rand = seeded(99);
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rand() - 0.5) * 56;
      positions[i * 3 + 1] = rand() * 14;
      positions[i * 3 + 2] = 16 - rand() * 70;
      speeds[i] = 0.35 + rand() * 0.7;
    }
    return { positions, speeds };
  }, [count]);

  useFrame((state, delta) => {
    const pts = ref.current;
    if (!pts) return;
    const pos = pts.geometry.attributes.position as THREE.BufferAttribute;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      let y = pos.getY(i) - speeds[i] * delta;
      if (y < 0.1) y = 13 + Math.random() * 2;
      pos.setY(i, y);
      pos.setX(i, pos.getX(i) + Math.sin(t * 0.9 + i) * delta * 0.55);
    }
    pos.needsUpdate = true;
    const mat = pts.material as THREE.PointsMaterial;
    mat.opacity = THREE.MathUtils.clamp(1 - scrollStore.progress * 4.2, 0, 0.9);
  });

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        color="#f7a8c4"
        size={0.16}
        transparent
        opacity={0.9}
        depthWrite={false}
        sizeAttenuation
      />
    </points>
  );
}

/* ------------------------------------------------------------------ */
/* Chapel (real CC BY model) + billboard + floating note               */
/* ------------------------------------------------------------------ */
function CastlePalace({ mobile }: { mobile: boolean }) {
  /* The owner's big castle from yesterday, restored as THE palace:
     "Low Poly Black Castle" by Bl4ckGh0st, CC BY 4.0, optimised
     14.33 MB -> 594 KB (joined, 512px WebP, meshopt). Model bbox
     x -2.5..2.5, y 0..1.72, z -3.5..1.5 with the main door arch at
     x=0 on the +z facade. Scaled [10,10,17] and placed so the
     facade sits at z=-40 (road end) and the body stretches back
     over the three interior rooms to z=-125. The near-black stone
     is lifted with a warm emissive so the facade reads in daylight. */
  const castle = useSafeGLTF("/models/black-castle.glb");
  const scene = useMemo(() => {
    if (!castle) return null;
    const clone = castle.scene.clone(true);
    clone.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        const src = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
        if (src && "emissive" in src) {
          const mat = src.clone();
          mat.emissive = new THREE.Color("#8a6f4d");
          mat.emissiveIntensity = 1.05;
          mat.transparent = true;
          if (src.map) mat.emissiveMap = src.map;
          (o as THREE.Mesh).material = mat;
        }
      }
    });
    return clone;
  }, [castle]);
  const gate = useRef<THREE.Group>(null!);
  useFrame(() => {
    // Fade the shell out as the camera passes through the main door
    // so it never fills the frame; from then on the visitor is fully
    // inside the enclosed palace rooms — no outside is shown again
    // until the final window reveal.
    const p = scrollStore.progress;
    if (gate.current) {
      gate.current.visible = p < 0.228;
      const op = 1 - smooth01((p - 0.212) / 0.014);
      gate.current.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
          if (m && "opacity" in m) m.opacity = op;
        }
      });
    }
  });
  if (!scene) return null;
  return (
    <group ref={gate} position={[0, -0.32, -91.6]}>
      <primitive object={scene} scale={[10, 10, 34.4]} />
    </group>
  );
}

function makeSignTexture(text: string) {
  const c = document.createElement("canvas");
  c.width = 1024; c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#241a10"; ctx.fillRect(0, 0, 1024, 128);
  ctx.strokeStyle = "#c9973f"; ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 1004, 108);
  ctx.fillStyle = "#f6efdd";
  ctx.font = "600 52px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(text.toUpperCase(), 512, 84);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makePanelTexture(title: string, lines: string[], accent = "#c9973f") {
  const c = document.createElement("canvas");
  c.width = 640; c.height = 800;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#f6efdd"; ctx.fillRect(0, 0, 640, 800);
  ctx.fillStyle = accent; ctx.fillRect(0, 0, 640, 18);
  ctx.strokeStyle = "#8a6a45"; ctx.lineWidth = 5;
  ctx.strokeRect(22, 22, 596, 756);
  ctx.textAlign = "center";
  ctx.fillStyle = "#2b2118";
  ctx.font = "600 54px Georgia, serif";
  const words = title.split(" ");
  const titleLines: string[] = [];
  let line = "";
  for (const w of words) {
    if ((line + " " + w).trim().length > 16) { titleLines.push(line.trim()); line = w; }
    else line += " " + w;
  }
  titleLines.push(line.trim());
  titleLines.forEach((l, i) => ctx.fillText(l, 320, 120 + i * 62));
  ctx.fillStyle = accent;
  ctx.fillRect(270, 130 + titleLines.length * 62, 100, 6);
  ctx.fillStyle = "#4c3d2c";
  ctx.font = "36px Georgia, serif";
  lines.forEach((l, i) =>
    ctx.fillText(l, 320, 250 + titleLines.length * 62 + i * 56)
  );
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/* Elegant name + details panel beside the framed suit portrait */
function makeAboutTexture() {
  const c = document.createElement("canvas");
  c.width = 800; c.height = 1022;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#f6efdd"; ctx.fillRect(0, 0, 800, 1022);
  ctx.strokeStyle = "#c9973f"; ctx.lineWidth = 6;
  ctx.strokeRect(24, 24, 752, 974);
  ctx.strokeStyle = "#8a6a45"; ctx.lineWidth = 2;
  ctx.strokeRect(42, 42, 716, 938);
  ctx.textAlign = "center";
  ctx.fillStyle = "#8a6a45";
  ctx.font = "600 30px Georgia, serif";
  ctx.fillText("W E L C O M E", 400, 118);
  ctx.fillText("T O   M Y   O F F I C E", 400, 162);
  ctx.fillStyle = "#2b2118";
  ctx.font = "600 84px Georgia, serif";
  ctx.fillText("Aiman", 400, 282);
  ctx.fillText("Uddin Siam", 400, 382);
  ctx.fillStyle = "#c9973f";
  ctx.fillRect(300, 426, 200, 7);
  ctx.save();
  ctx.translate(400, 429); ctx.rotate(Math.PI / 4);
  ctx.fillRect(-11, -11, 22, 22);
  ctx.restore();
  ctx.fillStyle = "#4c3d2c";
  ctx.font = "italic 42px Georgia, serif";
  ctx.fillText("Web Developer", 400, 516);
  ctx.fillText("React & Next.js", 400, 572);
  ctx.font = "38px Georgia, serif";
  ctx.fillText("Chattogram, Bangladesh", 400, 662);
  ctx.fillText("Fast, modern websites", 400, 744);
  ctx.fillText("for real businesses.", 400, 798);
  ctx.fillStyle = "#8a6a45";
  ctx.font = "30px Georgia, serif";
  ctx.fillText("Bangladesh Navy veteran", 400, 890);
  ctx.fillText("Web dev intern, Growthly IT", 400, 934);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function Billboard({ mobile }: { mobile: boolean }) {
  const tex = useMemo(makeBillboardTexture, []);
  return (
    <group
      position={mobile ? [3.4, 0, -16] : [4.7, 0, -10.5]}
      rotation={[0, -0.24, 0]}
      scale={mobile ? 0.66 : 0.68}
    >
      {[-2.2, 2.2].map((x) => (
        <mesh key={x} position={[x, 1.7, 0]} castShadow>
          <cylinderGeometry args={[0.11, 0.13, 3.4, 8]} />
          <meshStandardMaterial color="#6e5136" roughness={1} />
        </mesh>
      ))}
      <mesh position={[0, 3.6, 0]} castShadow>
        <boxGeometry args={[6.2, 3.9, 0.16]} />
        <meshStandardMaterial color="#7d5c3d" roughness={0.95} />
      </mesh>
      <mesh position={[0, 3.6, 0.1]}>
        <planeGeometry args={[5.9, 3.68]} />
        <meshStandardMaterial map={tex} roughness={0.85} />
      </mesh>
    </group>
  );
}


function Benches() {
  /* Wooden Park Bench (CC Attribution by TheMadraver) beside the path */
  const bench = useSafeGLTF("/models/park-bench.glb");
  const clones = useMemo(
    () =>
      !bench
        ? []
        : [
        { pos: [-8.2, 0, -14], rot: 0.55 },
        { pos: [8.6, 0, -26], rot: -0.45 },
      ].map((b) => {
        const clone = bench.scene.clone(true);
        clone.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) {
            o.castShadow = true;
            o.receiveShadow = true;
          }
        });
        return { ...b, clone };
      }),
    [bench]
  );
  return (
    <>
      {clones.map((b, i) => (
        <group key={i} position={b.pos as [number, number, number]} rotation={[0, b.rot, 0]}>
          <primitive object={b.clone} position={[-3.71, 0.03, 0.11]} scale={0.85} />
        </group>
      ))}
    </>
  );
}

function FloatingNote({ mobile }: { mobile: boolean }) {
  const ref = useRef<THREE.Group>(null!);
  const tex = useMemo(makeNoteTexture, []);
  const photo = useSafeTexture("/aiman-cutout.webp");
  useMemo(() => {
    if (!photo) return;
    photo.colorSpace = THREE.SRGBColorSpace;
    photo.anisotropy = 4;
  }, [photo]);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    ref.current.position.y = 4.6 + Math.sin(t * 0.8) * 0.22;
    ref.current.rotation.set(
      Math.sin(t * 0.5) * 0.16,
      0.5 + Math.sin(t * 0.34) * 0.4,
      Math.sin(t * 0.62) * 0.12
    );
  });
  return (
    <group
      ref={ref}
      position={mobile ? [-2.1, 4.6, 3] : [-3.1, 4.6, 2]}
      scale={mobile ? 1.1 : 1.55}
    >
      <mesh castShadow>
        <planeGeometry args={[1.15, 1.44]} />
        <meshStandardMaterial map={tex} side={THREE.DoubleSide} roughness={0.9} />
      </mesh>
      {/* Aiman's portrait cutout pinned on the note */}
      <mesh position={[0, 0.16, 0.012]}>
        <planeGeometry args={[0.8, 1.0]} />
        <meshStandardMaterial
          map={photo ?? undefined}
          transparent
          alphaTest={0.05}
          roughness={0.9}
        />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Interior hall + poster lightbox wall                                */
/* ------------------------------------------------------------------ */
/* Wooden double doors that actually OPEN: panels start closed,
   swing inward on their hinges as the camera approaches (scroll
   progress just before the crossing), stay open while inside, and
   close again if the visitor scrolls back out. */
function DoorPanels({
  z,
  doorX,
  cross,
  woodMap,
}: {
  z: number;
  doorX: number;
  cross: number;
  woodMap: THREE.Texture | null;
}) {
  const left = useRef<THREE.Group>(null!);
  const right = useRef<THREE.Group>(null!);
  const dw = 3.1;
  useFrame(() => {
    const p = scrollStore.progress;
    // open over the approach, fully open before the camera crosses
    const open = smooth01((p - (cross - 0.028)) / 0.02);
    const angle = open * 1.92; // ~110 degrees, panels rest by the wall
    if (left.current) left.current.rotation.y = angle;
    if (right.current) right.current.rotation.y = -angle;
  });
  return (
    <>
      {([-1, 1] as const).map((side) => (
        <group
          key={side}
          ref={side === -1 ? left : right}
          position={[doorX + side * dw, 0, z - 0.3]}
        >
          <mesh position={[-side * (dw / 2), 3.6, 0]} castShadow>
            <boxGeometry args={[dw, 7.2, 0.16]} />
            <meshStandardMaterial map={woodMap ?? undefined} color="#7a5230" roughness={0.9} />
          </mesh>
          {/* panel moulding + iron ring handle near the meeting stile */}
          <mesh position={[-side * (dw / 2), 5.1, 0.11]}>
            <boxGeometry args={[dw - 0.7, 2.6, 0.05]} />
            <meshStandardMaterial color="#66432a" roughness={0.95} />
          </mesh>
          <mesh position={[-side * (dw / 2), 1.9, 0.11]}>
            <boxGeometry args={[dw - 0.7, 2.6, 0.05]} />
            <meshStandardMaterial color="#66432a" roughness={0.95} />
          </mesh>
          {[1.1, 2.6, 4.1, 5.6, 6.7].map((sy) => (
            <mesh key={sy} position={[-side * (dw / 2), sy, 0.12]}>
              <boxGeometry args={[dw - 0.25, 0.14, 0.04]} />
              <meshStandardMaterial color="#1c1410" roughness={0.5} metalness={0.7} />
            </mesh>
          ))}
          <mesh position={[-side * (dw - 0.42), 3.7, 0.24]} rotation={[0, 0, 0]}>
            <torusGeometry args={[0.3, 0.045, 8, 24]} />
            <meshStandardMaterial color="#241a10" roughness={0.55} metalness={0.65} />
          </mesh>
        </group>
      ))}
    </>
  );
}

/* Castle-matched two-storey entrance facade, mounted independently
   of the hall (no model suspense) so it is always there on approach:
   pointed-arch doorway, twin towers, battlements, upper gallery of
   arched openings, central upper door + balcony, glowing windows.
   It hides the interior box behind the castle front. */
function EntranceFacade() {
  const stoneMap = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#17151a"; ctx.fillRect(0, 0, 512, 512);
    const rand = seeded(7);
    const tones = ["#3d3944", "#332f3a", "#47424f", "#2c2932", "#403b47", "#37333e"];
    const bh = 64;
    for (let row = 0; row < 8; row++) {
      let x = row % 2 ? -70 : 0;
      while (x < 512) {
        const w = 110 + rand() * 70;
        ctx.fillStyle = tones[Math.floor(rand() * tones.length)];
        ctx.fillRect(x + 3, row * bh + 3, w - 6, bh - 6);
        ctx.fillStyle = "rgba(255,240,215,0.10)";
        ctx.fillRect(x + 3, row * bh + 3, w - 6, 7);
        ctx.fillStyle = "rgba(0,0,0,0.28)";
        ctx.fillRect(x + 3, row * bh + bh - 11, w - 6, 8);
        // weathered speckle + pitting so blocks read as real stone
        for (let k = 0; k < 90; k++) {
          const sx = x + 5 + rand() * (w - 12), sy = row * bh + 5 + rand() * (bh - 12);
          ctx.fillStyle = rand() > 0.5 ? "rgba(255,246,230,0.13)" : "rgba(0,0,0,0.22)";
          ctx.fillRect(sx, sy, 1 + rand() * 2.4, 1 + rand() * 2.4);
        }
        if (rand() > 0.72) { // hairline crack
          ctx.strokeStyle = "rgba(10,8,12,0.5)"; ctx.lineWidth = 1.2; ctx.beginPath();
          let cx = x + 12 + rand() * (w - 24), cy = row * bh + 6; ctx.moveTo(cx, cy);
          for (let k = 0; k < 4; k++) { cx += (rand() - 0.5) * 16; cy += bh / 4.5; ctx.lineTo(cx, cy); }
          ctx.stroke();
        }
        x += w;
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(16, 5);
    tex.anisotropy = 4;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);
  const facadeMap = useMemo(() => {
    const t = stoneMap.clone();
    t.needsUpdate = true;
    t.repeat.set(0.22, 0.22);
    return t;
  }, [stoneMap]);
  const facadeGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-17, 0); shape.lineTo(17, 0);
    shape.lineTo(17, 13.5); shape.lineTo(-17, 13.5); shape.closePath();
    // SQUARE rectangular main doorway (owner's screenshot): flat
    // lintel top, straight sides — the pointed arch is a separate
    // window above the door, not the door shape.
    const hole = new THREE.Path();
    hole.moveTo(-3.1, 0); hole.lineTo(-3.1, 7.4);
    hole.lineTo(3.1, 7.4); hole.lineTo(3.1, 0); hole.closePath();
    shape.holes.push(hole);
    return new THREE.ExtrudeGeometry(shape, { depth: 0.9, bevelEnabled: false });
  }, []);
  const archTrimGeo = useMemo(() => {
    const pts: THREE.Vector3[] = [
      new THREE.Vector3(-3.35, 0, 0), new THREE.Vector3(-3.35, 7.65, 0),
      new THREE.Vector3(3.35, 7.65, 0), new THREE.Vector3(3.35, 0, 0),
    ];
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.24, 8);
  }, []);
  const archedWindowGeo = useMemo(() => {
    const sh = new THREE.Shape();
    sh.moveTo(-0.55, -1.1); sh.lineTo(-0.55, 0.45);
    sh.quadraticCurveTo(-0.55, 1.05, 0, 1.35);
    sh.quadraticCurveTo(0.55, 1.05, 0.55, 0.45);
    sh.lineTo(0.55, -1.1); sh.closePath();
    return new THREE.ShapeGeometry(sh);
  }, []);
  const woodMap = null;
  const signTex = useMemo(() => makeSignTexture("Project Showcase"), []);
  return (
    <group position={[0, 0, 2]}>
      <mesh geometry={facadeGeo} position={[0, 0, -39.5 - 0.9]} receiveShadow castShadow>
        <meshStandardMaterial map={facadeMap} bumpMap={facadeMap} bumpScale={0.6} color="#a49ead" roughness={1} />
      </mesh>
      <mesh geometry={archTrimGeo} position={[0, 0, -39.5 + 0.12]}>
        <meshStandardMaterial map={stoneMap} color="#c9c2d4" roughness={0.95} />
      </mesh>
      {[-14.2, 14.2].map((tx) => (
        <group key={tx} position={[tx, 0, -39.5 - 0.4]}>
          <mesh position={[0, 7.5, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[3, 3.4, 15, 14]} />
            <meshStandardMaterial map={facadeMap} color="#a49ead" roughness={1} />
          </mesh>
          <mesh position={[0, 15.4, 0]}>
            <cylinderGeometry args={[3.55, 3.55, 0.9, 14]} />
            <meshStandardMaterial map={facadeMap} color="#8f8a99" roughness={1} />
          </mesh>
          <mesh position={[0, 18.1, 0]} castShadow>
            <coneGeometry args={[3.7, 4.6, 14]} />
            <meshStandardMaterial color="#23242c" roughness={0.9} />
          </mesh>
          <mesh position={[0, 20.7, 0]}>
            <sphereGeometry args={[0.32, 10, 8]} />
            <meshStandardMaterial color="#c9973f" roughness={0.35} metalness={0.8} />
          </mesh>
          {[10.6, 6.4].map((wy) => (
            <group key={wy} position={[0, wy, 3.18]}>
              <mesh scale={[1.3, 1.3, 1]} geometry={archedWindowGeo}>
                <meshStandardMaterial color="#17100a" roughness={0.85} />
              </mesh>
              <mesh position={[0, 0, 0.05]} geometry={archedWindowGeo}>
                <meshBasicMaterial color="#ffb45e" toneMapped={false} fog={false} />
              </mesh>
            </group>
          ))}
        </group>
      ))}
      {/* battlements along the facade top */}
      {Array.from({ length: 13 }, (_, i) => -15 + i * 2.5).map((bx) => (
        <mesh key={bx} position={[bx, 14.05, -39.5 - 0.45]} castShadow>
          <boxGeometry args={[1.5, 1.1, 0.9]} />
          <meshStandardMaterial map={facadeMap} color="#a49ead" roughness={1} />
        </mesh>
      ))}
      {/* glowing arched windows + buttresses on the facade */}
      {[-8.2, 8.2].map((wx) => (
        <group key={wx}>
          {[8.4, 4.2].map((wy) => (
            <group key={wy} position={[wx, wy, -39.5 + 0.06]}>
              <mesh scale={[1.5, 1.5, 1]} geometry={archedWindowGeo}>
                <meshStandardMaterial color="#17100a" roughness={0.85} />
              </mesh>
              <mesh position={[0, 0, 0.05]} geometry={archedWindowGeo}>
                <meshBasicMaterial color="#ffb45e" toneMapped={false} fog={false} />
              </mesh>
              <mesh position={[0, 0, 0.08]}><boxGeometry args={[0.1, 2.6, 0.05]} /><meshStandardMaterial color="#17100a" roughness={0.85} /></mesh>
            </group>
          ))}
        </group>
      ))}
      {/* TWO-STOREY castle front: string course dividing the
          storeys, upper gallery of arched openings, and a
          central upper door opening onto a small balcony
          above the main entrance — matching the castle
          model's own two-storey facade on approach */}
      <mesh position={[0, 10.15, -39.5 + 0.18]} castShadow>
        <boxGeometry args={[34.4, 0.55, 0.55]} />
        <meshStandardMaterial map={facadeMap} color="#c9c2d4" roughness={0.95} />
      </mesh>
      <mesh position={[0, 13.15, -39.5 + 0.18]}>
        <boxGeometry args={[34.4, 0.5, 0.55]} />
        <meshStandardMaterial map={facadeMap} color="#c9c2d4" roughness={0.95} />
      </mesh>
      {[-12.4, -9.3, -6.2, 6.2, 9.3, 12.4].map((wx) => (
        <group key={wx} position={[wx, 11.65, -39.5 + 0.06]}>
          <mesh scale={[1.25, 1.25, 1]} geometry={archedWindowGeo}>
            <meshStandardMaterial color="#17100a" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0, 0.05]} geometry={archedWindowGeo}>
            <meshBasicMaterial color="#e8a558" toneMapped={false} fog={false} />
          </mesh>
          <mesh position={[0, 0, 0.08]}><boxGeometry args={[0.09, 2.2, 0.05]} /><meshStandardMaterial color="#17100a" roughness={0.85} /></mesh>
        </group>
      ))}
      {/* central upper door + balcony over the entrance */}
      <group position={[0, 11.55, -39.5 + 0.06]}>
        <mesh scale={[1.9, 1.9, 1]} geometry={archedWindowGeo}>
          <meshStandardMaterial color="#17100a" roughness={0.85} />
        </mesh>
        <mesh position={[0, -0.12, 0.05]} scale={[1.62, 1.72, 1]} geometry={archedWindowGeo}>
          <meshStandardMaterial map={woodMap ?? undefined} color="#6e4c2c" roughness={0.9} />
        </mesh>
        <mesh position={[0, -0.12, 0.1]}><boxGeometry args={[0.1, 3.4, 0.05]} /><meshStandardMaterial color="#241a10" roughness={0.85} /></mesh>
        {[-0.42, 0.42].map((hx) => (
          <mesh key={hx} position={[hx, -0.3, 0.14]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.17, 0.035, 8, 18]} />
            <meshStandardMaterial color="#c9973f" roughness={0.35} metalness={0.8} />
          </mesh>
        ))}
      </group>
      <group position={[0, 9.85, -39.5 + 0.95]}>
        <mesh castShadow><boxGeometry args={[5.6, 0.32, 1.9]} /><meshStandardMaterial map={facadeMap} color="#8f8a99" roughness={1} /></mesh>
        {[-2.2, -1.1, 0, 1.1, 2.2].map((rx) => (
          <mesh key={rx} position={[rx, 0.55, 0.82]}>
            <cylinderGeometry args={[0.07, 0.09, 0.85, 8]} />
            <meshStandardMaterial map={stoneMap} color="#c9c2d4" roughness={0.95} />
          </mesh>
        ))}
        <mesh position={[0, 1.02, 0.82]}><boxGeometry args={[5.6, 0.16, 0.24]} /><meshStandardMaterial map={stoneMap} color="#c9c2d4" roughness={0.95} /></mesh>
        {[-2.45, 2.45].map((cx) => (
          <mesh key={cx} position={[cx, -0.75, 0.35]} rotation={[0.6, 0, 0]}>
            <boxGeometry args={[0.5, 1.7, 0.5]} />
            <meshStandardMaterial map={facadeMap} color="#8f8a99" roughness={1} />
          </mesh>
        ))}
      </group>
      {[-5.4, 5.4].map((bx) => (
        <mesh key={bx} position={[bx, 3.4, -39.5 + 0.55]} rotation={[0.32, 0, 0]} castShadow>
          <boxGeometry args={[1.3, 7.6, 1.1]} />
          <meshStandardMaterial map={facadeMap} color="#8f8a99" roughness={1} />
        </mesh>
      ))}
      {/* pointed-arch window ABOVE the square door, separate */}
      <group position={[0, 8.75, -39.5 + 0.08]}>
        <mesh scale={[1.55, 1.55, 1]} geometry={archedWindowGeo}>
          <meshStandardMaterial color="#17100a" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0, 0.05]} geometry={archedWindowGeo}>
          <meshBasicMaterial color="#ffc978" toneMapped={false} fog={false} />
        </mesh>
        <mesh position={[0, 0, 0.09]}><boxGeometry args={[0.09, 2.4, 0.05]} /><meshStandardMaterial color="#17100a" roughness={0.85} /></mesh>
        <mesh position={[0, -0.25, 0.09]}><boxGeometry args={[1.0, 0.09, 0.05]} /><meshStandardMaterial color="#17100a" roughness={0.85} /></mesh>
      </group>
      <DoorPanels z={-38.2} doorX={0} cross={0.202} woodMap={null} />
      <mesh position={[0, 12.15, -37.55]}>
        <planeGeometry args={[7.6, 0.95]} />
        <meshBasicMaterial map={signTex} toneMapped={false} />
      </mesh>
    </group>
  );
}

/* Royal four-poster bed, built properly: layered rug, dark-wood frame
   with rails and turned canopy posts, cream mattress with piping, two
   plump pillows + bolster, burgundy blanket draped over the sides with
   a folded gold-trimmed top, arched tufted headboard, footboard, sheer
   canopy drapes, and side tables with warm lamps. Local axes: width x,
   length z, head at +z. */
function RoyalBed({ woodMap }: { woodMap: THREE.Texture | null }) {
  const wood = "#4a2f18", woodDark = "#38220f", gold = "#c9973f";
  const cream = "#f3ead6", sheet = "#e9dec6", burgundy = "#7e2434", burgundyDeep = "#5f1a28";
  return (
    <group>
      {/* layered rug with border */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.1, 0]} receiveShadow>
        <planeGeometry args={[9.6, 12.6]} /><meshStandardMaterial color="#3d1f2b" roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.13, 0]} receiveShadow>
        <planeGeometry args={[8.8, 11.8]} /><meshStandardMaterial color="#5a2b3a" roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.16, 0]} receiveShadow>
        <planeGeometry args={[7.9, 10.9]} /><meshStandardMaterial color="#6e3547" roughness={1} />
      </mesh>
      {/* frame: base, side rails, legs */}
      <mesh position={[0, 0.62, 0]} castShadow receiveShadow>
        <boxGeometry args={[6.1, 0.55, 9.3]} />
        <meshStandardMaterial map={woodMap ?? undefined} color={wood} roughness={0.8} />
      </mesh>
      {[-3.02, 3.02].map((x) => (
        <mesh key={x} position={[x, 0.95, 0]} castShadow>
          <boxGeometry args={[0.22, 0.5, 9.3]} />
          <meshStandardMaterial map={woodMap ?? undefined} color={woodDark} roughness={0.8} />
        </mesh>
      ))}
      {[[-2.8, 4.35], [2.8, 4.35], [-2.8, -4.35], [2.8, -4.35]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.22, z]} castShadow>
          <cylinderGeometry args={[0.16, 0.22, 0.45, 10]} />
          <meshStandardMaterial color={woodDark} roughness={0.8} />
        </mesh>
      ))}
      {/* mattress with piping edge */}
      <mesh position={[0, 1.18, 0]} castShadow receiveShadow>
        <boxGeometry args={[5.75, 0.62, 8.85]} />
        <meshStandardMaterial color={sheet} roughness={1} />
      </mesh>
      <mesh position={[0, 1.5, 0]}>
        <boxGeometry args={[5.85, 0.07, 8.95]} />
        <meshStandardMaterial color={cream} roughness={1} />
      </mesh>
      {/* burgundy blanket draped over top and both sides, folded cuff */}
      <mesh position={[0, 1.56, -1.55]} castShadow>
        <boxGeometry args={[5.9, 0.22, 5.9]} />
        <meshStandardMaterial color={burgundy} roughness={1} />
      </mesh>
      {[-2.98, 2.98].map((x) => (
        <mesh key={x} position={[x, 1.12, -1.55]} castShadow>
          <boxGeometry args={[0.14, 0.95, 5.9]} />
          <meshStandardMaterial color={burgundyDeep} roughness={1} />
        </mesh>
      ))}
      <mesh position={[0, 1.12, -4.52]} castShadow>
        <boxGeometry args={[5.9, 0.95, 0.14]} />
        <meshStandardMaterial color={burgundyDeep} roughness={1} />
      </mesh>
      <mesh position={[0, 1.72, 1.32]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.17, 0.17, 5.9, 12]} />
        <meshStandardMaterial color="#8e2c3e" roughness={1} />
      </mesh>
      <mesh position={[0, 1.68, 0.95]}>
        <boxGeometry args={[5.92, 0.06, 0.16]} />
        <meshStandardMaterial color={gold} roughness={0.45} metalness={0.55} />
      </mesh>
      {/* two plump pillows + bolster, propped on the headboard */}
      {[-1.45, 1.45].map((x) => (
        <group key={x} position={[x, 1.95, 3.55]} rotation={[-0.42, 0, 0]}>
          <mesh castShadow scale={[1.25, 0.42, 0.85]}>
            <sphereGeometry args={[1, 20, 14]} />
            <meshStandardMaterial color={cream} roughness={1} />
          </mesh>
          <mesh position={[0, 0, 0.78]} scale={[1.05, 0.34, 0.12]}>
            <sphereGeometry args={[1, 16, 12]} />
            <meshStandardMaterial color={burgundy} roughness={1} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 1.78, 2.55]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.34, 0.34, 3.4, 14]} />
        <meshStandardMaterial color={burgundyDeep} roughness={1} />
      </mesh>
      {[-1.72, 1.72].map((x) => (
        <mesh key={x} position={[x, 1.78, 2.55]}>
          <sphereGeometry args={[0.2, 12, 10]} />
          <meshStandardMaterial color={gold} roughness={0.4} metalness={0.6} />
        </mesh>
      ))}
      {/* arched tufted headboard with gold crest */}
      <group position={[0, 0, 4.62]}>
        <mesh position={[0, 2.5, 0]} castShadow>
          <boxGeometry args={[6.15, 4.4, 0.34]} />
          <meshStandardMaterial map={woodMap ?? undefined} color={wood} roughness={0.8} />
        </mesh>
        <mesh position={[0, 4.7, 0]} rotation={[0, 0, 0]} castShadow>
          <cylinderGeometry args={[3.07, 3.07, 0.34, 24, 1, false, 0, Math.PI]} />
          <meshStandardMaterial map={woodMap ?? undefined} color={wood} roughness={0.8} />
        </mesh>
        <mesh position={[0, 2.85, -0.2]}>
          <boxGeometry args={[5.2, 3.5, 0.12]} />
          <meshStandardMaterial color={burgundyDeep} roughness={1} />
        </mesh>
        {[-1.7, 0, 1.7].map((x) =>
          [1.9, 2.85, 3.8].map((y) => (
            <mesh key={`${x}-${y}`} position={[x, y, -0.3]}>
              <sphereGeometry args={[0.09, 10, 8]} />
              <meshStandardMaterial color={gold} roughness={0.4} metalness={0.6} />
            </mesh>
          ))
        )}
        <mesh position={[0, 5.95, 0]}>
          <sphereGeometry args={[0.34, 14, 12]} />
          <meshStandardMaterial color={gold} roughness={0.35} metalness={0.7} />
        </mesh>
        <mesh position={[0, 5.55, 0]}>
          <cylinderGeometry args={[0.07, 0.13, 0.5, 8]} />
          <meshStandardMaterial color={gold} roughness={0.4} metalness={0.6} />
        </mesh>
      </group>
      {/* footboard */}
      <group position={[0, 0, -4.62]}>
        <mesh position={[0, 1.45, 0]} castShadow>
          <boxGeometry args={[6.15, 2.1, 0.3]} />
          <meshStandardMaterial map={woodMap ?? undefined} color={wood} roughness={0.8} />
        </mesh>
        <mesh position={[0, 1.6, 0.18]}>
          <boxGeometry args={[5.2, 1.35, 0.1]} />
          <meshStandardMaterial color={burgundyDeep} roughness={1} />
        </mesh>
        <mesh position={[0, 2.56, 0]}>
          <boxGeometry args={[6.3, 0.16, 0.42]} />
          <meshStandardMaterial color={woodDark} roughness={0.75} />
        </mesh>
      </group>
      {/* canopy: turned posts, top rails, sheer drapes at the head */}
      {[[-3.0, 4.55], [3.0, 4.55], [-3.0, -4.55], [3.0, -4.55]].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 3.1, 0]} castShadow>
            <cylinderGeometry args={[0.15, 0.19, 6.2, 12]} />
            <meshStandardMaterial map={woodMap ?? undefined} color={wood} roughness={0.8} />
          </mesh>
          {[1.1, 3.1, 5.1].map((y) => (
            <mesh key={y} position={[0, y, 0]}>
              <torusGeometry args={[0.2, 0.055, 8, 16]} />
              <meshStandardMaterial color={gold} roughness={0.4} metalness={0.6} />
            </mesh>
          ))}
          <mesh position={[0, 6.42, 0]}>
            <sphereGeometry args={[0.27, 14, 12]} />
            <meshStandardMaterial color={gold} roughness={0.35} metalness={0.7} />
          </mesh>
        </group>
      ))}
      {[-3.0, 3.0].map((x) => (
        <mesh key={x} position={[x, 6.18, 0]} castShadow>
          <boxGeometry args={[0.18, 0.2, 9.3]} />
          <meshStandardMaterial color={woodDark} roughness={0.8} />
        </mesh>
      ))}
      {[-4.55, 4.55].map((z) => (
        <mesh key={z} position={[0, 6.18, z]} castShadow>
          <boxGeometry args={[6.2, 0.2, 0.18]} />
          <meshStandardMaterial color={woodDark} roughness={0.8} />
        </mesh>
      ))}
      {[-2.92, 2.92].map((x) => (
        <mesh key={x} position={[x, 4.1, 3.6]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[2.1, 4.1]} />
          <meshStandardMaterial color="#f0e2cc" transparent opacity={0.32} roughness={1} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      ))}
      {/* side tables with warm lamps */}
      {[-4.15, 4.15].map((x) => (
        <group key={x} position={[x, 0, 3.9]}>
          <mesh position={[0, 0.95, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.5, 1.9, 1.3]} />
            <meshStandardMaterial map={woodMap ?? undefined} color={wood} roughness={0.8} />
          </mesh>
          <mesh position={[0, 1.95, 0]}>
            <boxGeometry args={[1.66, 0.12, 1.46]} />
            <meshStandardMaterial color={woodDark} roughness={0.75} />
          </mesh>
          <mesh position={[0, 1.35, -0.67]}>
            <boxGeometry args={[1.15, 0.55, 0.05]} />
            <meshStandardMaterial color={woodDark} roughness={0.8} />
          </mesh>
          <mesh position={[0, 1.35, -0.72]}>
            <sphereGeometry args={[0.09, 10, 8]} />
            <meshStandardMaterial color={gold} roughness={0.4} metalness={0.6} />
          </mesh>
          <mesh position={[0, 2.35, 0]}>
            <cylinderGeometry args={[0.06, 0.16, 0.7, 10]} />
            <meshStandardMaterial color={gold} roughness={0.4} metalness={0.6} />
          </mesh>
          <mesh position={[0, 2.95, 0]}>
            <cylinderGeometry args={[0.42, 0.58, 0.62, 16, 1, true]} />
            <meshStandardMaterial color="#f5d9a0" emissive="#ffb45e" emissiveIntensity={0.85} roughness={1} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, 2.9, 0]}>
            <sphereGeometry args={[0.2, 12, 10]} />
            <meshBasicMaterial color="#ffd28a" toneMapped={false} fog={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Hall({ mobile, lite = false }: { mobile: boolean; lite?: boolean }) {
  const hallGroup = useRef<THREE.Group>(null!);
  /* Real TMDB poster images (w342, via CineOrbit) in the lightboxes */
  const posterTextures = useSafeTextures(favourites.map((f) => f.poster));
  useMemo(() => {
    if (!posterTextures) return;
    for (const tex of posterTextures) {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
    }
  }, [posterTextures]);
  const portraitTex = useSafeTexture("/aiman-portrait.webp");
  useMemo(() => {
    if (portraitTex) {
      portraitTex.colorSpace = THREE.SRGBColorSpace;
      portraitTex.anisotropy = 4;
    }
  }, [portraitTex]);
  const aboutTex = useMemo(makeAboutTexture, []);
  const namePlateTex = useMemo(() => makeSignTexture("Aiman Uddin Siam"), []);
  const stepPlateTex = useMemo(() => [1, 2, 3, 4].map((n) => makeSignTexture(`Step ${n} of 4`)), []);
  const labelTextures = useMemo(
    () =>
      favourites.map((f) => {
        const c = document.createElement("canvas");
        c.width = 512; c.height = 64;
        const ctx = c.getContext("2d")!;
        ctx.fillStyle = "#1a120c"; ctx.fillRect(0, 0, 512, 64);
        ctx.fillStyle = "#f6efdd";
        ctx.font = "600 30px Georgia, serif";
        ctx.textAlign = "center";
        ctx.fillText(f.title, 256, 42);
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
      }),
    []
  );
  /* Project posters for the left wall — same lightbox style as the
     movie posters. Canvas art per project (accent colour, name, kind,
     live host); FreshHire uses its real homepage screenshot. */
  /* Device mockups mounted in frames ON the left hall wall */
  const projectMockups = useSafeTextures(
    projects.map((pr) => pr.image ?? "")
  );
  useMemo(() => {
    if (!projectMockups) return;
    for (const tex of projectMockups) {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
    }
  }, [projectMockups]);
  const projectTextures = useMemo(
    () =>
      projects.map((pr) => {
        const c = document.createElement("canvas");
        c.width = 512; c.height = 696;
        const ctx = c.getContext("2d")!;
        const grad = ctx.createLinearGradient(0, 0, 0, 696);
        grad.addColorStop(0, pr.accent);
        grad.addColorStop(1, pr.surface);
        ctx.fillStyle = grad; ctx.fillRect(0, 0, 512, 696);
        const rg = ctx.createRadialGradient(400, 130, 10, 400, 130, 340);
        rg.addColorStop(0, "rgba(255,240,210,0.35)");
        rg.addColorStop(1, "rgba(255,240,210,0)");
        ctx.fillStyle = rg; ctx.fillRect(0, 0, 512, 696);
        ctx.strokeStyle = "rgba(246,239,221,0.55)"; ctx.lineWidth = 3;
        ctx.strokeRect(22, 22, 468, 652);
        ctx.fillStyle = "rgba(246,239,221,0.85)";
        ctx.font = "600 25px Georgia, serif"; ctx.textAlign = "center";
        ctx.fillText(pr.kind.toUpperCase(), 256, 120);
        ctx.fillStyle = "#f6efdd";
        const words = pr.name.split(" ");
        ctx.font = "300 84px Georgia, serif";
        words.forEach((w, wi) =>
          ctx.fillText(w, 256, 330 + wi * 96 - (words.length - 1) * 48)
        );
        ctx.fillRect(206, 560, 100, 5);
        ctx.font = "26px Georgia, serif";
        ctx.fillStyle = "rgba(246,239,221,0.8)";
        ctx.fillText(pr.url.replace("https://", "").replace(/\/$/, ""), 256, 622);
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        return tex;
      }),
    []
  );
  const projectLabels = useMemo(
    () =>
      projects.map((pr) => {
        const c = document.createElement("canvas");
        c.width = 512; c.height = 64;
        const ctx = c.getContext("2d")!;
        ctx.fillStyle = "#1a120c"; ctx.fillRect(0, 0, 512, 64);
        ctx.fillStyle = "#f6efdd";
        ctx.font = "600 30px Georgia, serif"; ctx.textAlign = "center";
        ctx.fillText(pr.name, 256, 42);
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
      }),
    []
  );
  /* Real wood-floor texture (CC Attribution by JennyB, extracted from the
     supplied GLB, 512px WebP) tiled across the hall floor. */
  const woodTextures = useSafeTextures([
    "/textures/wood-floor.webp",
    "/textures/wood-floor-normal.webp",
  ]);
  const woodMap = woodTextures?.[0] ?? null;
  const woodNormal = woodTextures?.[1] ?? null;
  useMemo(() => {
    if (!woodMap || !woodNormal) return;
    for (const tex of [woodMap, woodNormal]) {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(4, 7);
      tex.anisotropy = 4;
    }
    woodMap.colorSpace = THREE.SRGBColorSpace;
  }, [woodMap, woodNormal]);
  /* Church-like stone block texture for hall walls (canvas-painted,
     warm limestone blocks with mortar joints) + darker wood ceiling. */
  const stoneMap = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#17151a"; ctx.fillRect(0, 0, 512, 512);
    const rand = seeded(7);
    const tones = ["#3d3944", "#332f3a", "#47424f", "#2c2932", "#403b47", "#37333e"];
    const bh = 64;
    for (let row = 0; row < 8; row++) {
      let x = row % 2 ? -70 : 0;
      while (x < 512) {
        const w = 110 + rand() * 70;
        ctx.fillStyle = tones[Math.floor(rand() * tones.length)];
        ctx.fillRect(x + 3, row * bh + 3, w - 6, bh - 6);
        ctx.fillStyle = "rgba(255,240,215,0.10)";
        ctx.fillRect(x + 3, row * bh + 3, w - 6, 7);
        ctx.fillStyle = "rgba(40,26,14,0.16)";
        ctx.fillRect(x + 3, row * bh + bh - 12, w - 6, 9);
        for (let n = 0; n < 26; n++) {
          ctx.fillStyle = rand() > 0.5 ? "rgba(60,42,24,0.13)" : "rgba(255,244,220,0.10)";
          ctx.fillRect(x + 6 + rand() * (w - 12), row * bh + 6 + rand() * (bh - 12), 2.4, 2.4);
        }
        x += w;
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(16, 5);
    tex.anisotropy = 4;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);
  /* Castle-matched entrance facade: stone wall with a POINTED arch
     doorway (like the castle facade), towers, battlements, glowing
     arched windows — so the interior box never reads as a plain
     black box behind the castle. */
  const facadeMap = useMemo(() => {
    const t = stoneMap.clone();
    t.needsUpdate = true;
    t.repeat.set(0.22, 0.22);
    return t;
  }, [stoneMap]);
  const facadeGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-17, 0); shape.lineTo(17, 0);
    shape.lineTo(17, 13.5); shape.lineTo(-17, 13.5); shape.closePath();
    const hole = new THREE.Path();
    hole.moveTo(-3.1, 0); hole.lineTo(-3.1, 5.6);
    hole.quadraticCurveTo(-3.1, 8.2, 0, 9.4);
    hole.quadraticCurveTo(3.1, 8.2, 3.1, 5.6);
    hole.lineTo(3.1, 0); hole.closePath();
    shape.holes.push(hole);
    return new THREE.ExtrudeGeometry(shape, { depth: 0.9, bevelEnabled: false });
  }, []);
  const archTrimGeo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    pts.push(new THREE.Vector3(-3.35, 0, 0), new THREE.Vector3(-3.35, 5.6, 0));
    for (let i = 1; i <= 8; i++) {
      const t = i / 8;
      const x = -3.35 * (1 - t) * (1 - t) + 0 * 2 * (1 - t) * t;
      const y = 5.6 * (1 - t) * (1 - t) + 8.45 * 2 * (1 - t) * t + 9.65 * t * t;
      pts.push(new THREE.Vector3(x, y, 0));
    }
    for (let i = 1; i <= 8; i++) {
      const t = i / 8;
      const x = 3.35 * t * t;
      const y = 9.65 * (1 - t) * (1 - t) + 8.45 * 2 * (1 - t) * t + 5.6 * t * t;
      pts.push(new THREE.Vector3(x, y, 0));
    }
    pts.push(new THREE.Vector3(3.35, 0, 0));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.24, 8);
  }, []);
  const archedWindowGeo = useMemo(() => {
    const sh = new THREE.Shape();
    sh.moveTo(-0.55, -1.1); sh.lineTo(-0.55, 0.45);
    sh.quadraticCurveTo(-0.55, 1.05, 0, 1.35);
    sh.quadraticCurveTo(0.55, 1.05, 0.55, 0.45);
    sh.lineTo(0.55, -1.1); sh.closePath();
    return new THREE.ShapeGeometry(sh);
  }, []);
  /* Historic pillars removed: at every hall camera stop they read as
     cropped slabs at the frame edges (portrait + desktop). */
  /* Hall desk + chair: Old table by EricKos + Mosswood chair by
     iGauravRajput (CC BY 4.0), optimised 2.95MB->69KB, 5.28MB->355KB */
  const deskModel = useSafeGLTF("/models/old-table.glb");
  const chairModel = useSafeGLTF("/models/mosswood-chair.glb");
  const deskScenes = useMemo(
    () =>
      !deskModel
        ? []
        : [0, 1, 2, 3].map(() => {
            const clone = deskModel.scene.clone(true);
            clone.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
            return clone;
          }),
    [deskModel]
  );
  /* Victorian Bookshelf by Jonnie (CC Attribution), 6.4 MB -> 197 KB */
  const shelfModel = useSafeGLTF("/models/victorian-bookshelf.glb");
  const shelfScenes = useMemo(
    () =>
      !shelfModel
        ? []
        : [0, 1].map(() => {
        const clone = shelfModel.scene.clone(true);
        clone.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        return clone;
      }),
    [shelfModel]
  );
  const chairScenes = useMemo(
    () =>
      !chairModel
        ? []
        : [0, 1, 2, 3, 4, 5, 6, 7].map(() => {
        const clone = chairModel.scene.clone(true);
        clone.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        return clone;
      }),
    [chairModel]
  );
  const lantern = useSafeGLTF("/models/metal-lantern.glb");
  const rows = [-50, -60, -74, -84, -98, -108, -122, -132, -146, -156, -170, -180, -194, -204];
  const lanternRefs = useRef<(THREE.Group | null)[]>([]);
  const lanternClones = useMemo(
    () =>
      ([[-11,-50],[11,-60],[-11,-74],[11,-84],[-11,-98],[11,-108],[-11,-122],[11,-132],[-11,-146],[11,-156],[-11,-170],[11,-180],[-11,-194],[11,-204]] as [number, number][]).map(([x, z], i) => {
        if (!lantern) return { z, x, clone: null };
        const clone = lantern.scene.clone(true);
        clone.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) {
            const src = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
            if (src && "emissive" in src) {
              const mat = src.clone();
              mat.emissive = new THREE.Color("#ff9a3c");
              mat.emissiveIntensity = 0.55;
              (o as THREE.Mesh).material = mat;
            }
          }
        });
        return { z, x, clone }; // clear of the camera paths
      }),
    [lantern]
  );
  const glowTex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const ctx = c.getContext("2d")!;
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
    g.addColorStop(0, "rgba(255,205,140,0.95)");
    g.addColorStop(0.4, "rgba(255,165,85,0.4)");
    g.addColorStop(1, "rgba(255,140,70,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);
  const signTextures = useMemo(
    () => ({
      work: makeSignTexture("Project Showcase"),
      cinema: makeSignTexture("Movies I Like Most"),
      office: makeSignTexture("My Office"),
      history: makeSignTexture("History & Skills"),
      services: makeSignTexture("Services"),
      contact: makeSignTexture("Contact"),
      guest: makeSignTexture("Guestbook"),
    }),
    []
  );
  const panelTextures = useMemo(
    () => ({
      timeline: [
        makePanelTexture("Bangladesh Navy", ["2021 — 2024", "", "Discipline, teamwork", "and showing up", "every single day."], "#31435c"),
        makePanelTexture("Programming Hero", ["Learned web", "development", "", "HTML · CSS · JS", "React fundamentals"], "#2f7d5c"),
        makePanelTexture("Web Dev Internship", ["Growthly IT", "2025 — 2026", "", "Paid internship,", "real client work."], "#b4552d"),
        makePanelTexture("Now: Freelance", ["Building live sites", "for businesses", "", "React · Next.js · TypeScript", "Tailwind · Supabase · Three.js", "", "Goal: Top Rated"], "#c9973f"),
      ],
      services: [
        makePanelTexture("Website", ["React / Next.js", "landing page or", "business site", "", "from $80"], "#c9973f"),
        makePanelTexture("Bug Fix", ["Broken layout?", "Slow page?", "I fix it fast.", "", "from $30"], "#2f7d5c"),
        makePanelTexture("Full-Stack App", ["Auth · database", "dashboards · APIs", "", "from $80"], "#b4552d"),
      ],
      contact: makePanelTexture("Let's Talk", [
        "ausiaam83@gmail.com", "", "Fiverr: aimanuddin", "", "Telegram: @au_siaam", "", "Reply within a day",
      ]),
    }),
    []
  );
  const entranceLights = useRef<(THREE.PointLight | null)[]>([]);
  const roomLights = useRef<(THREE.PointLight | null)[]>([]);
  const archMats = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const hallAmbient = useRef<THREE.AmbientLight>(null!);
  useFrame((state) => {
    // warm entrance fade-in: light spills out of the arch as the camera
    // approaches, so the entrance never reads as a black tunnel
    const p = scrollStore.progress;
    const warm = THREE.MathUtils.clamp((p - 0.13) / 0.08, 0, 1);
    entranceLights.current.forEach((l, i) => {
      if (l) l.intensity = warm * (i === 0 ? 130 : 80);
    });
    archMats.current.forEach((m) => { if (m) m.opacity = warm * 0.95; });
    if (hallAmbient.current) hallAmbient.current.intensity = 0.2 + warm * 0.12;
    // Only the current + next room point lights stay on (7 -> 2 active):
    // every lit point light taxes every fragment on screen.
    const roomIdx = p < 0.37 ? 0 : p < 0.475 ? 1 : p < 0.555 ? 2 : p < 0.635 ? 3 : p < 0.705 ? 4 : p < 0.775 ? 5 : 6;
    roomLights.current.forEach((l, i) => { if (l) l.visible = lite ? i === roomIdx : i === roomIdx || i === roomIdx + 1; });
    // Interior rooms: hidden from hero views, revealed through the
    // main door on approach, and kept until the camera has flown
    // out of the guestbook window. Fully enclosed — walls, ceiling
    // and floor all around, so no outside ever shows inside.
    if (hallGroup.current)
      hallGroup.current.visible = scrollStore.progress > 0.02 && scrollStore.progress < 0.925;
    const t = state.clock.elapsedTime;
    lanternRefs.current.forEach((g, i) => {
      if (!g) return;
      g.rotation.x = Math.sin(t * 0.7 + i * 1.7) * 0.045;
      g.rotation.z = Math.cos(t * 0.58 + i * 2.3) * 0.04;
    });
  });
  return (
    <group ref={hallGroup}>
      {/* warm interior fill per room so nothing reads near-black */}
      {[-54, -78, -102, -126, -150, -174].map((z, i) => (
        <pointLight key={z} ref={(el) => { roomLights.current[i] = el; }} position={[0, 8.5, z]} intensity={98} distance={38} decay={1.8} color="#ffd2a0" />
      ))}
      <pointLight ref={(el) => { roomLights.current[6] = el; }} position={[-6, 7.5, -198]} intensity={85} distance={34} decay={1.8} color="#cdd8ff" />
      <ambientLight ref={hallAmbient} intensity={0.2} color="#cdb894" />
      {/* ===== Palace interior: seven enclosed rooms in a row =====
          1 Projects, 2 Movies, 3 Office, 4 History+Skills,
          5 Services, 6 Contact, 7 Guestbook (tall window in the
          back wall). Stone walls, wood floor + carpet, closed
          ceilings — no grass, trees or sky visible inside. */}
      {/* wooden floor — real plank texture, door to window */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, -126]} receiveShadow>
        <planeGeometry args={[34, 172]} />
        <meshStandardMaterial
          map={woodMap ?? undefined}
          normalMap={woodNormal ?? undefined}
          normalScale={new THREE.Vector2(0.6, 0.6)}
          color="#e6cdb0"
          roughness={0.82}
        />
      </mesh>
      {/* deep-red carpet runner through all three rooms */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.09, -126]} receiveShadow>
        <planeGeometry args={[7.5, 168]} />
        <meshStandardMaterial color="#7c2d26" roughness={1} />
      </mesh>
      {[-3.55, 3.55].map((x) => (
        <mesh key={x} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.1, -126]}>
          <planeGeometry args={[0.4, 168]} />
          <meshStandardMaterial color="#c9973f" roughness={0.9} />
        </mesh>
      ))}
      {/* side walls, full length */}
      {[-16, 16].map((x) => (
        <mesh key={x} position={[x, 6, -126]} receiveShadow>
          <boxGeometry args={[0.6, 12, 172]} />
          <meshStandardMaterial map={stoneMap} color="#b0aab8" roughness={1} />
        </mesh>
      ))}
      {/* warm wood wainscot paneling along side walls */}
      {[-15.62, 15.62].map((x) => (
        <mesh key={x} position={[x, 1.35, -126]} receiveShadow>
          <boxGeometry args={[0.16, 2.7, 172]} />
          <meshStandardMaterial map={woodMap ?? undefined} color="#8a5f38" roughness={0.85} />
        </mesh>
      ))}
      {/* closed ceiling: dark wood planks, no open-sky gap */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 12.05, -126]}>
        <planeGeometry args={[34, 174]} />
        <meshStandardMaterial map={woodMap ?? undefined} color="#6e4c2c" roughness={0.95} side={THREE.DoubleSide} />
      </mesh>
      {rows.map((z) => (
        <mesh key={z} position={[0, 11.6, z]}>
          <boxGeometry args={[33, 0.55, 0.8]} />
          <meshStandardMaterial color="#543d26" roughness={1} />
        </mesh>
      ))}
      {/* Palace architecture inside: stone columns along both walls,
          pointed arch ribs across the ceiling, high clerestory
          arched windows (frosted warm glow, no outside scenery) —
          the rooms read as inside the castle, not a plain box. */}
      {[-45, -63, -69, -87, -93, -111, -117, -135, -141, -159, -165, -183, -189, -207].map((z) => (
        <group key={z}>
          {[-14.9, 14.9].map((x) => (
            <group key={x} position={[x, 0, z]}>
              <mesh position={[0, 0.45, 0]}><boxGeometry args={[1.5, 0.9, 1.5]} /><meshStandardMaterial map={stoneMap} color="#8f8a99" roughness={1} /></mesh>
              <mesh position={[0, 5.9, 0]} castShadow><cylinderGeometry args={[0.55, 0.65, 10, 12]} /><meshStandardMaterial map={stoneMap} color="#9d98a8" roughness={1} /></mesh>
              <mesh position={[0, 11.1, 0]}><boxGeometry args={[1.6, 0.7, 1.6]} /><meshStandardMaterial map={stoneMap} color="#8f8a99" roughness={1} /></mesh>
            </group>
          ))}
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * 7.45, 11.75, z]} rotation={[0, 0, -side * 0.12]}>
              <boxGeometry args={[15.1, 0.5, 0.7]} />
              <meshStandardMaterial map={stoneMap} color="#8f8a99" roughness={1} />
            </mesh>
          ))}
        </group>
      ))}
      {[-51, -75, -99, -123, -147, -171, -195].map((z) => (
        <group key={z}>
          {[-15.62, 15.62].map((x) => (
            <group key={x} position={[x, 10.15, z]} rotation={[0, x < 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
              <mesh scale={[1.35, 1.35, 1]} geometry={archedWindowGeo}><meshStandardMaterial color="#241a10" roughness={0.8} /></mesh>
              <mesh position={[0, 0, 0.04]} geometry={archedWindowGeo}><meshBasicMaterial color="#c98d4b" toneMapped={false} fog={false} /></mesh>
              <mesh position={[0, 0, 0.06]}><boxGeometry args={[0.09, 2.3, 0.04]} /><meshStandardMaterial color="#241a10" roughness={0.8} /></mesh>
            </group>
          ))}
        </group>
      ))}
      {/* Arch walls: entrance (door x=0), Room1->2 (x=-10),
          Room2->3 (x=10). Segments + lintel leave a real opening
          the camera passes through; open wooden door panels and a
          room sign over each arch. */}
      {DOORS.map(({ z, doorX, cross }, di) => {
        const sign = [
          signTextures.work, signTextures.cinema, signTextures.office,
          signTextures.history, signTextures.services, signTextures.contact,
          signTextures.guest,
        ][di];
        const dw = 3.1; // half door width
        const leftW = doorX - dw + 16;
        const rightW = 16 - (doorX + dw);
        return (
          <group key={z}>
            {di === 0 ? (
              /* castle-matched entrance: pointed-arch stone facade,
                 twin towers with cone roofs, battlements, glowing
                 arched windows — hides the interior box completely */
              <></>
            ) : (
              <>
            <mesh position={[-16 + leftW / 2, 6, z]} receiveShadow>
              <boxGeometry args={[leftW, 12, 0.6]} />
              <meshStandardMaterial map={stoneMap} color="#b0aab8" roughness={1} />
            </mesh>
            <mesh position={[16 - rightW / 2, 6, z]} receiveShadow>
              <boxGeometry args={[rightW, 12, 0.6]} />
              <meshStandardMaterial map={stoneMap} color="#b0aab8" roughness={1} />
            </mesh>
            <mesh position={[doorX, 10.1, z]}>
              <boxGeometry args={[dw * 2, 3.8, 0.6]} />
              <meshStandardMaterial map={stoneMap} color="#b0aab8" roughness={1} />
            </mesh>
              </>
            )}
            {/* pointed arch trim over every interior door */}
            {di > 0 && [-1, 1].map((side) => (
              <group key={side}>
                <mesh position={[doorX + side * 1.55, 8.9, z + 0.36]} rotation={[0, 0, -side * 0.42]}>
                  <boxGeometry args={[3.6, 0.42, 0.22]} />
                  <meshStandardMaterial map={stoneMap} color="#c9c2d4" roughness={0.95} />
                </mesh>
                <mesh position={[doorX + side * 3.45, 4.1, z + 0.36]}>
                  <cylinderGeometry args={[0.3, 0.36, 8.2, 10]} />
                  <meshStandardMaterial map={stoneMap} color="#9d98a8" roughness={1} />
                </mesh>
              </group>
            ))}
            {/* arch trim */}
            {[-dw, dw].map((dx) => (
              <mesh key={dx} position={[doorX + dx, 4.1, z + 0.34]}>
                <boxGeometry args={[0.3, 8.2, 0.14]} />
                <meshStandardMaterial color="#8a6a45" roughness={0.85} />
              </mesh>
            ))}
            <mesh position={[doorX, 8.3, z + 0.34]}>
              <boxGeometry args={[dw * 2 + 0.3, 0.3, 0.14]} />
              <meshStandardMaterial color="#8a6a45" roughness={0.85} />
            </mesh>
            {/* double doors: closed, swing open on approach */}
            {di > 0 && <DoorPanels z={z} doorX={doorX} cross={cross} woodMap={woodMap} />}
            {/* room sign over the arch */}
            {di > 0 && (<mesh position={[doorX, 9.35, z + 0.36]}>
              <planeGeometry args={[7.6, 0.95]} />
              <meshBasicMaterial map={sign} toneMapped={false} />
            </mesh>)}
          </group>
        );
      })}
      {/* Back wall of the guestbook room with a tall arched window — the only
          opening to the sky, used for the final reveal. Night sky,
          moon, then sunset + plane are seen through it. */}
      <group>
        {[-9.75, 9.75].map((x) => (
          <mesh key={x} position={[x, 6, -210]} receiveShadow>
            <boxGeometry args={[12.5, 12, 0.6]} />
            <meshStandardMaterial map={stoneMap} color="#9d98a8" roughness={1} />
          </mesh>
        ))}
        <mesh position={[0, 10.6, -210]}>
          <boxGeometry args={[7, 2.8, 0.6]} />
          <meshStandardMaterial map={stoneMap} color="#9d98a8" roughness={1} />
        </mesh>
        <mesh position={[0, 0.55, -210]}>
          <boxGeometry args={[7, 1.1, 0.6]} />
          <meshStandardMaterial map={stoneMap} color="#9d98a8" roughness={1} />
        </mesh>
        {/* window frame + mullions */}
        {[-3.5, 3.5].map((x) => (
          <mesh key={x} position={[x, 5.15, -209.66]}>
            <boxGeometry args={[0.3, 8.1, 0.16]} />
            <meshStandardMaterial color="#8a6a45" roughness={0.85} />
          </mesh>
        ))}
        <mesh position={[0, 9.25, -209.66]}>
          <boxGeometry args={[7.3, 0.3, 0.16]} />
          <meshStandardMaterial color="#8a6a45" roughness={0.85} />
        </mesh>
        {[-1.17, 1.17].map((x) => (
          <mesh key={x} position={[x, 5.15, -210]}>
            <boxGeometry args={[0.14, 8.1, 0.14]} />
            <meshStandardMaterial color="#543d26" roughness={0.9} />
          </mesh>
        ))}
        <mesh position={[0, 5.15, -210]}>
          <boxGeometry args={[7, 0.14, 0.14]} />
          <meshStandardMaterial color="#543d26" roughness={0.9} />
        </mesh>
      </group>
      {/* entrance glow: warm light inside + just outside the door,
          faded in on approach (see useFrame) */}
      <pointLight ref={(el) => { entranceLights.current[0] = el; }} position={[0, 6.5, -48]} intensity={0} distance={42} decay={1.7} color="#ffb45e" />
      <pointLight ref={(el) => { entranceLights.current[1] = el; }} position={[0, 6, -36]} intensity={0} distance={32} decay={1.8} color="#ffc98a" />
      {[-3.25, 3.25].map((x, i) => (
        <mesh key={x} position={[x, 4.1, -39.1]}>
          <boxGeometry args={[0.18, 8.2, 0.18]} />
          <meshBasicMaterial ref={(el) => { archMats.current[i] = el; }} color="#ffb45e" transparent opacity={0} toneMapped={false} fog={false} />
        </mesh>
      ))}
      <mesh position={[0, 8.3, -39.1]}>
        <boxGeometry args={[6.7, 0.18, 0.18]} />
        <meshBasicMaterial ref={(el) => { archMats.current[2] = el; }} color="#ffb45e" transparent opacity={0} toneMapped={false} fog={false} />
      </mesh>
      {/* metal hanging lanterns (real model) on chains, gentle sway;
          point lights on two of them only, for performance */}
      {lanternClones.map((l, i) => (
        <group
          key={l.z}
          position={[l.x, 11.6, l.z]}
          ref={(el) => {
            lanternRefs.current[i] = el;
          }}
        >
          <mesh position={[0, -1.15, 0]}>
            <cylinderGeometry args={[0.035, 0.035, 2.3, 6]} />
            <meshStandardMaterial color="#2c2118" roughness={0.8} metalness={0.4} />
          </mesh>
          {l.clone && <primitive object={l.clone} position={[0, -3.1, 0]} scale={0.72} />}
          {/* unlit-looking before: bulb was small standard material hidden
              inside the cage. Basic material + halo reads as lit. */}
          <mesh position={[0, -3.1, 0]}>
            <sphereGeometry args={[0.34, 18, 14]} />
            <meshBasicMaterial color="#ffd28a" toneMapped={false} fog={false} />
          </mesh>
          <sprite position={[0, -3.1, 0]} scale={[2.7, 2.7, 1]}>
            <spriteMaterial map={glowTex} transparent opacity={0.6} depthWrite={false} fog={false} />
          </sprite>
          {/* no per-lantern point lights: room lights fill (perf) */}
        </group>
      ))}
      {/* Room 1 centre: showcase table + chairs (projects are on
          the walls around it) */}
      {deskScenes[1] && (
        <group position={[0, 0, -54]} rotation={[0, 0.15, 0]}>
          <primitive object={deskScenes[1]} scale={0.035} />
        </group>
      )}
      {chairScenes[2] && (
        <group position={[-3.2, 0, -51.6]} rotation={[0, 2.6, 0]} scale={2.1}>
          <primitive object={chairScenes[2]} position={[0, 0.476, 0]} />
        </group>
      )}
      {chairScenes[3] && (
        <group position={[3.4, 0, -56.6]} rotation={[0, -0.7, 0]} scale={2.1}>
          <primitive object={chairScenes[3]} position={[0, 0.476, 0]} />
        </group>
      )}
      {/* Room 3 office desk + chairs */}
      {/* office rug under the desk so the set reads designed */}
      <mesh rotation={[-Math.PI/2,0,0]} position={[6,0.13,-104]} receiveShadow>
        <circleGeometry args={[5.4,40]} /><meshStandardMaterial color="#33455c" roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI/2,0,0]} position={[6,0.14,-104]}>
        <ringGeometry args={[5.05,5.4,40]} /><meshStandardMaterial color="#c9973f" roughness={0.9} />
      </mesh>
      {deskScenes[0] && (
        <group position={[6, 0, -104]}>
          <primitive object={deskScenes[0]} scale={0.035} />
        </group>
      )}
      {/* laptop + books on the office desk */}
      {/* laptop fully on the tabletop, front edge clear of the table
          edge; click it to open the mini desktop overlay */}
      <group position={[6, 2.18, -103.35]} rotation={[0, 0.12, 0]} scale={0.88}
        onClick={(e) => { e.stopPropagation(); window.dispatchEvent(new Event("laptop-open")); }}
        onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = "pointer"; }}
        onPointerOut={() => { document.body.style.cursor = ""; }}>
        <mesh castShadow><boxGeometry args={[1.7,0.09,1.15]} /><meshStandardMaterial color="#22262c" roughness={0.4} metalness={0.5} /></mesh>
        <mesh position={[0,0.06,0.08]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[1.45,0.85]} /><meshStandardMaterial color="#31363f" roughness={0.6} /></mesh>
        <mesh position={[0,0.62,-0.52]} rotation={[-0.32,0,0]}><boxGeometry args={[1.7,1.15,0.07]} /><meshStandardMaterial color="#1a1e24" roughness={0.4} /></mesh>
        <mesh position={[0,0.63,-0.47]} rotation={[-0.32,0,0]}><planeGeometry args={[1.52,0.98]} /><meshBasicMaterial color="#20303f" toneMapped={false} /></mesh>
        <group position={[0,0.63,-0.47]} rotation={[-0.32,0,0]}>{[-0.28,-0.05,0.18].map((y,i)=>(<mesh key={i} position={[-0.15,y,0.012]}><planeGeometry args={[1.05-i*0.22,0.09]} /><meshBasicMaterial color={["#e8a04c","#7fc8a9","#d8e2ec"][i]} toneMapped={false} /></mesh>))}</group>
      </group>
      {[[4.75,-103.3,"#7c2d26"],[4.8,-103.25,"#2f7d5c"],[7.45,-104.6,"#31435c"]].map(([bx,bz,bc],bi)=>(
        <mesh key={bi} position={[bx as number, 2.2+bi*0.02, bz as number]} rotation={[0,bi*0.35,0]} castShadow>
          <boxGeometry args={[0.85,0.16,0.62]} /><meshStandardMaterial color={bc as string} roughness={0.85} />
        </mesh>
      ))}
      {/* chairs squarely facing the desk from opposite sides */}
      {chairScenes[0] && (
        <group position={[6, 0, -100.7]} rotation={[0, Math.PI, 0]} scale={2.1}>
          <primitive object={chairScenes[0]} position={[0, 0.476, 0]} />
        </group>
      )}
      {chairScenes[1] && (
        <group position={[6, 0, -107.3]} rotation={[0, 0, 0]} scale={2.1}>
          <primitive object={chairScenes[1]} position={[0, 0.476, 0]} />
        </group>
      )}
      {/* Room 3 rest corner: royal bed */}
      <group position={[-10.5, 0, -103]} scale={0.82}>
        <RoyalBed woodMap={woodMap} />
      </group>
      {/* Room 5/6 side tables + chairs so no room reads empty */}
      {deskScenes[2] && (
        <group position={[-11, 0, -152]} rotation={[0, 0.5, 0]}>
          <primitive object={deskScenes[2]} scale={0.032} />
        </group>
      )}
      {chairScenes[4] && (
        <group position={[-8.2, 0, -150]} rotation={[0, 2.4, 0]} scale={2.1}>
          <primitive object={chairScenes[4]} position={[0, 0.476, 0]} />
        </group>
      )}
      {chairScenes[5] && (
        <group position={[11.5, 0, -176]} rotation={[0, -2.2, 0]} scale={2.1}>
          <primitive object={chairScenes[5]} position={[0, 0.476, 0]} />
        </group>
      )}
      {/* victorian bookshelves against hall side walls */}
      {shelfScenes[0] && (
        <group position={[15.3, 0, -102]} rotation={[0, -Math.PI / 2, 0]} scale={3.2}>
          <primitive object={shelfScenes[0]} />
        </group>
      )}
      {shelfScenes[1] && (
        <group position={[-14.6, 0, -102]} rotation={[0, Math.PI / 2, 0]} scale={3.2}>
          <primitive object={shelfScenes[1]} />
        </group>
      )}
      {/* Room 3 office back wall: suit portrait in a hanging gilt
          frame on the left, name + details panel beside it */}
      <group position={[-3.4, 5.9, -113.55]}>
        {/* hanging chains up to a wall hook */}
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 1.2, 4.35, 0.05]} rotation={[0, 0, side * 0.92]}>
            <cylinderGeometry args={[0.03, 0.03, 2.9, 6]} />
            <meshStandardMaterial color="#8a6a45" roughness={0.5} metalness={0.7} />
          </mesh>
        ))}
        <mesh position={[0, 5.25, 0.08]}>
          <sphereGeometry args={[0.14, 12, 10]} />
          <meshStandardMaterial color="#c9973f" roughness={0.35} metalness={0.8} />
        </mesh>
        {/* ORNATE portrait frame: standard 5.6x7 outer size, double
            gilt trim, corner rosettes, crest on top, suit photo in */}
        <mesh castShadow><boxGeometry args={[5.6, 7, 0.24]} /><meshStandardMaterial color="#1d130b" roughness={0.55} /></mesh>
        <mesh position={[0, 0.1, 0.13]}><planeGeometry args={[5.34, 6.74]} /><meshStandardMaterial color="#c9973f" roughness={0.32} metalness={0.75} /></mesh>
        <mesh position={[0, 0.1, 0.15]}><planeGeometry args={[5.08, 6.48]} /><meshStandardMaterial color="#5d4020" roughness={0.5} metalness={0.4} /></mesh>
        <mesh position={[0, 0.28, 0.17]}>
          <planeGeometry args={[4.64, 5.8]} />
          <meshBasicMaterial map={portraitTex ?? undefined} color={portraitTex ? "#ffffff" : "#3a2c1e"} toneMapped={false} />
        </mesh>
        {/* corner rosettes */}
        {[[-2.62, 3.32], [2.62, 3.32], [-2.62, -3.32], [2.62, -3.32]].map(([cx, cy], ci) => (
          <group key={ci} position={[cx, cy, 0.2]}>
            <mesh><torusGeometry args={[0.17, 0.055, 8, 20]} /><meshStandardMaterial color="#e3b45c" roughness={0.3} metalness={0.85} /></mesh>
            <mesh position={[0, 0, 0.04]}><sphereGeometry args={[0.09, 12, 10]} /><meshStandardMaterial color="#c9973f" roughness={0.3} metalness={0.85} /></mesh>
          </group>
        ))}
        {/* crest: gold diamond + finial balls along the top rail */}
        <mesh position={[0, 3.62, 0.16]} rotation={[0, 0, Math.PI / 4]}>
          <boxGeometry args={[0.42, 0.42, 0.12]} />
          <meshStandardMaterial color="#e3b45c" roughness={0.28} metalness={0.85} />
        </mesh>
        {[-1.9, -0.95, 0.95, 1.9].map((fx) => (
          <mesh key={fx} position={[fx, 3.56, 0.14]}>
            <sphereGeometry args={[0.11, 12, 10]} />
            <meshStandardMaterial color="#c9973f" roughness={0.3} metalness={0.85} />
          </mesh>
        ))}
        {/* brass name plate under the portrait */}
        <mesh position={[0, -3.02, 0.17]}><planeGeometry args={[3.6, 0.44]} /><meshBasicMaterial map={namePlateTex} toneMapped={false} /></mesh>
        {/* warm picture light over the frame */}
        <mesh position={[0, 3.95, 0.42]}><boxGeometry args={[3.8, 0.09, 0.09]} /><meshBasicMaterial color="#ffd28a" toneMapped={false} fog={false} /></mesh>
      </group>
      <group position={[3.6, 5.9, -113.55]}>
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 1.2, 4.35, 0.05]} rotation={[0, 0, side * 0.92]}>
            <cylinderGeometry args={[0.03, 0.03, 2.9, 6]} />
            <meshStandardMaterial color="#8a6a45" roughness={0.5} metalness={0.7} />
          </mesh>
        ))}
        <mesh position={[0, 5.25, 0.08]}><sphereGeometry args={[0.14, 12, 10]} /><meshStandardMaterial color="#c9973f" roughness={0.35} metalness={0.8} /></mesh>
        <mesh castShadow><boxGeometry args={[5.6, 7, 0.2]} /><meshStandardMaterial color="#241a10" roughness={0.65} /></mesh>
        <mesh position={[0, 0.1, 0.11]}><planeGeometry args={[5.3, 6.7]} /><meshStandardMaterial color="#c9973f" roughness={0.4} metalness={0.6} /></mesh>
        <mesh position={[0, 0.1, 0.14]}><planeGeometry args={[5.05, 6.45]} /><meshBasicMaterial map={aboutTex} toneMapped={false} /></mesh>
        <mesh position={[0, 3.78, 0.4]}><boxGeometry args={[4, 0.09, 0.09]} /><meshBasicMaterial color="#ffd28a" toneMapped={false} fog={false} /></mesh>
      </group>
      {/* cinema room centre: round rug + low table under the turning
          camera, so the room reads furnished, not empty */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.13, -78]} receiveShadow>
        <circleGeometry args={[5.6, 40]} />
        <meshStandardMaterial color="#4a2e35" roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.14, -78]}>
        <ringGeometry args={[5.25, 5.6, 40]} />
        <meshStandardMaterial color="#c9973f" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.55, -78]} castShadow>
        <cylinderGeometry args={[1.7, 1.9, 0.22, 24]} />
        <meshStandardMaterial map={woodMap ?? undefined} color="#8a5f38" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.25, -78]}>
        <cylinderGeometry args={[0.28, 0.4, 0.5, 12]} />
        <meshStandardMaterial color="#543d26" roughness={0.9} />
      </mesh>
      {/* Room 4 history: four gilt-framed boards, one on each wall,
          hanging chains + step plate + picture light (office style) */}
      {panelTextures.timeline.map((tex, i) => (
        <group key={i} position={HISTORY_SPOTS[i].pos} rotation={[0, HISTORY_SPOTS[i].rotY, 0]}>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * 1.2, 4.35, 0.05]} rotation={[0, 0, side * 0.92]}>
              <cylinderGeometry args={[0.03, 0.03, 2.9, 6]} />
              <meshStandardMaterial color="#8a6a45" roughness={0.5} metalness={0.7} />
            </mesh>
          ))}
          <mesh position={[0, 5.25, 0.08]}>
            <sphereGeometry args={[0.14, 12, 10]} />
            <meshStandardMaterial color="#c9973f" roughness={0.35} metalness={0.8} />
          </mesh>
          <mesh castShadow><boxGeometry args={[5.6, 7, 0.2]} /><meshStandardMaterial color="#241a10" roughness={0.65} /></mesh>
          <mesh position={[0, 0.1, 0.11]}><planeGeometry args={[5.3, 6.7]} /><meshStandardMaterial color="#c9973f" roughness={0.4} metalness={0.6} /></mesh>
          <mesh position={[0, 0.1, 0.14]}><planeGeometry args={[5.05, 6.45]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
          <mesh position={[0, -3.28, 0.14]}><planeGeometry args={[2.6, 0.34]} /><meshBasicMaterial map={stepPlateTex[i]} toneMapped={false} /></mesh>
          <mesh position={[0, 3.78, 0.4]}><boxGeometry args={[4, 0.09, 0.09]} /><meshBasicMaterial color="#ffd28a" toneMapped={false} fog={false} /></mesh>
        </group>
      ))}
      {/* Room 4 centre rug under the turning camera */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.13, -126]} receiveShadow>
        <circleGeometry args={[5.2, 40]} />
        <meshStandardMaterial color="#2e3a4a" roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.14, -126]}>
        <ringGeometry args={[4.85, 5.2, 40]} />
        <meshStandardMaterial color="#c9973f" roughness={0.9} />
      </mesh>
      {/* Room 5 services: three boards on three walls, door wall empty */}
      {panelTextures.services.map((tex, i) => (
        <group key={i} position={SERVICE_SPOTS[i].pos} rotation={[0, SERVICE_SPOTS[i].rotY, 0]}>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * 1.2, 4.35, 0.05]} rotation={[0, 0, side * 0.92]}>
              <cylinderGeometry args={[0.03, 0.03, 2.9, 6]} />
              <meshStandardMaterial color="#8a6a45" roughness={0.5} metalness={0.7} />
            </mesh>
          ))}
          <mesh position={[0, 5.25, 0.08]}><sphereGeometry args={[0.14, 12, 10]} /><meshStandardMaterial color="#c9973f" roughness={0.35} metalness={0.8} /></mesh>
          <mesh castShadow><boxGeometry args={[5.6, 7, 0.2]} /><meshStandardMaterial color="#241a10" roughness={0.65} /></mesh>
          <mesh position={[0, 0.1, 0.11]}><planeGeometry args={[5.3, 6.7]} /><meshStandardMaterial color="#c9973f" roughness={0.4} metalness={0.6} /></mesh>
          <mesh position={[0, 0.1, 0.14]}><planeGeometry args={[5.05, 6.45]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
          <mesh position={[0, 3.78, 0.4]}><boxGeometry args={[4, 0.09, 0.09]} /><meshBasicMaterial color="#ffd28a" toneMapped={false} fog={false} /></mesh>
        </group>
      ))}
      {/* Room 6 Let's Talk: desk with the seated working character
          (bearded man, idle; desk front hides the seated pose) */}
      {deskScenes[3] && (
        <group position={[0, 0, -176]}>
          <primitive object={deskScenes[3]} scale={0.038} />
        </group>
      )}
      <group position={[0, 2.2, -175.35]} rotation={[0, Math.PI - 0.08, 0]} scale={0.9}
        onClick={(e) => { e.stopPropagation(); window.dispatchEvent(new Event("laptop-open")); }}
        onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = "pointer"; }}
        onPointerOut={() => { document.body.style.cursor = ""; }}>
        <mesh castShadow><boxGeometry args={[1.8,0.09,1.2]} /><meshStandardMaterial color="#22262c" roughness={0.4} metalness={0.5} /></mesh>
        <mesh position={[0,0.66,-0.55]} rotation={[-0.3,0,0]}><boxGeometry args={[1.8,1.22,0.07]} /><meshStandardMaterial color="#1a1e24" roughness={0.4} /></mesh>
        <mesh position={[0,0.67,-0.5]} rotation={[-0.3,0,0]}><planeGeometry args={[1.6,1.04]} /><meshBasicMaterial color="#f2e7d3" toneMapped={false} /></mesh>
      </group>
      {chairScenes[6] && (
        <group position={[0, 0, -178.6]} rotation={[0, 0, 0]} scale={2.1}>
          <primitive object={chairScenes[6]} position={[0, 0.476, 0]} />
        </group>
      )}
      <SeatedMan />
      {/* Room 7 royal bed before the moon window */}
      <group position={[-10.5, 0, -198]} rotation={[0, Math.PI/2, 0]}>
        <RoyalBed woodMap={woodMap} />
      </group>
      {/* Room 6 contact: big contact panel on the back wall */}
      <group position={[0, 5.9, -185.55]}>
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 1.2, 4.35, 0.05]} rotation={[0, 0, side * 0.92]}>
            <cylinderGeometry args={[0.03, 0.03, 2.9, 6]} />
            <meshStandardMaterial color="#8a6a45" roughness={0.5} metalness={0.7} />
          </mesh>
        ))}
        <mesh position={[0, 5.25, 0.08]}><sphereGeometry args={[0.14, 12, 10]} /><meshStandardMaterial color="#c9973f" roughness={0.35} metalness={0.8} /></mesh>
        <mesh castShadow><boxGeometry args={[5.6, 7, 0.2]} /><meshStandardMaterial color="#241a10" roughness={0.65} /></mesh>
        <mesh position={[0, 0.1, 0.11]}><planeGeometry args={[5.3, 6.7]} /><meshStandardMaterial color="#c9973f" roughness={0.4} metalness={0.6} /></mesh>
        <mesh position={[0, 0.1, 0.14]}><planeGeometry args={[5.05, 6.45]} /><meshBasicMaterial map={panelTextures.contact} toneMapped={false} /></mesh>
        <mesh position={[0, 3.78, 0.4]}><boxGeometry args={[4, 0.09, 0.09]} /><meshBasicMaterial color="#ffd28a" toneMapped={false} fog={false} /></mesh>
      </group>
      {/* project posters on the left wall — arrow keys/buttons walk
          the camera from one to the next (see Rig + Experience) */}
      {projects.map((pr, i) => (
        <group
          key={pr.name}
          position={PROJECT_SPOTS[i].pos}
          rotation={[0, PROJECT_SPOTS[i].rotY, 0]}
        >
          {/* wall-mount brackets: frame back sits flush on the wall
              (inner wall face x=-15.7), never floating */}
          {[-2.9, 2.9].map((bx) => (
            <mesh key={bx} position={[bx, 2.3, -0.1]}>
              <boxGeometry args={[0.22, 0.5, 0.22]} />
              <meshStandardMaterial color="#17100a" roughness={0.6} metalness={0.5} />
            </mesh>
          ))}
          {/* landscape frame holding the device mockup */}
          <mesh castShadow>
            <boxGeometry args={[7, 5.6, 0.2]} />
            <meshStandardMaterial color="#241a10" roughness={0.65} />
          </mesh>
          <mesh position={[0, 0.62, 0.11]}><planeGeometry args={[6.7, 3.75]} /><meshStandardMaterial color="#c9973f" roughness={0.4} metalness={0.6} /></mesh>
          <mesh position={[0, 0.62, 0.14]}>
            <planeGeometry args={[6.45, 3.48]} />
            <meshBasicMaterial
              map={projectMockups?.[i] ?? projectTextures[i]}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[0, -2.42, 0.14]}>
            <planeGeometry args={[3.4, 0.42]} />
            <meshBasicMaterial map={projectLabels[i]} />
          </mesh>
          {/* warm picture light over each frame */}
          <mesh position={[0, 3.08, 0.4]}>
            <boxGeometry args={[4.6, 0.09, 0.09]} />
            <meshBasicMaterial color="#ffd28a" toneMapped={false} fog={false} />
          </mesh>
        </group>
      ))}
      {/* movie posters: two per wall on all four walls of Room 2,
          like the project room — camera turns wall to wall (Rig) */}
      {favourites.map((f, i) => {
        const pw = 5.6;
        const ph = 7;
        return (
          <group key={f.title} position={MOVIE_SPOTS[i].pos} rotation={[0, MOVIE_SPOTS[i].rotY, 0]}>
            {[-2.2, 2.2].map((bx) => (
              <mesh key={bx} position={[bx, 3.1, -0.1]}>
                <boxGeometry args={[0.22, 0.5, 0.22]} />
                <meshStandardMaterial color="#17100a" roughness={0.6} metalness={0.5} />
              </mesh>
            ))}
            <mesh castShadow>
              <boxGeometry args={[pw, ph, 0.2]} />
              <meshStandardMaterial color="#241a10" roughness={0.65} />
            </mesh>
            <mesh position={[0, 0.1, 0.11]}><planeGeometry args={[5.3, 6.7]} /><meshStandardMaterial color="#17100a" roughness={0.85} /></mesh>
            <mesh position={[0, 0.1, 0.13]}><planeGeometry args={[4.52, 6.67]} /><meshStandardMaterial color="#c9973f" roughness={0.4} metalness={0.6} /></mesh>
            <mesh position={[0, 0.1, 0.15]}>
              <planeGeometry args={[4.3, 6.45]} />
              <meshBasicMaterial
                map={posterTextures?.[i] ?? undefined}
                color={posterTextures?.[i] ? "#ffffff" : "#3a2c1e"}
                toneMapped={false}
              />
            </mesh>
            {/* title label under the poster */}
            <mesh position={[0, -3.28, 0.14]}>
              <planeGeometry args={[3.4, 0.42]} />
              <meshBasicMaterial map={labelTextures[i]} />
            </mesh>
            {/* warm picture light over each frame, like projects */}
            <mesh position={[0, 3.78, 0.4]}>
              <boxGeometry args={[4, 0.09, 0.09]} />
              <meshBasicMaterial color="#ffd28a" toneMapped={false} fog={false} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Night sky: moon + stars                                             */
/* ------------------------------------------------------------------ */
function NightSky({ mobile, lite = false }: { mobile: boolean; lite?: boolean }) {
  const stars = useRef<THREE.Points>(null!);
  const skyMats = useRef<THREE.MeshBasicMaterial[]>([]);
  /* User's starry-night photosphere (CC Attribution by Aliaksandr.melas),
     optimised 706 KB -> 43 KB, as the guestbook backdrop. */
  const sky = useSafeGLTF("/models/starry-sky.glb");
  /* User's glowing moon (CC Attribution by Waiz), 551 KB -> 56 KB */
  const moonModel = useSafeGLTF("/models/moon.glb");
  const moonMats = useRef<THREE.MeshStandardMaterial[]>([]);
  const moonScene = useMemo(() => {
    if (!moonModel) return null;
    const clone = moonModel.scene.clone(true);
    moonMats.current = [];
    clone.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const src = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
        const mat = src.clone();
        mat.emissive = new THREE.Color("#f4ecd4");
        mat.emissiveIntensity = 2.3;
        if (src.map) mat.emissiveMap = src.map;
        mat.transparent = true;
        mat.opacity = 0;
        mat.fog = false;
        (o as THREE.Mesh).material = mat;
        moonMats.current.push(mat);
      }
    });
    return clone;
  }, [moonModel]);
  const skyScene = useMemo(() => {
    if (!sky) return null;
    const clone = sky.scene.clone(true);
    skyMats.current = [];
    clone.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const src = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
        const mat = new THREE.MeshBasicMaterial({
          map: src.map ?? undefined,
          color: "#26365a", // multiply hard down: full dark night, not grey-blue day
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          fog: false,
        });
        (o as THREE.Mesh).material = mat;
        skyMats.current.push(mat);
        o.renderOrder = -10;
      }
    });
    return clone;
  }, [sky]);
  const count = lite ? 60 : mobile ? 140 : 300;
  const positions = useMemo(() => {
    const rand = seeded(1234);
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      if (i % 2 === 0) {
        // golden stars across the guestbook room ceiling (inside)
        arr[i * 3] = (rand() - 0.5) * 28;
        arr[i * 3 + 1] = 10.4 + rand() * 1.3;
        arr[i * 3 + 2] = -188 - rand() * 20;
      } else {
        // night sky seen only through the tall window
        arr[i * 3] = (rand() - 0.5) * 90;
        arr[i * 3 + 1] = 4 + rand() * 34;
        arr[i * 3 + 2] = -224 - rand() * 55;
      }
    }
    return arr;
  }, [count]);

  useFrame(() => {
    const p = scrollStore.progress;
    const fade =
      THREE.MathUtils.clamp((p - 0.775) / 0.05, 0, 1) *
      THREE.MathUtils.clamp((0.905 - p) / 0.04, 0, 1);
    (stars.current.material as THREE.PointsMaterial).opacity = fade * 0.95;
    for (const m of skyMats.current) m.opacity = fade;
    for (const m of moonMats.current) m.opacity = fade;
  });

  const domeMat = useRef<THREE.MeshBasicMaterial>(null!);
  useFrame(() => {
    const p = scrollStore.progress;
    const fade =
      THREE.MathUtils.clamp((p - 0.775) / 0.05, 0, 1) *
      THREE.MathUtils.clamp((0.905 - p) / 0.04, 0, 1);
    if (domeMat.current) domeMat.current.opacity = fade;
  });
  return (
    <group>
      {/* forced dark night dome behind everything in this stage */}
      <mesh position={[0, 10, -270]} renderOrder={-12}>
        <sphereGeometry args={[120, 16, 12]} />
        <meshBasicMaterial
          ref={domeMat}
          color="#040814"
          side={THREE.BackSide}
          transparent
          opacity={0}
          depthWrite={false}
          fog={false}
        />
      </mesh>
      {/* starry photosphere backdrop (model radius ~177) */}
      {skyScene && <primitive object={skyScene} position={[0, 8, -275]} scale={0.55} />}
      {moonScene && (
        <group position={[7, 17, -262]} scale={0.85}>
          <primitive object={moonScene} position={[-0.1, -4.24, 2.92]} />
        </group>
      )}
      <points ref={stars}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          color="#e8ecff"
          size={0.32}
          transparent
          opacity={0}
          depthWrite={false}
          sizeAttenuation
        />
      </points>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Sunset clouds + airplane + birds                                    */
/* ------------------------------------------------------------------ */
function Clouds({ mobile, lite = false }: { mobile: boolean; lite?: boolean }) {
  const group = useRef<THREE.Group>(null!);
  const skyMat = useRef<THREE.ShaderMaterial>(null!);
  /* User's stylized Ghibli clouds (CC BY 4.0 by lavakongen),
     optimised 4.6 MB -> 202 KB. Single sculpted cloud cluster, cloned. */
  const cloudModel = useSafeGLTF("/models/stylized-clouds.glb");
  /* User's morning sky pano (Sky Pano - Barcelona Rooftops by
     MozillaHubs, CC BY-NC-SA 4.0; owner insisted on this one),
     optimised 3.6 MB -> 250 KB. Pink sunset sky removed. */
  const sunsetSky = useSafeGLTF("/models/barcelona-sky.glb");
  const sunsetMats = useRef<THREE.MeshBasicMaterial[]>([]);
  const sunsetScene = useMemo(() => {
    if (!sunsetSky) return null;
    const clone = sunsetSky.scene.clone(true);
    sunsetMats.current = [];
    clone.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const src = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
        const mat = new THREE.MeshBasicMaterial({
          map: src.map ?? undefined,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          fog: false,
        });
        (o as THREE.Mesh).material = mat;
        sunsetMats.current.push(mat);
        o.renderOrder = -10;
      }
    });
    return clone;
  }, [sunsetSky]);
  const puffs = useMemo(() => {
    if (!cloudModel) return [];
    const rand = seeded(555);
    const n = lite ? 3 : mobile ? 5 : 9;
    const sunset = Array.from({ length: n }, (_, i) => ({
      x: (i % 2 ? 1 : -1) * (30 + rand() * 46),
      y: -11 + rand() * 5,
      z: -302 - rand() * 45,
      scale: 1.05 + rand() * 1.15,
      rot: rand() * Math.PI * 2,
      warm: rand(),
      hero: false,
    }));
    return sunset.map((p) => {
      const clone = cloudModel.scene.clone(true);
      clone.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          const src = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
          const mat = src.clone();
          mat.roughness = 1;
          if (p.hero) {
            mat.color.set("#fdf3e7");
            mat.emissive = new THREE.Color("#f7e3ce");
            mat.emissiveIntensity = 0.38;
          } else {
            mat.color.set("#fdf6ec");
            mat.emissive = new THREE.Color("#ffe9c9");
            mat.emissiveIntensity = 0.35;
          }
          (o as THREE.Mesh).material = mat;
        }
      });
      return { ...p, clone };
    });
  }, [cloudModel, mobile, lite]);

  const rootRef = useRef<THREE.Group>(null!);
  useFrame((state) => {
    if (rootRef.current)
      rootRef.current.visible = scrollStore.progress > 0.86; // keep orange clouds/sea out of the guestbook
    group.current.position.x = Math.sin(state.clock.elapsedTime * 0.03) * 2.4;
    const p = scrollStore.progress;
    const sunset = THREE.MathUtils.clamp((p - 0.855) / 0.1, 0, 1);
    if (skyMat.current) skyMat.current.uniforms.uOpacity.value = sunset * 0.35;
    for (const m of sunsetMats.current) m.opacity = sunset;
  });

  return (
    <group ref={rootRef}>
      {/* morning sky pano replaces the pink sunset dome */}
      {/* Barcelona rooftops morning pano (model radius ~500) */}
      {sunsetScene && <primitive object={sunsetScene} position={[0, 52, -274]} scale={0.46} rotation={[0, Math.PI, 0]} />}
      <group ref={group}>
        {puffs.map((p, i) => (
          <group key={i} position={[p.x, p.y, p.z]} rotation={[0, p.rot, 0]} scale={p.scale}>
            {/* model bbox centre offset */}
            <primitive object={p.clone} position={[4.05, -1.17, 6.54]} />
          </group>
        ))}
      </group>
    </group>
  );
}

function Airplane() {
  /* Low Poly Airliner (CC Attribution by Mauro3D), banked above the clouds */
  const gltf = useSafeGLTF("/models/airliner.glb");
  const group = useRef<THREE.Group>(null!);
  const plane = useMemo(() => {
    if (!gltf) return null;
    const clone = gltf.scene.clone(true);
    clone.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = false;
    });
    return clone;
  }, [gltf]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    group.current.position.y = 21.4 + Math.sin(t * 0.55) * 0.5;
    group.current.visible = scrollStore.progress > 0.855;
    group.current.position.x = -6.2 + Math.sin(t * 0.2) * 0.9;
    group.current.rotation.z = 0.13 + Math.sin(t * 0.45) * 0.035; // gentle bank
    group.current.rotation.y = -0.85 + Math.sin(t * 0.16) * 0.06;
  });

  return (
    <group ref={group} position={[-6.2, 21.4, -290]}>
      {/* model bounds centred via offset (span 19.8, length 20.8, scaled 0.55) */}
      {plane && <primitive object={plane} position={[0, -1.5, 2.4]} scale={0.45} />}
      {/* contrails removed: open cylinders read as transparent rectangles */}
      {/* warm sunset rim light */}
      <pointLight position={[-14, 6, 10]} intensity={260} distance={70} decay={1.8} color="#ffab66" />
    </group>
  );
}

function BirdFlock({
  position,
  scale,
  drift = 0,
}: {
  position: [number, number, number];
  scale: number;
  drift?: number;
}) {
  /* Animated birds (Sketchfab Standard licence by Zacxophone) */
  const gltf = useSafeGLTF("/models/birds.glb");
  const group = useRef<THREE.Group>(null!);
  const { clone, mixer } = useMemo(() => {
    if (!gltf) return { clone: null, mixer: null };
    // skinned birds: plain clone(true) breaks the skeleton (invisible)
    const clone = skeletonClone(gltf.scene);
    clone.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const mat = ((o as THREE.Mesh).material as THREE.MeshStandardMaterial).clone();
        mat.color.set("#2e2118"); // dark silhouette
        (o as THREE.Mesh).material = mat;
      }
    });
    const mixer = new THREE.AnimationMixer(clone);
    for (const clip of gltf.animations) {
      const action = mixer.clipAction(clip);
      action.time = Math.random() * clip.duration;
      action.play();
    }
    return { clone, mixer };
  }, [gltf]);
  useFrame((state, delta) => {
    if (!mixer || !group.current) return;
    mixer.update(delta);
    if (drift) {
      const t = state.clock.elapsedTime;
      group.current.position.x = position[0] + Math.sin(t * 0.07) * drift;
      // face the direction of travel: velocity of the drift is
      // cos(t*0.07); model forward is +Z, so +X travel = +90deg yaw.
      const vx = Math.cos(t * 0.07);
      const targetYaw = vx >= 0 ? Math.PI / 2 : -Math.PI / 2;
      let d = targetYaw - group.current.rotation.y;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      group.current.rotation.y += d * Math.min(1, delta * 1.6);
    }
    group.current.visible =
      position[2] < -150
        ? scrollStore.progress > 0.855
        : scrollStore.progress < 0.225;
  });
  return (
    <group ref={group} position={position} scale={scale}>
      {clone && <primitive object={clone} />}
    </group>
  );
}

function Birds() {
  return (
    <>
      {/* finale sunset flock flying around the airliner (plane at
          [-1.6, 18.2, -206]) — big and close so the birds read clearly */}
      <BirdFlock position={[-11.5, 24, -285]} scale={0.55} drift={3.5} />
      <BirdFlock position={[-0.5, 19.2, -292]} scale={0.48} drift={3} />
      <BirdFlock position={[-6, 26.5, -298]} scale={0.42} drift={4} />
      {/* a few around the hero trees */}
      <BirdFlock position={[-15, 13.5, -34]} scale={0.3} drift={4} />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Camera rig + atmosphere                                             */
/* ------------------------------------------------------------------ */
function Rig({ mobile, lite = false }: { mobile: boolean; lite?: boolean }) {
  const { camera, scene, gl } = useThree();
  const frameNo = useRef(0);
  const smooth = useRef(0);
  const pos = useMemo(() => new THREE.Vector3(), []);
  const tgt = useMemo(() => new THREE.Vector3(), []);
  const sky = useMemo(() => new THREE.Color("#b9cdd8"), []);
  // project-wall focus: damped so arrow clicks glide, never jump
  const focusPos = useMemo(() => new THREE.Vector3(...PROJECT_SPOTS[0].cam), []);
  const focusTgt = useMemo(() => new THREE.Vector3(...PROJECT_SPOTS[0].tgt), []);
  const wantPos = useMemo(() => new THREE.Vector3(), []);
  const wantTgt = useMemo(() => new THREE.Vector3(), []);
  const sun = useRef<THREE.DirectionalLight>(null!);
  const hemi = useRef<THREE.HemisphereLight>(null!);

  useFrame((state, delta) => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    smooth.current = THREE.MathUtils.damp(
      smooth.current,
      scrollStore.progress,
      reduced ? 12 : 3.2,
      delta
    );
    const p = smooth.current;
    sampleKeys(p, pos, tgt);
    /* Portrait framing: the journey keys are composed for landscape.
       On a tall phone the horizontal FOV collapses, so pull the
       camera back, lift it, aim higher (less empty grass, palace centred above the hero name) and widen the FOV — all
       fading out by the hall entrance so the interior path is
       unchanged. Desktop/landscape untouched. */
    const aspect = state.size.width / Math.max(state.size.height, 1);
    const portrait = aspect < 1;
    const pc = camera as THREE.PerspectiveCamera;
    const wantFov = portrait ? 70 : mobile ? 64 : 46;
    if (Math.abs(pc.fov - wantFov) > 0.01) {
      pc.fov = wantFov;
      pc.updateProjectionMatrix();
    }
    if (portrait) {
      const w = THREE.MathUtils.clamp(1 - p / 0.3, 0, 1);
      const ease = w * w * (3 - 2 * w);
      pos.z += 10 * ease;
      pos.y += 0.8 * ease;
      tgt.y += 1.8 * ease * THREE.MathUtils.clamp(1 - p / 0.18, 0, 1);
    }
    /* --- Project wall (arrows): while the selected-work section is
       on screen, the camera stands in front of the chosen project
       poster on the left wall. Clicking an arrow changes
       scrollStore.projectIndex and the focus glides to that poster. */
    const wProject =
      smooth01((p - 0.26) / 0.03) * (1 - smooth01((p - 0.355) / 0.02));
    if (wProject > 0.001) {
      const spot = PROJECT_SPOTS[
        THREE.MathUtils.clamp(scrollStore.projectIndex, 0, PROJECT_SPOTS.length - 1)
      ];
      // portrait: stand nearer the room centre so the whole frame fits
      const pull = portrait ? 0.72 : 0;
      wantPos.set(
        THREE.MathUtils.lerp(spot.cam[0], 0, pull),
        portrait ? 6.3 : spot.cam[1],
        THREE.MathUtils.lerp(spot.cam[2], -54, pull)
      );
      wantTgt.set(spot.tgt[0], portrait ? 6.0 : spot.tgt[1], spot.tgt[2]);
      const lambda = reduced ? 14 : 2.6;
      focusPos.x = THREE.MathUtils.damp(focusPos.x, wantPos.x, lambda, delta);
      focusPos.y = THREE.MathUtils.damp(focusPos.y, wantPos.y, lambda, delta);
      focusPos.z = THREE.MathUtils.damp(focusPos.z, wantPos.z, lambda, delta);
      focusTgt.x = THREE.MathUtils.damp(focusTgt.x, wantTgt.x, lambda, delta);
      focusTgt.y = THREE.MathUtils.damp(focusTgt.y, wantTgt.y, lambda, delta);
      focusTgt.z = THREE.MathUtils.damp(focusTgt.z, wantTgt.z, lambda, delta);
      pos.lerp(focusPos, wProject);
      tgt.lerp(focusTgt, wProject);
    }
    /* --- Cinema gallery (scroll): camera stands near the Room 2
       centre and turns wall to wall — two posters per wall on all
       four walls, Breaking Bad first — dwelling on each in turn. */
    const wCinema =
      smooth01((p - 0.375) / 0.02) * (1 - smooth01((p - 0.465) / 0.015));
    if (wCinema > 0.001) {
      const f =
        THREE.MathUtils.clamp((p - 0.39) / (0.465 - 0.39), 0, 1) *
        (favourites.length - 1);
      const i0 = Math.min(Math.floor(f), favourites.length - 2);
      // dwell on each poster, then glide to the next
      const t = smooth01((f - i0 - 0.18) / 0.64);
      const A = MOVIE_SPOTS[i0];
      const B = MOVIE_SPOTS[i0 + 1];
      const L = THREE.MathUtils.lerp;
      // portrait: stay at the room centre so each frame fits the
      // narrow screen; landscape steps a little toward the wall
      const pull = portrait ? 1 : 0;
      wantPos.set(
        L(L(A.cam[0], B.cam[0], t), 0, pull),
        portrait ? 6.0 : L(A.cam[1], B.cam[1], t),
        L(L(A.cam[2], B.cam[2], t), -78, pull)
      );
      wantTgt.set(
        L(A.tgt[0], B.tgt[0], t),
        portrait ? 6.0 : L(A.tgt[1], B.tgt[1], t),
        L(A.tgt[2], B.tgt[2], t)
      );
      pos.lerp(wantPos, wCinema);
      tgt.lerp(wantTgt, wCinema);
    }
    /* --- History room (scroll): camera near Room 4 centre turns
       wall to wall across the four gilt-framed boards, dwelling on
       each step in turn (Navy -> Programming Hero -> Internship ->
       Now + Skills). */
    const wHistory =
      smooth01((p - 0.565) / 0.015) * (1 - smooth01((p - 0.615) / 0.012));
    if (wHistory > 0.001) {
      const f =
        THREE.MathUtils.clamp((p - 0.575) / (0.612 - 0.575), 0, 1) *
        (HISTORY_SPOTS.length - 1);
      const i0 = Math.min(Math.floor(f), HISTORY_SPOTS.length - 2);
      const t = smooth01((f - i0 - 0.18) / 0.64);
      const A = HISTORY_SPOTS[i0];
      const B = HISTORY_SPOTS[i0 + 1];
      const L = THREE.MathUtils.lerp;
      const pull = portrait ? 1 : 0;
      wantPos.set(
        L(L(A.cam[0], B.cam[0], t), 0, pull),
        portrait ? 6.0 : L(A.cam[1], B.cam[1], t),
        L(L(A.cam[2], B.cam[2], t), -126, pull)
      );
      wantTgt.set(
        L(A.tgt[0], B.tgt[0], t),
        portrait ? 6.0 : L(A.tgt[1], B.tgt[1], t),
        L(A.tgt[2], B.tgt[2], t)
      );
      pos.lerp(wantPos, wHistory);
      tgt.lerp(wantTgt, wHistory);
    }
    /* --- Item stops: office items, service boards, contact board,
       guestbook window — each straight-on with a dwell, scroll
       moves item to item (same pattern as cinema/history). */
    const applyStops = (
      start: number, end: number, stops: ItemStop[],
      centre: [number, number, number]
    ) => {
      const w =
        smooth01((p - (start - 0.008)) / 0.012) *
        (1 - smooth01((p - end) / 0.01));
      if (w <= 0.001) return;
      const f =
        THREE.MathUtils.clamp((p - start) / Math.max(end - start, 0.001), 0, 1) *
        Math.max(stops.length - 1, 0);
      const i0 = Math.min(Math.floor(f), Math.max(stops.length - 2, 0));
      const t = stops.length > 1 ? smooth01((f - i0 - 0.34) / 0.32) : 0; // long dwell, slow glide
      const A = stops[i0];
      const B = stops[Math.min(i0 + 1, stops.length - 1)];
      const L = THREE.MathUtils.lerp;
      const pull = portrait ? 0.45 : 0;
      wantPos.set(
        L(L(A.cam[0], B.cam[0], t), centre[0], pull),
        portrait ? 6.1 : L(A.cam[1], B.cam[1], t),
        L(L(A.cam[2], B.cam[2], t), centre[2], pull)
      );
      wantTgt.set(
        L(A.tgt[0], B.tgt[0], t),
        L(A.tgt[1], B.tgt[1], t),
        L(A.tgt[2], B.tgt[2], t)
      );
      pos.lerp(wantPos, w);
      tgt.lerp(wantTgt, w);
    };
    applyStops(0.504, 0.538, OFFICE_STOPS, [0, 5.6, -102]);
    applyStops(0.65, 0.694, SERVICE_STOPS, [0, 5.6, -150]);
    applyStops(0.728, 0.764, CONTACT_STOPS, [0, 5.6, -174]);
    applyStops(0.8, 0.85, GUESTBOOK_STOPS, [0, 5.8, -198]);
    // gentle handheld sway
    const t = state.clock.elapsedTime;
    if (!reduced) {
      const sway = p > 0.13 && p < 0.93 ? 0 : 1; // steady walk through doors/rooms/window // dead-straight through doors/window
      pos.y += Math.sin(t * 0.55) * 0.14 * sway;
      pos.x += Math.sin(t * 0.4) * 0.1 * sway;
    }
    camera.position.copy(pos);
    camera.lookAt(tgt);

    const env = sampleSky(p, sky);
    scene.background = sky;
    if (scene.fog) {
      (scene.fog as THREE.Fog).color.copy(sky);
      const fog = scene.fog as THREE.Fog;
      // portrait: push fog out so the far ground doesn't fog into a
      // white horizon band (owner's phone shot)
      const near0 = aspect < 1 ? 108 : 78;
      const far0 = aspect < 1 ? 265 : 200;
      fog.near = THREE.MathUtils.lerp(near0, 110, THREE.MathUtils.clamp((p - 0.7) / 0.2, 0, 1));
      fog.far = THREE.MathUtils.lerp(far0, 300, THREE.MathUtils.clamp((p - 0.7) / 0.2, 0, 1));
    }
    scene.environmentIntensity = env;

    // sun: warm daylight → dim interior → moonlight → sunset glow
    const day = 1 - THREE.MathUtils.clamp((p - 0.22) / 0.12, 0, 1);
    const sunset = THREE.MathUtils.clamp((p - 0.855) / 0.1, 0, 1);
    const night =
      THREE.MathUtils.clamp((p - 0.775) / 0.05, 0, 1) *
      THREE.MathUtils.clamp((0.905 - p) / 0.04, 0, 1);
    // Shadow map: refresh every 3rd frame outdoors (walker/trees move),
    // frozen indoors where the sun is dim anyway — big GPU saving.
    frameNo.current++;
    if (!lite && p < 0.23 && frameNo.current % 3 === 0) gl.shadowMap.needsUpdate = true;
    sun.current.intensity = (0.25 + day * 2.45 + sunset * 1.9) * (1 - night * 0.85);
    sun.current.color.set(sunset > 0.4 ? "#ffb37c" : "#fff2dd");
    hemi.current.intensity = (0.32 + day * 0.5 + sunset * 0.3) * (1 - night * 0.8);
  });

  return (
    <>
      <hemisphereLight ref={hemi} args={["#bcd9f2", "#5d7a48", 0.85]} />
      <directionalLight
        ref={sun}
        position={[26, 38, 12]}
        intensity={2.3}
        color="#fff2dd"
        castShadow={!lite}
        shadow-mapSize={lite || mobile ? [256, 256] : [512, 512]}
        shadow-camera-left={-42}
        shadow-camera-right={42}
        shadow-camera-top={42}
        shadow-camera-bottom={-42}
        shadow-camera-far={130}
        shadow-bias={-0.0004}
      />
    </>
  );
}

/* Seated working character at the Let's Talk desk: same bearded
   man model (Agor_2012 CC BY 4.0), idle clip, lowered into the
   chair so the desk hides the legs — reads as sitting/working. */
function SeatedMan() {
  const gltf = useSafeGLTF("/models/bearded-man.glb");
  const setup = useMemo(() => {
    if (!gltf) return null;
    const scene = skeletonClone(gltf.scene) as THREE.Group;
    scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    const mixer = new THREE.AnimationMixer(scene);
    const idle = gltf.animations.find((c) => c.name === "idle");
    if (idle) { const a = mixer.clipAction(idle); a.play(); }
    return { scene, mixer, scale: 3.0 / 11.14 };
  }, [gltf]);
  useFrame((_, delta) => { setup?.mixer.update(delta); });
  if (!setup) return null;
  return (
    <group position={[0, -0.15, -179.2]} scale={1.12} rotation={[0, 0, 0]}>
      <group scale={setup.scale}>
        <primitive object={setup.scene} />
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Walking character (outside only): the owner's "Bearded man - Low   */
/* poly animated" by Agor_2012 (CC BY 4.0, optimised 5.7 MB -> 1.5 MB, */
/* walk/idle/open_door clips kept). He walks the road ahead/beside    */
/* the camera (walk cycle scrubbed by scroll, so he stops when you    */
/* stop), plays open_door at the palace door, then fades out —        */
/* inside is first-person only.                                       */
/* ------------------------------------------------------------------ */
const WALK_KEYS: [number, number][] = [
  [0, 1], [0.1, -18], [0.16, -31], [0.175, -33.4], [0.19, -34.4], [0.202, -35],
];
function Walker() {
  const gltf = useSafeGLTF("/models/bearded-man.glb");
  const root = useRef<THREE.Group>(null!);
  const setup = useMemo(() => {
    if (!gltf) return null;
    const scene = skeletonClone(gltf.scene) as THREE.Group;
    const mats: THREE.MeshStandardMaterial[] = [];
    scene.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.frustumCulled = false;
        const m = ((o as THREE.Mesh).material as THREE.MeshStandardMaterial).clone();
        m.transparent = true;
        (o as THREE.Mesh).material = m;
        mats.push(m);
      }
    });
    // skinned bind-pose bbox lies; model is 11.14 units tall, feet at 0
    const scale = 3.0 / 11.14;
    const mixer = new THREE.AnimationMixer(scene);
    const actions: Record<string, THREE.AnimationAction> = {};
    for (const clip of gltf.animations) {
      const a = mixer.clipAction(clip);
      a.play();
      a.paused = true;
      a.setEffectiveWeight(0);
      actions[clip.name] = a;
    }
    return { scene, mats, mixer, actions, scale, minY: 0 };
  }, [gltf]);
  const ctl = useRef({ yaw: Math.PI, prevP: 0, walkPhase: 0, mouseX: 0, keys: new Set<string>(), ox: 0, vx: 0, dir: 1, prevX: 0, prevZ: 1, speedSm: 0 });
  useEffect(() => {
    const onMouse = (e: MouseEvent) => { ctl.current.mouseX = (e.clientX / Math.max(window.innerWidth,1)) * 2 - 1; };
    const onTouch = (e: TouchEvent) => { if (e.touches[0]) ctl.current.mouseX = (e.touches[0].clientX / Math.max(window.innerWidth,1)) * 2 - 1; };
    const down = (e: KeyboardEvent) => { const k = e.key.toLowerCase(); if (["arrowup","arrowdown","arrowleft","arrowright","w","a","s","d"].includes(k)) { ctl.current.keys.add(k); if (k.startsWith("arrow")) e.preventDefault(); } };
    const up = (e: KeyboardEvent) => ctl.current.keys.delete(e.key.toLowerCase());
    window.addEventListener("mousemove", onMouse);
    window.addEventListener("touchmove", onTouch, { passive: true });
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("mousemove", onMouse); window.removeEventListener("touchmove", onTouch); window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, []);
  useFrame((_, delta) => {
    const p = scrollStore.progress;
    if (!root.current || !setup) return;
    root.current.visible = p < 0.202;
    if (!root.current.visible) { ctl.current.prevP = p; return; }
    const c = ctl.current;
    const dt = Math.min(delta, 0.05);
    /* Genuine walking: ←/→ strafe with acceleration + ease-out, and he
       turns toward the strafe side before stepping. ↑/↓ don't offset
       him locally any more — they drive the journey scroll itself
       (Experience drive loop), so holding ↑ walks him AND the camera
       continuously into the palace, ↓ turns him around and walks back. */
    const strafe = (c.keys.has("arrowright") || c.keys.has("d") ? 1 : 0)
      - (c.keys.has("arrowleft") || c.keys.has("a") ? 1 : 0);
    const targetVx = strafe * 3.4;
    c.vx += (targetVx - c.vx) * (1 - Math.exp(-(strafe !== 0 ? 5 : 7) * dt));
    if (Math.abs(c.vx) < 0.01 && strafe === 0) c.vx = 0;
    c.ox = THREE.MathUtils.clamp(c.ox + c.vx * dt, -2.3, 2.3); // road width bound
    if (Math.abs(c.ox) >= 2.3) c.vx = 0;
    let i = 0;
    while (i < WALK_KEYS.length - 2 && p > WALK_KEYS[i + 1][0]) i++;
    const [p0, z0] = WALK_KEYS[i];
    const [p1, z1] = WALK_KEYS[i + 1];
    const t = THREE.MathUtils.clamp((p - p0) / (p1 - p0), 0, 1);
    const z = THREE.MathUtils.clamp(THREE.MathUtils.lerp(z0, z1, t), -34.6, 8);
    root.current.position.set(c.ox, 0.12, z);
    // actual ground speed from real displacement — legs match the ground
    const groundDist = Math.hypot(c.ox - c.prevX, z - c.prevZ);
    c.prevX = c.ox; c.prevZ = z;
    const groundSpeed = dt > 0 ? groundDist / dt : 0;
    c.speedSm += (groundSpeed - c.speedSm) * (1 - Math.exp(-8 * dt));
    // direction: forward = face palace, back = turn and walk to camera
    const dp = p - c.prevP; c.prevP = p;
    const keyFwd = c.keys.has("arrowup") || c.keys.has("w");
    const keyBack = c.keys.has("arrowdown") || c.keys.has("s");
    if (keyFwd) c.dir = 1;
    else if (keyBack) c.dir = -1;
    else if (dp > 0.00004) c.dir = 1;
    else if (dp < -0.00004) c.dir = -1;
    const baseYaw = c.dir > 0 ? Math.PI : 0;
    // strafe turns him toward that side; mouse gives a look offset
    const targetYaw = baseYaw
      + (strafe !== 0 ? -strafe * (c.dir > 0 ? 1 : -1) * 0.85 : (c.dir > 0 ? -c.mouseX : c.mouseX) * 0.45);
    let dy = targetYaw - c.yaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    // turn first: turning speed capped like a real person pivoting
    const maxTurn = 3.6 * dt;
    c.yaw += THREE.MathUtils.clamp(dy * (1 - Math.exp(-7 * dt)), -maxTurn, maxTurn);
    root.current.rotation.y = c.yaw;
    const { actions, mixer, mats } = setup;
    const doorW = smooth01((p - 0.175) / 0.012) * (c.dir > 0 ? 1 : 0);
    /* Walk cycle synced to ground distance: one full clip cycle per
       ~2.6 world units travelled, blended with idle when standing. */
    const walkW = THREE.MathUtils.clamp(c.speedSm / 2.2, 0, 1) * (1 - doorW);
    if (actions.walk) {
      const d = actions.walk.getClip().duration;
      c.walkPhase += (groundDist / 2.6) * d;
      actions.walk.setEffectiveWeight(Math.max(walkW, doorW > 0 ? 0 : 0));
      actions.walk.time = c.walkPhase % d;
    }
    if (actions.open_door) {
      actions.open_door.setEffectiveWeight(doorW);
      const d = actions.open_door.getClip().duration;
      actions.open_door.time =
        THREE.MathUtils.clamp((p - 0.175) / 0.027, 0, 1) * d * 0.92;
    }
    if (actions.idle) {
      actions.idle.setEffectiveWeight(Math.max(0, 1 - walkW - doorW));
      actions.idle.time = (performance.now() / 1000) % actions.idle.getClip().duration;
    }
    mixer.update(0);
    const fade = 1 - smooth01((p - 0.195) / 0.007);
    for (const m of mats) m.opacity = fade;
  });
  if (!setup) return null;
  return (
    <group ref={root} position={[0, 0.12, 1]} rotation={[0, Math.PI, 0]}>
      <group scale={setup.scale} position={[0, -setup.minY * setup.scale, 0]}>
        <primitive object={setup.scene} />
      </group>
    </group>
  );
}

export default function Scene({ mobile, lite = false }: { mobile: boolean; lite?: boolean }) {
  /* Every group sits behind its own error + suspense boundary, so one
     missing model skips just that piece. Later scenes (hall, night,
     finale) only mount — and therefore only download — once the
     visitor scrolls toward them, so the hero loads fast. */
  const [stage, setStage] = useState(0);
  useFrame(() => {
    const p = scrollStore.progress;
    // Mount each heavy stage only shortly before it is reached, so the
    // hero/road never compete with hall/night/finale downloads + parse.
    const next = p > 0.8 ? 4 : p > 0.72 ? 3 : p > 0.14 ? 2 : p > 0.02 ? 1 : 0;
    if (next > stage) setStage(next);
  });
  return (
    <>
      <fog attach="fog" args={["#c8d6da", 52, 165]} />
      <Rig mobile={mobile} lite={lite} />
      <StageGate max={0.225}><Group label="day-sky"><DaySky /></Group></StageGate>
      <StageGate max={0.225}>
        <Group label="landscape"><Landscape mobile={mobile} lite={lite} /></Group>
        <Group label="castle-palace"><CastlePalace mobile={mobile} /></Group>
        <Group label="billboard"><Billboard mobile={mobile} /></Group>
        <Group label="floating-note"><FloatingNote mobile={mobile} /></Group>
      </StageGate>
      <StageGate max={0.3}><Group label="entrance-facade"><EntranceFacade /></Group></StageGate>
      <StageGate max={0.21}><Group label="walker"><Walker /></Group></StageGate>
      <StageGate max={0.225}><Group label="petals"><Petals mobile={mobile} lite={lite} /></Group></StageGate>
      {stage >= 1 && (
        <StageGate max={0.225}>
          <Group label="meadow-ground"><MeadowGround mobile={mobile} /></Group>
          <Group label="meadow"><MeadowExtras mobile={mobile} lite={lite} /></Group>
          <StageGate max={0.095}><Group label="benches"><Benches /></Group></StageGate>
        </StageGate>
      )}
      {stage >= 2 && <Group label="hall"><Hall mobile={mobile} lite={lite} /></Group>}
      {stage >= 3 && <StageGate max={0.92}><Group label="night-sky"><NightSky mobile={mobile} lite={lite} /></Group></StageGate>}
      {stage >= 4 && (
        <>
          <Group label="clouds"><Clouds mobile={mobile} lite={lite} /></Group>
          <Group label="airplane"><Airplane /></Group>
          <Group label="birds"><Birds /></Group>
        </>
      )}
    </>
  );
}

/* Hero essentials only — every other model loads on scroll. */
useGLTF.preload("/models/black-castle.glb");
useGLTF.preload("/models/sakura-tree.glb");
useGLTF.preload("/models/stepping-stones.glb");
