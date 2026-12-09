"use client";

import { Suspense, useMemo, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF, useTexture } from "@react-three/drei";
import SafeBoundary from "./ErrorBoundary";
import { scrollStore } from "@/lib/store";
import { favourites } from "@/lib/data";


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
  [0.0, [0, 5.6, 27], [0, 4.4, -26]], // hero hillside
  [0.13, [0, 5.6, 2], [0, 4.2, -36]], // approaching the chapel
  [0.25, [0, 4.4, -38], [0, 4.2, -80]], // through the ruin, toward the hall
  [0.37, [0, 5.6, -64], [0, 5.4, -102]], // inside the hall — selected work
  [0.5, [-2.6, 5.4, -80], [0.6, 5.6, -104]], // poster wall pan →
  [0.61, [2.6, 5.4, -80], [-0.6, 5.6, -104]], // ← poster wall pan
  [0.72, [0, 12.5, -90], [4, 34, -160]], // rising to the night sky
  [0.84, [0, 14, -138], [0, 11, -196]], // sunset clouds
  [0.93, [3, 12.8, -162], [0, 12, -200]], // plane approach
  [1.0, [3.5, 12.4, -172], [0, 12, -202]], // finale
];

const SKY: [number, string, number][] = [
  // [progress, sky/fog colour, environment intensity]
  [0.0, "#b9cdd8", 0.55],
  [0.2, "#c3cfd2", 0.5],
  [0.37, "#4a3a2c", 0.22],
  [0.61, "#3a2f26", 0.18],
  [0.63, "#050a18", 0.06],
  [0.72, "#070d1a", 0.05],
  [0.84, "#e8a37c", 0.32],
  [1.0, "#f2b183", 0.38],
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
  c.width = 512;
  c.height = 320;
  const ctx = c.getContext("2d")!;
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
  c.width = 256;
  c.height = 320;
  const ctx = c.getContext("2d")!;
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

function Landscape() {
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
      tex.anisotropy = 8;
    }
    grassMap.colorSpace = THREE.SRGBColorSpace;
    hillGrassMap.colorSpace = THREE.SRGBColorSpace;
  }, [grassMap, grassNormal, hillGrassMap]);
  const sakura = useSafeGLTF("/models/sakura-tree.glb");
  const stones = useSafeGLTF("/models/stepping-stones.glb");
  const stonePath = useMemo(() => {
    if (!stones) return [];
    const rand = seeded(77);
    return Array.from({ length: 20 }, (_, i) => {
      const clone = stones.scene.clone(true);
      clone.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) o.receiveShadow = true;
      });
      return {
        clone,
        pos: [(rand() - 0.5) * 0.5, 0.015, 19 - i * 2.65] as [number, number, number],
        rot: Math.PI / 2 + (rand() - 0.5) * 0.14,
      };
    });
  }, [stones]);
  const trees = useMemo(() => {
    const rand = seeded(42);
    const list: { pos: [number, number, number]; scale: number; rot: number }[] = [];
    // side/front framing only — owner asked for no trees behind the house,
    // so nothing at or beyond the church line (z=-36), clean sky/castle backdrop
    const spots: [number, number][] = [
      [-8.5, -2], [9, -6], [-11, -11], [12, -15],
      [-13.5, -19], [14.5, -22], [-16, -26], [17, -28],
    ];
    for (const [x, z] of spots) {
      list.push({
        pos: [x + (rand() - 0.5) * 3, -0.35, z + (rand() - 0.5) * 3],
        scale: 1.5 + rand() * 1.1,
        rot: rand() * Math.PI * 2,
      });
    }
    return list;
  }, []);

  const treeClones = useMemo(
    () =>
      !sakura
        ? []
        : trees.map((t, i) => {
        /* ALL trees are the user's Sakura Tree 01 (CC BY 4.0 by Jogoss) —
           no other tree model in the scene. Slight tint/scale variation only. */
        const clone = sakura.scene.clone(true);
        const rand = seeded(1000 + i);
        clone.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) {
            o.castShadow = true;
            o.receiveShadow = true;
            const src = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
            if (src && src.name === "Sakura_Mat") {
              const mat = src.clone();
              // foliage texture is sparse (~15% coverage): a high alphaTest
              // erased the canopy, leaving bare twigs. Keep almost all of it.
              mat.alphaTest = 0.08;
              mat.transparent = false;
              mat.side = THREE.DoubleSide;
              // near-white tint so the pink map is not multiplied dark,
              // plus a soft pink emissive so blossom reads in any light
              mat.color.setHSL(0.95 + rand() * 0.03, 0.3, 0.94);
              mat.emissive = new THREE.Color("#f2a0bc");
              mat.emissiveIntensity = 0.32;
              if (src.map) mat.emissiveMap = src.map;
              (o as THREE.Mesh).material = mat;
            }
          }
        });
        return {
          ...t,
          clone,
          // sakura model is 0.42 m tall
          scale: t.scale * 8.6,
          pos: [t.pos[0], -0.05, t.pos[2]] as [number, number, number],
          };
        }),
    [sakura, trees]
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
      {/* dirt strip + slate stepping stones (CC BY by Oyugi Mark) to the chapel */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, -7]} receiveShadow>
        <planeGeometry args={[1.9, 54]} />
        <meshStandardMaterial color="#8a7a5c" roughness={1} />
      </mesh>
      {stonePath.map((st, i) => (
        <group key={i} position={st.pos} rotation={[0, st.rot, 0]}>
          <primitive object={st.clone} position={[-1.34, 0, 0.04]} scale={[0.55, 3, 0.85]} />
        </group>
      ))}
      {/* all trees: user's Sakura Tree 01 */}
      {treeClones.map((t, i) => (
        <primitive
          key={i}
          object={t.clone}
          position={t.pos}
          scale={t.scale}
          rotation={[0, t.rot, 0]}
        />
      ))}
      {/* soft low-poly blossom clusters over each canopy — the model's own
          foliage texture is very sparse, these make the pink read clearly */}
      <instancedMesh
        ref={(mesh) => {
          if (!mesh) return;
          const m = new THREE.Matrix4();
          const q = new THREE.Quaternion();
          const col = new THREE.Color();
          let idx = 0;
          treeClones.forEach((t, ti) => {
            const rand = seeded(5000 + ti);
            const h = 0.42 * t.scale; // model height in world units
            for (let k = 0; k < 6; k++) {
              const r = 0.9 + rand() * 1.15;
              const a = rand() * Math.PI * 2;
              const spread = (k === 0 ? 0 : 0.55 + rand() * 1.15) * (t.scale / 16);
              m.compose(
                new THREE.Vector3(
                  t.pos[0] + Math.cos(a) * spread,
                  h * (0.66 + rand() * 0.3),
                  t.pos[2] + Math.sin(a) * spread
                ),
                q.setFromEuler(new THREE.Euler(rand() * 3, rand() * 3, rand() * 3)),
                new THREE.Vector3(r, r * 0.72, r)
              );
              mesh.setMatrixAt(idx, m);
              col.setHSL(0.94 + rand() * 0.04, 0.55 + rand() * 0.2, 0.76 + rand() * 0.1);
              mesh.setColorAt(idx, col);
              idx++;
            }
          });
          mesh.instanceMatrix.needsUpdate = true;
          if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        }}
        args={[undefined, undefined, Math.max(treeClones.length * 6, 1)]}
        castShadow
      >
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial flatShading roughness={0.95} color="#f6b8cd" emissive="#e88cae" emissiveIntensity={0.14} />
      </instancedMesh>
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
          if (mat) { mat.alphaTest = 0.32; mat.transparent = false; mat.side = THREE.DoubleSide; }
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
  /* User's grass chunks (CC Attribution by 3dhdscan) AS the ground cover:
     every sub-mesh of the pack — including its textured ground meshes —
     is instanced in a dense jittered grid from the foreground to the
     chapel, so the grass itself reads as the floor. One InstancedMesh
     per sub-mesh = 6 draw calls total. */
  const grassModel = useSafeGLTF("/models/grass-chunks.glb");
  const grassGround = useMemo(() => {
    if (!grassModel)
      return {
        parts: [] as { geo: THREE.BufferGeometry; mat: THREE.Material }[],
        spots: [] as { pos: [number, number, number]; scale: number; rot: number }[],
      };
    const parts: { geo: THREE.BufferGeometry; mat: THREE.Material }[] = [];
    grassModel.scene.updateWorldMatrix(true, true);
    grassModel.scene.traverse((o) => {
      // skip the pack's ground planes — instanced, they became floating
      // shards across the camera path; the grass texture is the floor
      if ((o as THREE.Mesh).isMesh && !/ground/i.test(o.name)) {
        const geo = (o as THREE.Mesh).geometry.clone();
        geo.applyMatrix4(o.matrixWorld);
        geo.translate(-1.58, 0.1, -0.72); // centre the two-cluster pack
        const src = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
        const mat = src.clone();
        mat.roughness = 1;
        mat.alphaTest = 0.14; // sparse blade texture: high cut = shards
        mat.transparent = false;
        mat.side = THREE.DoubleSide;
        mat.color.set("#a8d47e");
        parts.push({ geo, mat });
      }
    });
    const rand = seeded(123);
    const spots: { pos: [number, number, number]; scale: number; rot: number }[] = [];
    const stepX = mobile ? 13 : 8.6;
    const stepZ = mobile ? 10 : 6.6;
    for (let x = -27; x <= 27; x += stepX) {
      for (let z = 13; z >= -46; z -= stepZ) {
        const jx = x + (rand() - 0.5) * 2.2;
        if (Math.abs(jx) < 6.2) continue; // wide clear lane: no foreground shards in What-I-do
        spots.push({
          pos: [jx, -0.06, z + (rand() - 0.5) * 1.8],
          scale: (mobile ? 2.1 : 2.5) + rand() * 0.5,
          rot: rand() * Math.PI * 2,
        });
      }
    }
    return { parts, spots };
  }, [grassModel, mobile]);

  /* User's standing grass tufts (CC Attribution by Cosmic_dust),
     optimised 8 MB -> 154 KB, instanced densely over the ground. */
  const tuftModel = useSafeGLTF("/models/grass-tufts.glb");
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
    const n = mobile ? 18 : 52;
    for (let i = 0; i < n; i++) {
      const side = rand() > 0.5 ? 1 : -1;
      // denser near path edges, sparser far out
      const x = side * (4.6 + Math.pow(rand(), 1.6) * 21);
      spots.push({
        pos: [x, -0.03, 13 - rand() * 58],
        scale: 0.75 + rand() * 0.85,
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

  const setGrassGround = (mesh: THREE.InstancedMesh | null) => {
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    grassGround.spots.forEach((g, i) => {
      e.set(0, g.rot, 0);
      q.setFromEuler(e);
      m.compose(
        new THREE.Vector3(...g.pos),
        q,
        new THREE.Vector3(g.scale, g.scale * 0.8, g.scale)
      );
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };

  /* Real rocks (CC Attribution by JonhGillessen): each rock in the pack
     becomes a reusable, recentred geometry with the pack's PBR material. */
  const rockPack = useSafeGLTF("/models/rocks.glb");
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
      spots.push({ x: (i % 2 ? 1 : -1) * (5.2 + rand() * 2.2), z: 8 - rand() * 40, width: 0.4 + rand() * 0.55 });
    for (let i = 0; i < 4; i++)
      spots.push({ x: (i % 2 ? 1 : -1) * (4.5 + rand() * 5), z: -30 - rand() * 11, width: 0.6 + rand() * 0.8 });
    for (const [x, z] of [[-9, 10], [10, 6], [-14, -2], [15, -8], [-8, -14], [9, -18]])
      spots.push({ x: x + (rand() - 0.5) * 3, z: z + (rand() - 0.5) * 3, width: 0.5 + rand() * 0.6 });
    for (let i = 0; i < 4; i++)
      spots.push({ x: (i % 2 ? 1 : -1) * (4 + rand() * 6), z: 12 + rand() * 6, width: 0.6 + rand() * 0.7 });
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
    if (gateRef.current) gateRef.current.visible = scrollStore.progress < 0.19;
  });
  return (
    <group ref={gateRef}>
      {/* pines scattered individually at sides/back, sakura stays main */}
      {pineClones.map((t, i) => (
        <primitive key={i} object={t.clone} position={t.pos} scale={t.scale} rotation={[0, t.rot, 0]} />
      ))}
      {/* user's grass chunks tiled as the ground cover (instanced) */}
      {grassGround.parts.map((part, i) => (
        <instancedMesh
          key={i}
          ref={setGrassGround}
          args={[part.geo, part.mat, grassGround.spots.length]}
          receiveShadow
        />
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

function MeadowExtras({ mobile }: { mobile: boolean }) {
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
    const flowers = Array.from({ length: mobile ? 8 : 18 }, (_, i) => {
      const side = rand() > 0.5 ? 1 : -1;
      const useFlower = i % 2 === 0;
      const model = useFlower ? flower : plant;
      if (!model) return null;
      return {
        clone: prep(model.scene),
        pos: [side * (4.8 + Math.pow(rand(), 1.5) * 17), 0, 10 - rand() * 52] as [number, number, number],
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
    const lamps = !lamp ? [] : Array.from({ length: 6 }, (_, i) => ({
      clone: prep(lamp.scene),
      pos: [(i % 2 ? 1 : -1) * 5.4, 0, 6 - i * 7.5] as [number, number, number],
      light: i === 2 || i === 4,
    }));
    return { flowers, palms, lamps };
  }, [flower, plant, palm, lamp, mobile]);
  const gateRef = useRef<THREE.Group>(null!);
  useFrame(() => {
    if (gateRef.current) gateRef.current.visible = scrollStore.progress < 0.19;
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
          <primitive object={l.clone} position={[1.1, 1.05, -0.77]} scale={55} />
          <mesh position={[0, 3.55, 0]}>
            <sphereGeometry args={[0.17, 14, 12]} />
            <meshStandardMaterial color="#ffe3b0" emissive="#ffb45e" emissiveIntensity={3.2} />
          </mesh>
          {l.light && (
            <pointLight position={[0, 3.55, 0]} intensity={26} distance={17} decay={1.9} color="#ffc27d" />
          )}
        </group>
      ))}
    </group>
  );
}

function Petals({ mobile }: { mobile: boolean }) {
  const ref = useRef<THREE.Points>(null!);
  const count = mobile ? 45 : 140;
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
function Chapel() {
  /* User's "Small church" (CC Attribution by mthirshath), optimised
     10.3 MB -> 435 KB. Door faces the stepping-stone path / camera. */
  const chapel = useSafeGLTF("/models/small-church.glb");
  const scene = useMemo(() => {
    if (!chapel) return null;
    const clone = chapel.scene.clone(true);
    clone.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    return clone;
  }, [chapel]);
  // model bbox ~2.0 x 3.2 x 1.8 m, centred x=-0.06; scale to ~11 m tall
  if (!scene) return null;
  return <primitive object={scene} position={[0.2, 0, -36]} scale={3.4} />;
}

function Castle() {
  /* User's "Low Poly Black Castle" (CC Attribution by Bl4ckGh0st),
     optimised 14.3 MB -> 224 KB. Castle on a hill, kept small/far so the hero stays readable. */
  const castle = useSafeGLTF("/models/black-castle.glb");
  const scene = useMemo(() => {
    if (!castle) return null;
    const clone = castle.scene.clone(true);
    clone.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    return clone;
  }, [castle]);
  // model bbox 5 x 2 x 5 m centred at origin
  return (
    <group position={[31, 3.2, -120]} rotation={[0, -0.35, 0]}>
      {/* hill mound under the castle */}
      <mesh position={[0, -6.5, 0]} scale={[1, 0.32, 1]} receiveShadow>
        <sphereGeometry args={[24, 20, 14]} />
        <meshStandardMaterial color="#5d8448" roughness={1} />
      </mesh>
      {scene && <primitive object={scene} scale={4.0} />}
    </group>
  );
}

function Billboard() {
  const tex = useMemo(makeBillboardTexture, []);
  return (
    <group position={[5.1, 0, -14]} rotation={[0, -0.4, 0]} scale={0.82}>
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
        { pos: [-4.8, 0, 3], rot: 0.55 },
        { pos: [5.4, 0, -17], rot: -0.45 },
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
          <primitive object={b.clone} position={[-3.71, 0.03, 0.11]} scale={1.15} />
        </group>
      ))}
    </>
  );
}

function FloatingNote() {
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
    ref.current.position.y = 3.5 + Math.sin(t * 0.8) * 0.26;
    ref.current.rotation.set(
      Math.sin(t * 0.5) * 0.16,
      0.5 + Math.sin(t * 0.34) * 0.4,
      Math.sin(t * 0.62) * 0.12
    );
  });
  return (
    <group ref={ref} position={[-2.7, 3.5, 8]} scale={1.18}>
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
function Hall({ mobile }: { mobile: boolean }) {
  const hallGroup = useRef<THREE.Group>(null!);
  /* Real TMDB poster images (w342, via CineOrbit) in the lightboxes */
  const posterTextures = useSafeTextures(favourites.map((f) => f.poster));
  useMemo(() => {
    if (!posterTextures) return;
    for (const tex of posterTextures) {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
    }
  }, [posterTextures]);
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
      tex.anisotropy = 8;
    }
    woodMap.colorSpace = THREE.SRGBColorSpace;
  }, [woodMap, woodNormal]);
  /* Real historic pillars (CC Attribution by PionX) as hall columns. */
  const pillar = useSafeGLTF("/models/historic-pillar.glb");
  /* Hall desk + chair: Old table by EricKos + Mosswood chair by
     iGauravRajput (CC BY 4.0), optimised 2.95MB->69KB, 5.28MB->355KB */
  const deskModel = useSafeGLTF("/models/old-table.glb");
  const chairModel = useSafeGLTF("/models/mosswood-chair.glb");
  const deskScene = useMemo(() => {
    if (!deskModel) return null;
    const clone = deskModel.scene.clone(true);
    clone.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return clone;
  }, [deskModel]);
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
        : [0, 1].map(() => {
        const clone = chairModel.scene.clone(true);
        clone.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        return clone;
      }),
    [chairModel]
  );
  const lantern = useSafeGLTF("/models/metal-lantern.glb");
  const columns = [-11, 11];
  const rows = [-62, -72, -82, -92, -100];
  const pillarClones = useMemo(
    () =>
      !pillar
        ? []
        : columns.flatMap((x) =>
        rows.map((z) => {
          const clone = pillar.scene.clone(true);
          clone.traverse((o) => {
            if ((o as THREE.Mesh).isMesh) {
              o.castShadow = true;
              o.receiveShadow = true;
            }
          });
          return { x, z, clone };
        })
      ),
    [pillar]
  );
  const lanternRefs = useRef<(THREE.Group | null)[]>([]);
  const lanternClones = useMemo(
    () =>
      [-62, -72, -82, -92].map((z) => {
        if (!lantern) return { z, clone: null };
        const clone = lantern.scene.clone(true);
        clone.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) {
            const mat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
            if (mat && "emissive" in mat) {
              mat.emissive = new THREE.Color("#ff9a3c");
              mat.emissiveIntensity = 0.14;
            }
          }
        });
        return { z, clone };
      }),
    [lantern]
  );
  useFrame((state) => {
    // hide the hall (brown exterior block) from hero/outside views;
    // reveal as the camera flies through the church toward it
    if (hallGroup.current)
      hallGroup.current.visible = scrollStore.progress > 0.17 && scrollStore.progress < 0.64;
    const t = state.clock.elapsedTime;
    lanternRefs.current.forEach((g, i) => {
      if (!g) return;
      g.rotation.x = Math.sin(t * 0.7 + i * 1.7) * 0.045;
      g.rotation.z = Math.cos(t * 0.58 + i * 2.3) * 0.04;
    });
  });
  return (
    <group ref={hallGroup}>
      {/* wooden floor — real plank texture */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, -80]} receiveShadow>
        <planeGeometry args={[34, 50]} />
        <meshStandardMaterial
          map={woodMap ?? undefined}
          normalMap={woodNormal ?? undefined}
          normalScale={new THREE.Vector2(0.6, 0.6)}
          color="#e6cdb0"
          roughness={0.82}
        />
      </mesh>
      {/* side walls */}
      {[-16, 16].map((x) => (
        <mesh key={x} position={[x, 6, -80]} receiveShadow>
          <boxGeometry args={[0.6, 12, 50]} />
          <meshStandardMaterial color="#6e5840" roughness={1} />
        </mesh>
      ))}
      {/* back wall (poster wall) */}
      <mesh position={[0, 6, -105]} receiveShadow>
        <boxGeometry args={[34, 12, 0.6]} />
        <meshStandardMaterial color="#5d4932" roughness={1} />
      </mesh>
      {/* entrance wall with arch opening faked by two segments + lintel */}
      <mesh position={[-10.5, 6, -55]}>
        <boxGeometry args={[13, 12, 0.6]} />
        <meshStandardMaterial color="#6e5840" roughness={1} />
      </mesh>
      <mesh position={[10.5, 6, -55]}>
        <boxGeometry args={[13, 12, 0.6]} />
        <meshStandardMaterial color="#6e5840" roughness={1} />
      </mesh>
      <mesh position={[0, 10.4, -55]}>
        <boxGeometry args={[8, 3.2, 0.6]} />
        <meshStandardMaterial color="#6e5840" roughness={1} />
      </mesh>
      {/* gable facade facing the hillside (front-side only, invisible inside) */}
      <mesh position={[0, 0, -54.6]}>
        <shapeGeometry
          args={[
            new THREE.Shape([
              new THREE.Vector2(-12.5, 11.9),
              new THREE.Vector2(12.5, 11.9),
              new THREE.Vector2(0, 14.4),
            ]),
          ]}
        />
        {/* green-grey so it reads as a distant hill from the hero, not a brown pyramid */}
        <meshStandardMaterial color="#66785a" roughness={1} side={THREE.FrontSide} />
      </mesh>
      {/* pitched roof — single-sided planes, visible from outside only */}
      {[-1, 1].map((side) => (
        <group key={side} position={[0, 16.6, -67]} rotation={[0, 0, side * 0.27]}>
          <mesh position={[side * 8.4, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[17.5, 24]} />
            <meshStandardMaterial color="#7a4a34" roughness={1} side={THREE.FrontSide} />
          </mesh>
        </group>
      ))}
      {/* historic stone pillars (real model, 5.86 m tall → scaled to hall) */}
      {pillarClones.map((p, i) => (
        <group key={i} position={[p.x, 0, p.z]}>
          <mesh position={[0, 0.3, 0]} receiveShadow>
            <boxGeometry args={[2.6, 0.6, 2.6]} />
            <meshStandardMaterial color="#5d4c38" roughness={1} />
          </mesh>
          <primitive
            object={p.clone}
            position={[0, 0.55, 0]}
            scale={[0.88, 1.8, 0.88]}
          />
        </group>
      ))}
      {/* roof beams (open roof for the night-sky rise) */}
      {rows.map((z) => (
        <mesh key={z} position={[0, 11.6, z]}>
          <boxGeometry args={[33, 0.55, 0.8]} />
          <meshStandardMaterial color="#543d26" roughness={1} />
        </mesh>
      ))}
      {/* metal hanging lanterns (real model) on chains, gentle sway;
          point lights on two of them only, for performance */}
      {lanternClones.map((l, i) => (
        <group
          key={l.z}
          position={[0, 11.6, l.z]}
          ref={(el) => {
            lanternRefs.current[i] = el;
          }}
        >
          <mesh position={[0, -1.3, 0]}>
            <cylinderGeometry args={[0.035, 0.035, 2.6, 6]} />
            <meshStandardMaterial color="#2c2118" roughness={0.8} metalness={0.4} />
          </mesh>
          {l.clone && <primitive object={l.clone} position={[0, -3.85, 0]} scale={1.15} />}
          <mesh position={[0, -3.85, 0]}>
            <sphereGeometry args={[0.3, 18, 14]} />
            <meshStandardMaterial
              color="#ffd9a0"
              emissive="#ffb45e"
              emissiveIntensity={2.6}
            />
          </mesh>
          {(i === 1 || i === 3) && (
            <pointLight
              position={[0, -3.9, 0]}
              intensity={55}
              distance={34}
              decay={1.9}
              color="#ffc27d"
            />
          )}
        </group>
      ))}
      {/* desk + chairs at the side of the hall */}
      {deskScene && (
        <group position={[-8.5, 0, -76]} rotation={[0, 0.5, 0]}>
          <primitive object={deskScene} scale={0.035} />
        </group>
      )}
      {chairScenes[0] && (
        <group position={[-6.2, 0, -74.2]} rotation={[0, -2.2, 0]} scale={2.1}>
          <primitive object={chairScenes[0]} position={[0, 0.476, 0]} />
        </group>
      )}
      {chairScenes[1] && (
        <group position={[8.8, 0, -88]} rotation={[0, 2.6, 0]} scale={2.1}>
          <primitive object={chairScenes[1]} position={[0, 0.476, 0]} />
        </group>
      )}
      {/* victorian bookshelves against hall side walls */}
      {shelfScenes[0] && (
        <group position={[14.6, 0, -70]} rotation={[0, -Math.PI / 2, 0]} scale={3.2}>
          <primitive object={shelfScenes[0]} />
        </group>
      )}
      {shelfScenes[1] && (
        <group position={[-14.6, 0, -94]} rotation={[0, Math.PI / 2, 0]} scale={3.2}>
          <primitive object={shelfScenes[1]} />
        </group>
      )}
      {/* poster lightboxes on the back wall */}
      {favourites.map((f, i) => {
        const cols = mobile ? 3 : 5;
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = mobile ? -4.6 + col * 4.6 : -11.6 + col * 5.8;
        const y = mobile ? 9.4 - row * 4.35 : row === 0 ? 7.6 : 3.6;
        const pw = mobile ? 3.5 : 3.1;
        const ph = mobile ? 4.9 : 4.35;
        return (
          <group key={f.title} position={[x, y, -104.55]}>
            <mesh>
              <boxGeometry args={[pw, ph, 0.18]} />
              <meshStandardMaterial color="#241a10" roughness={0.7} />
            </mesh>
            <mesh position={[0, 0.22, 0.12]}>
              <planeGeometry args={[pw - 0.4, ph - 0.63]} />
              <meshBasicMaterial
                map={posterTextures?.[i] ?? undefined}
                color={posterTextures?.[i] ? "#ffffff" : "#3a2c1e"}
                toneMapped={false}
              />
            </mesh>
            {/* title label under the poster */}
            <mesh position={[0, -ph / 2 + 0.28, 0.12]}>
              <planeGeometry args={[pw - 0.4, 0.34]} />
              <meshBasicMaterial map={labelTextures[i]} />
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
function NightSky({ mobile }: { mobile: boolean }) {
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
  const count = mobile ? 190 : 480;
  const positions = useMemo(() => {
    const rand = seeded(1234);
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = rand() * Math.PI * 2;
      const phi = rand() * Math.PI * 0.55;
      const r = 150;
      arr[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      arr[i * 3 + 1] = Math.cos(phi) * r * 0.7 + 8;
      arr[i * 3 + 2] = -110 - Math.abs(Math.sin(phi) * Math.sin(theta)) * r * 0.6;
    }
    return arr;
  }, [count]);

  useFrame(() => {
    const p = scrollStore.progress;
    const fade =
      THREE.MathUtils.clamp((p - 0.62) / 0.08, 0, 1) *
      THREE.MathUtils.clamp((0.8 - p) / 0.04, 0, 1);
    (stars.current.material as THREE.PointsMaterial).opacity = fade * 0.95;
    for (const m of skyMats.current) m.opacity = fade;
    for (const m of moonMats.current) m.opacity = fade;
  });

  const domeMat = useRef<THREE.MeshBasicMaterial>(null!);
  useFrame(() => {
    const p = scrollStore.progress;
    const fade =
      THREE.MathUtils.clamp((p - 0.6) / 0.07, 0, 1) *
      THREE.MathUtils.clamp((0.8 - p) / 0.04, 0, 1);
    if (domeMat.current) domeMat.current.opacity = fade;
  });
  return (
    <group>
      {/* forced dark night dome behind everything in this stage */}
      <mesh position={[0, 10, -150]} renderOrder={-12}>
        <sphereGeometry args={[260, 16, 12]} />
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
      {skyScene && <primitive object={skyScene} position={[0, 6, -150]} scale={0.82} />}
      {moonScene && (
        <group position={[0, 49, -205]} scale={1.65}>
          <primitive object={moonScene} position={[-0.1, -4.24, 2.92]} />
        </group>
      )}
      <points ref={stars}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          color="#e8ecff"
          size={1.15}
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
function Clouds({ mobile }: { mobile: boolean }) {
  const group = useRef<THREE.Group>(null!);
  const seaMat = useRef<THREE.MeshBasicMaterial>(null!);
  const skyMat = useRef<THREE.ShaderMaterial>(null!);
  const sunRef = useRef<THREE.Group>(null!);
  /* User's stylized Ghibli clouds (CC BY 4.0 by lavakongen),
     optimised 4.6 MB -> 202 KB. Single sculpted cloud cluster, cloned. */
  const cloudModel = useSafeGLTF("/models/stylized-clouds.glb");
  /* User's fireball sun (CC Attribution by DaBoRi), 2.4 MB -> 303 KB */
  const sunModel = useSafeGLTF("/models/fireball-sun.glb");
  /* User's pink sunset skybox (CC Attribution by skybox3dArchitect),
     optimised 1.24 MB -> 277 KB */
  const sunsetSky = useSafeGLTF("/models/sunset-skybox.glb");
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
  const sunScene = useMemo(() => {
    if (!sunModel) return null;
    const clone = sunModel.scene.clone(true);
    clone.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const src = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
        const mat = src.clone();
        mat.emissive = new THREE.Color("#ff8a3c");
        mat.emissiveIntensity = 1.15;
        if (src.map) mat.emissiveMap = src.map;
        mat.fog = false;
        (o as THREE.Mesh).material = mat;
      }
    });
    return clone;
  }, [sunModel]);
  const glowTex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const ctx = c.getContext("2d")!;
    const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 128);
    g.addColorStop(0, "rgba(255,214,160,0.95)");
    g.addColorStop(0.35, "rgba(255,160,90,0.45)");
    g.addColorStop(1, "rgba(255,130,80,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);
  const puffs = useMemo(() => {
    if (!cloudModel) return [];
    const rand = seeded(555);
    const n = mobile ? 5 : 9;
    const sunset = Array.from({ length: n }, (_, i) => ({
      x: (i % 2 ? 1 : -1) * (30 + rand() * 46),
      y: -11 + rand() * 5,
      z: -218 - rand() * 45,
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
            mat.emissiveIntensity = 0.18;
          } else {
            mat.color.set(p.warm > 0.5 ? "#f9c39a" : "#f6b8c1");
            mat.emissive = new THREE.Color("#e87f5f");
            mat.emissiveIntensity = 0.34;
          }
          (o as THREE.Mesh).material = mat;
        }
      });
      return { ...p, clone };
    });
  }, [cloudModel, mobile]);

  const rootRef = useRef<THREE.Group>(null!);
  useFrame((state) => {
    if (rootRef.current)
      rootRef.current.visible = scrollStore.progress > 0.79;
    group.current.position.x = Math.sin(state.clock.elapsedTime * 0.03) * 2.4;
    const p = scrollStore.progress;
    const sunset = THREE.MathUtils.clamp((p - 0.8) / 0.12, 0, 1);
    if (seaMat.current) seaMat.current.opacity = sunset * 0.92;
    if (skyMat.current) skyMat.current.uniforms.uOpacity.value = sunset * 0.35;
    for (const m of sunsetMats.current) m.opacity = sunset;
    if (sunRef.current) {
      sunRef.current.rotation.y = state.clock.elapsedTime * 0.05;
      const sc = 0.9 + sunset * 0.25;
      sunRef.current.scale.setScalar(sc);
    }
  });

  return (
    <group ref={rootRef}>
      {/* rich sunset gradient sky dome: peach -> pink -> purple */}
      <mesh position={[0, 10, -190]} renderOrder={-9}>
        <sphereGeometry args={[230, 20, 14]} />
        <shaderMaterial
          ref={skyMat}
          side={THREE.BackSide}
          transparent
          depthWrite={false}
          fog={false}
          uniforms={{ uOpacity: { value: 0 } }}
          vertexShader={`varying vec3 vPos; void main(){ vPos=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`}
          fragmentShader={`varying vec3 vPos; uniform float uOpacity;
            void main(){
              float h = clamp(normalize(vPos).y * 0.5 + 0.5, 0.0, 1.0);
              vec3 peach = vec3(0.99, 0.72, 0.47);
              vec3 pink  = vec3(0.96, 0.45, 0.58);
              vec3 purple= vec3(0.32, 0.22, 0.52);
              vec3 col = mix(peach, pink, smoothstep(0.32, 0.58, h));
              col = mix(col, purple, smoothstep(0.58, 0.92, h));
              gl_FragColor = vec4(col, uOpacity);
            }`}
        />
      </mesh>
      {/* pink sunset skybox (radius 250, lifted so beach sits below horizon) */}
      {sunsetScene && <primitive object={sunsetScene} position={[0, 55, -190]} scale={0.92} />}
      {/* single glowing fireball sun + halo */}
      <group position={[16, 31, -242]}>
        <sprite scale={[50, 50, 1]}>
          <spriteMaterial map={glowTex} transparent depthWrite={false} fog={false} />
        </sprite>
        <group ref={sunRef}>
          {sunScene && <primitive object={sunScene} scale={1.25} />}
        </group>
      </group>
      {/* cloud-sea plane covering the green ground strip at finale */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.2, -195]}>
        <planeGeometry args={[340, 170]} />
        <meshBasicMaterial
          ref={seaMat}
          color="#f4b183"
          transparent
          opacity={0}
          depthWrite={false}
          fog={false}
        />
      </mesh>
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
    group.current.position.y = 14.5 + Math.sin(t * 0.55) * 0.5;
    group.current.visible = scrollStore.progress > 0.79;
    group.current.position.x = 0.4 + Math.sin(t * 0.2) * 0.9;
    group.current.rotation.z = 0.13 + Math.sin(t * 0.45) * 0.035; // gentle bank
    group.current.rotation.y = -0.85 + Math.sin(t * 0.16) * 0.06;
  });

  return (
    <group ref={group} position={[0.4, 14.5, -206]}>
      {/* model bounds centred via offset (span 19.8, length 20.8, scaled 0.55) */}
      {plane && <primitive object={plane} position={[0, -1.5, 2.4]} scale={0.45} />}
      {/* soft contrails trailing the wings */}
      {[-2.6, 2.6].map((x) => (
        <mesh key={x} position={[x, -0.6, 8]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.1, 0.55, 12, 10, 1, true]} />
          <meshBasicMaterial
            color="#fff4e4"
            transparent
            opacity={0.32}
            depthWrite={false}
          />
        </mesh>
      ))}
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
    const clone = gltf.scene.clone(true);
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
      group.current.position.x =
        position[0] + Math.sin(state.clock.elapsedTime * 0.07) * drift;
    }
    group.current.visible =
      position[2] < -150
        ? scrollStore.progress > 0.79
        : scrollStore.progress < 0.3;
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
      {/* finale sunset flock near the airliner */}
      <BirdFlock position={[-16, 16, -206]} scale={2.4} drift={7} />
      <BirdFlock position={[18, 19, -218]} scale={1.9} drift={6} />
      {/* a few around the hero trees */}
      <BirdFlock position={[-15, 13.5, -34]} scale={1.15} drift={4} />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Camera rig + atmosphere                                             */
/* ------------------------------------------------------------------ */
function Rig({ mobile }: { mobile: boolean }) {
  const { camera, scene } = useThree();
  const smooth = useRef(0);
  const pos = useMemo(() => new THREE.Vector3(), []);
  const tgt = useMemo(() => new THREE.Vector3(), []);
  const sky = useMemo(() => new THREE.Color("#b9cdd8"), []);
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
    // gentle handheld sway
    const t = state.clock.elapsedTime;
    if (!reduced) {
      pos.y += Math.sin(t * 0.55) * 0.14;
      pos.x += Math.sin(t * 0.4) * 0.1;
    }
    camera.position.copy(pos);
    camera.lookAt(tgt);

    const env = sampleSky(p, sky);
    scene.background = sky;
    if (scene.fog) {
      (scene.fog as THREE.Fog).color.copy(sky);
      const fog = scene.fog as THREE.Fog;
      fog.near = THREE.MathUtils.lerp(78, 110, THREE.MathUtils.clamp((p - 0.7) / 0.2, 0, 1));
      fog.far = THREE.MathUtils.lerp(200, 300, THREE.MathUtils.clamp((p - 0.7) / 0.2, 0, 1));
    }
    scene.environmentIntensity = env;

    // sun: warm daylight → dim interior → moonlight → sunset glow
    const day = 1 - THREE.MathUtils.clamp((p - 0.3) / 0.15, 0, 1);
    const sunset = THREE.MathUtils.clamp((p - 0.78) / 0.12, 0, 1);
    const night =
      THREE.MathUtils.clamp((p - 0.6) / 0.07, 0, 1) *
      THREE.MathUtils.clamp((0.8 - p) / 0.04, 0, 1);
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
        castShadow
        shadow-mapSize={mobile ? [512, 512] : [1024, 1024]}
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

export default function Scene({ mobile }: { mobile: boolean }) {
  /* Every group sits behind its own error + suspense boundary, so one
     missing model skips just that piece. Later scenes (hall, night,
     finale) only mount — and therefore only download — once the
     visitor scrolls toward them, so the hero loads fast. */
  const [stage, setStage] = useState(0);
  useFrame(() => {
    const p = scrollStore.progress;
    const next = p > 0.6 ? 4 : p > 0.42 ? 3 : p > 0.16 ? 2 : p > 0.03 ? 1 : 0;
    if (next > stage) setStage(next);
  });
  return (
    <>
      <fog attach="fog" args={["#c8d6da", 52, 165]} />
      <Rig mobile={mobile} />
      <Group label="day-sky"><DaySky /></Group>
      <StageGate max={0.66}>
        <Group label="landscape"><Landscape /></Group>
        <Group label="church"><Chapel /></Group>
        <Group label="billboard"><Billboard /></Group>
        <Group label="floating-note"><FloatingNote /></Group>
      </StageGate>
      <StageGate max={0.28}><Group label="petals"><Petals mobile={mobile} /></Group></StageGate>
      {stage >= 1 && (
        <>
          <Group label="meadow-ground"><MeadowGround mobile={mobile} /></Group>
          <Group label="meadow"><MeadowExtras mobile={mobile} /></Group>
          <Group label="castle"><Castle /></Group>
          <Group label="benches"><Benches /></Group>
        </>
      )}
      {stage >= 2 && <Group label="hall"><Hall mobile={mobile} /></Group>}
      {stage >= 3 && <StageGate max={0.82}><Group label="night-sky"><NightSky mobile={mobile} /></Group></StageGate>}
      {stage >= 4 && (
        <>
          <Group label="clouds"><Clouds mobile={mobile} /></Group>
          <Group label="airplane"><Airplane /></Group>
          <Group label="birds"><Birds /></Group>
        </>
      )}
    </>
  );
}

/* Hero essentials only — every other model loads on scroll. */
useGLTF.preload("/models/small-church.glb");
useGLTF.preload("/models/sakura-tree.glb");
useGLTF.preload("/models/stepping-stones.glb");
