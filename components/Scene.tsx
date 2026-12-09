"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { Environment, useGLTF, useTexture } from "@react-three/drei";
import { scrollStore } from "@/lib/store";
import { favourites } from "@/lib/data";

/* ------------------------------------------------------------------ */
/* Camera journey keyframes: [progress, position, lookAt]              */
/* ------------------------------------------------------------------ */
const KEYS: [number, [number, number, number], [number, number, number]][] = [
  [0.0, [0, 5.6, 27], [0, 4.4, -26]], // hero hillside
  [0.13, [0, 4.6, 0], [0, 5.2, -36]], // approaching the chapel
  [0.25, [0, 4.4, -38], [0, 4.2, -80]], // through the ruin, toward the hall
  [0.37, [0, 4.2, -64], [0, 4.4, -102]], // inside the hall — selected work
  [0.5, [-8, 4.4, -84], [3, 4.6, -104]], // poster wall pan →
  [0.61, [8, 4.4, -84], [-3, 4.6, -104]], // ← poster wall pan
  [0.72, [0, 12.5, -90], [4, 34, -160]], // rising to the night sky
  [0.84, [0, 14, -138], [0, 11, -196]], // sunset clouds
  [0.93, [7, 13, -166], [0, 11, -198]], // plane approach
  [1.0, [11.5, 12, -180], [-3, 11, -199]], // finale
];

const SKY: [number, string, number][] = [
  // [progress, sky/fog colour, environment intensity]
  [0.0, "#b9cdd8", 0.55],
  [0.2, "#c3cfd2", 0.5],
  [0.37, "#4a3a2c", 0.22],
  [0.61, "#3a2f26", 0.18],
  [0.72, "#0d1526", 0.07],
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
function Landscape({ mobile }: { mobile: boolean }) {
  const tree = useGLTF("/models/cherry-tree.glb");
  const sakura = useGLTF("/models/sakura-tree.glb");
  const stones = useGLTF("/models/stepping-stones.glb");
  const stonePath = useMemo(() => {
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
    const spots: [number, number][] = [
      [-9, 10], [10, 6], [-14, -2], [15, -8], [-8, -14], [9, -18],
      [-17, -20], [18, -24], [-11, -28], [12, -32], [-20, -34], [21, -38],
      [-7, -46], [8, -48], [-15, -50], [16, -52], [-12, -52], [12, -52], [-19, -48], [19, -50], [-24, 2], [25, -14],
      [-26, -26], [27, -44],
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
      trees.map((t, i) => {
        /* Sakura (CC BY by Jogoss) as primary tree, CC0 cherry mixed in */
        const useSakura = i % 3 !== 2;
        const clone = (useSakura ? sakura.scene : tree.scene).clone(true);
        clone.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) {
            o.castShadow = true;
            o.receiveShadow = true;
            const mat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
            if (mat && mat.name === "blossom") mat.color.set("#eda9bf");
            if (mat && mat.name === "timber") mat.color.set("#7d6a58");
            if (mat && mat.name === "concrete") mat.color.set("#8f8a7c");
            if (mat && mat.name === "Sakura_Mat") {
              mat.alphaTest = 0.35; // opacity-mask petals
              mat.transparent = false;
              mat.side = THREE.DoubleSide;
            }
          }
        });
        return {
          ...t,
          clone,
          // sakura model is 0.42 m tall; cherry is 4.6 m
          scale: useSakura ? t.scale * 11 : t.scale,
          pos: [t.pos[0], useSakura ? -0.05 : t.pos[1], t.pos[2]] as [number, number, number],
        };
      }),
    [tree, sakura, trees]
  );

  /* Real grass chunks (CC Attribution by 3dhdscan, optimised 20 MB → ~1 MB):
     patches along the path, around the chapel and in the foreground. */
  const grassModel = useGLTF("/models/grass-chunks.glb");
  const grassPatches = useMemo(() => {
    const rand = seeded(123);
    const spots: { pos: [number, number, number]; scale: number; rot: number }[] = [];
    for (let i = 0; i < 16; i++) {
      const side = i % 2 ? 1 : -1;
      spots.push({
        pos: [side * (3.4 + rand() * 7.5), -0.04, 15 - rand() * 52],
        scale: 1.3 + rand() * 0.9,
        rot: rand() * Math.PI * 2,
      });
    }
    for (let i = 0; i < 6; i++) {
      const side = i % 2 ? 1 : -1;
      spots.push({
        pos: [side * (5 + rand() * 6.5), -0.04, -29 - rand() * 13],
        scale: 1.4 + rand() * 0.9,
        rot: rand() * Math.PI * 2,
      });
    }
    const list = mobile ? spots.slice(0, 12) : spots;
    return list.map((s) => {
      const clone = grassModel.scene.clone(true);
      clone.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          // the pack's ground/dirt meshes render as grey slabs on our terrain — hide them, keep blades
          if (/ground/i.test(o.name)) {
            o.visible = false;
            return;
          }
          o.receiveShadow = true;
          const mat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
          if (mat) {
            // alpha-cutout instead of blending: no sorting halos against terrain
            mat.alphaTest = 0.32;
            mat.transparent = false;
            mat.roughness = 1;
            mat.color.set("#a8c686"); // green tint to blend with terrain
          }
        }
      });
      return { ...s, clone };
    });
  }, [grassModel, mobile]);

  /* Real rocks (CC Attribution by JonhGillessen): each rock in the pack
     becomes a reusable, recentred geometry with the pack's PBR material. */
  const rockPack = useGLTF("/models/rocks.glb");
  const rocks = useMemo(() => {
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
    for (let i = 0; i < 14; i++)
      spots.push({ x: (i % 2 ? 1 : -1) * (1.9 + rand() * 1.1), z: 14 - rand() * 46, width: 0.45 + rand() * 0.7 });
    for (let i = 0; i < 6; i++)
      spots.push({ x: (i % 2 ? 1 : -1) * (4.5 + rand() * 5), z: -30 - rand() * 11, width: 0.6 + rand() * 0.8 });
    for (const [x, z] of [[-9, 10], [10, 6], [-14, -2], [15, -8], [-8, -14], [9, -18]])
      spots.push({ x: x + (rand() - 0.5) * 3, z: z + (rand() - 0.5) * 3, width: 0.5 + rand() * 0.6 });
    for (let i = 0; i < 4; i++)
      spots.push({ x: (i % 2 ? 1 : -1) * (4 + rand() * 6), z: 12 + rand() * 6, width: 0.6 + rand() * 0.7 });
    const list = mobile ? spots.slice(0, 16) : spots;
    return list.map((s, i) => ({
      ...s,
      part: parts[i % parts.length],
      rot: rand() * Math.PI * 2,
    }));
  }, [rockPack, mobile]);

  const grass = useRef<THREE.InstancedMesh>(null!);
  const grassCount = mobile ? 220 : 500;
  useMemo(() => {
    // positions computed once; applied in effect-free way below via ref callback
    return null;
  }, []);
  const grassData = useMemo(() => {
    const rand = seeded(7);
    return Array.from({ length: grassCount }, () => {
      const side = rand() > 0.5 ? 1 : -1;
      return {
        x: side * (2.4 + rand() * 26),
        z: 18 - rand() * 76,
        s: 0.35 + rand() * 0.55,
        r: rand() * Math.PI,
      };
    });
  }, [grassCount]);

  const setGrass = (mesh: THREE.InstancedMesh | null) => {
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const col = new THREE.Color();
    grassData.forEach((g, i) => {
      e.set((Math.random() - 0.5) * 0.25, g.r, (Math.random() - 0.5) * 0.25);
      q.setFromEuler(e);
      m.compose(
        new THREE.Vector3(g.x, 0.22 * g.s, g.z),
        q,
        new THREE.Vector3(g.s, g.s, g.s)
      );
      mesh.setMatrixAt(i, m);
      col.setHSL(0.29 + Math.random() * 0.04, 0.45, 0.2 + Math.random() * 0.1);
      mesh.setColorAt(i, col);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };

  return (
    <group>
      {/* ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -40]} receiveShadow>
        <circleGeometry args={[130, 48]} />
        <meshStandardMaterial color="#5e8749" roughness={1} />
      </mesh>
      {/* rolling hills */}
      {[
        [-58, -8, -24, 36], [60, -9, -40, 40], [-74, -10, -84, 46],
        [76, -11, -96, 48], [-46, -8, 24, 30], [48, -9, 18, 32],
      ].map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]} scale={[1, 0.42, 1]} receiveShadow>
          <sphereGeometry args={[r, 32, 24]} />
          <meshStandardMaterial color={i % 2 ? "#557c42" : "#628c4c"} roughness={1} />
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
      {/* cherry trees (real CC0 model, cloned) */}
      {treeClones.map((t, i) => (
        <primitive
          key={i}
          object={t.clone}
          position={t.pos}
          scale={t.scale}
          rotation={[0, t.rot, 0]}
        />
      ))}
      {/* real grass-chunk patches (model bounds centred via inner offset) */}
      {grassPatches.map((g, i) => (
        <group
          key={i}
          position={g.pos}
          rotation={[0, g.rot, 0]}
          scale={[g.scale, g.scale * 0.85, g.scale]}
        >
          <primitive object={g.clone} position={[-1.58, 0.19, -0.72]} />
        </group>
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
      {/* grass tufts */}
      <instancedMesh
        ref={(m) => {
          grass.current = m as THREE.InstancedMesh;
          setGrass(m);
        }}
        args={[undefined, undefined, grassCount]}
      >
        <coneGeometry args={[0.13, 0.42, 5]} />
        <meshStandardMaterial color="#8fae74" roughness={1} />
      </instancedMesh>
    </group>
  );
}

function Petals({ mobile }: { mobile: boolean }) {
  const ref = useRef<THREE.Points>(null!);
  const count = mobile ? 160 : 380;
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
        color="#f3c6d3"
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
  const chapel = useGLTF("/models/ruined-chapel.glb");
  const scene = useMemo(() => {
    const clone = chapel.scene.clone(true);
    clone.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    return clone;
  }, [chapel]);
  return <primitive object={scene} position={[0, 0, -36]} scale={1.18} />;
}

function Billboard() {
  const tex = useMemo(makeBillboardTexture, []);
  return (
    <group position={[8.6, 0, -4]} rotation={[0, -0.42, 0]}>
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
  const bench = useGLTF("/models/park-bench.glb");
  const clones = useMemo(
    () =>
      [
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
  const photo = useTexture("/aiman-cutout.webp");
  useMemo(() => {
    photo.colorSpace = THREE.SRGBColorSpace;
    photo.anisotropy = 4;
  }, [photo]);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    ref.current.position.y = 1.9 + Math.sin(t * 0.8) * 0.28;
    ref.current.rotation.set(
      Math.sin(t * 0.5) * 0.16,
      0.5 + Math.sin(t * 0.34) * 0.4,
      Math.sin(t * 0.62) * 0.12
    );
  });
  return (
    <group ref={ref} position={[-5.2, 1.9, 7]}>
      <mesh castShadow>
        <planeGeometry args={[1.15, 1.44]} />
        <meshStandardMaterial map={tex} side={THREE.DoubleSide} roughness={0.9} />
      </mesh>
      {/* Aiman's portrait cutout pinned on the note */}
      <mesh position={[0, 0.16, 0.012]}>
        <planeGeometry args={[0.8, 1.0]} />
        <meshStandardMaterial
          map={photo}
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
function Hall() {
  const posterTextures = useMemo(
    () => favourites.map((f) => makePosterTexture(f.title, f.hue)),
    []
  );
  /* Real wood-floor texture (CC Attribution by JennyB, extracted from the
     supplied GLB, 512px WebP) tiled across the hall floor. */
  const [woodMap, woodNormal] = useTexture([
    "/textures/wood-floor.webp",
    "/textures/wood-floor-normal.webp",
  ]);
  useMemo(() => {
    for (const tex of [woodMap, woodNormal]) {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(4, 7);
      tex.anisotropy = 8;
    }
    woodMap.colorSpace = THREE.SRGBColorSpace;
  }, [woodMap, woodNormal]);
  /* Real historic pillars (CC Attribution by PionX) as hall columns. */
  const pillar = useGLTF("/models/historic-pillar.glb");
  const lantern = useGLTF("/models/metal-lantern.glb");
  const columns = [-11, 11];
  const rows = [-62, -72, -82, -92, -100];
  const pillarClones = useMemo(
    () =>
      columns.flatMap((x) =>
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
    const t = state.clock.elapsedTime;
    lanternRefs.current.forEach((g, i) => {
      if (!g) return;
      g.rotation.x = Math.sin(t * 0.7 + i * 1.7) * 0.045;
      g.rotation.z = Math.cos(t * 0.58 + i * 2.3) * 0.04;
    });
  });
  return (
    <group>
      {/* wooden floor — real plank texture */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, -80]} receiveShadow>
        <planeGeometry args={[34, 50]} />
        <meshStandardMaterial
          map={woodMap}
          normalMap={woodNormal}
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
          <mesh position={[0, -0.95, 0]}>
            <cylinderGeometry args={[0.035, 0.035, 1.9, 6]} />
            <meshStandardMaterial color="#2c2118" roughness={0.8} metalness={0.4} />
          </mesh>
          <primitive object={l.clone} position={[0, -3.05, 0]} scale={1.15} />
          <mesh position={[0, -3.05, 0]}>
            <sphereGeometry args={[0.3, 18, 14]} />
            <meshStandardMaterial
              color="#ffd9a0"
              emissive="#ffb45e"
              emissiveIntensity={2.6}
            />
          </mesh>
          {(i === 1 || i === 3) && (
            <pointLight
              position={[0, -3.1, 0]}
              intensity={55}
              distance={34}
              decay={1.9}
              color="#ffc27d"
            />
          )}
        </group>
      ))}
      {/* poster lightboxes on the back wall */}
      {favourites.map((f, i) => {
        const col = i % 5;
        const row = Math.floor(i / 5);
        const x = -11.6 + col * 5.8;
        const y = row === 0 ? 7.6 : 3.6;
        return (
          <group key={f.title} position={[x, y, -104.55]}>
            <mesh>
              <boxGeometry args={[3.1, 4.35, 0.18]} />
              <meshStandardMaterial color="#241a10" roughness={0.7} />
            </mesh>
            <mesh position={[0, 0, 0.12]}>
              <planeGeometry args={[2.8, 4.05]} />
              <meshStandardMaterial
                map={posterTextures[i]}
                emissive="#ffffff"
                emissiveMap={posterTextures[i]}
                emissiveIntensity={0.5}
                roughness={0.6}
              />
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
  const moonMat = useRef<THREE.MeshStandardMaterial>(null!);
  const count = mobile ? 500 : 1100;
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
      THREE.MathUtils.clamp((0.86 - p) / 0.06, 0, 1);
    (stars.current.material as THREE.PointsMaterial).opacity = fade * 0.95;
    moonMat.current.emissiveIntensity = fade * 1.6;
    moonMat.current.opacity = fade;
  });

  return (
    <group>
      <points ref={stars}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          color="#e8ecff"
          size={0.55}
          transparent
          opacity={0}
          depthWrite={false}
          sizeAttenuation
        />
      </points>
      <mesh position={[40, 54, -215]}>
        <sphereGeometry args={[4.2, 32, 32]} />
        <meshStandardMaterial
          ref={moonMat}
          color="#e9e4d2"
          emissive="#f4ecd4"
          emissiveIntensity={0}
          transparent
          opacity={0}
        />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Sunset clouds + airplane + birds                                    */
/* ------------------------------------------------------------------ */
function Clouds({ mobile }: { mobile: boolean }) {
  const group = useRef<THREE.Group>(null!);
  /* Real low-poly cloud shapes (CC Attribution by Mahdi.G): each mesh in the
     pack becomes a reusable, recentred geometry. */
  const cloudPack = useGLTF("/models/clouds.glb");
  const cloudGeos = useMemo(() => {
    const geos: { geo: THREE.BufferGeometry; w: number }[] = [];
    cloudPack.scene.updateWorldMatrix(true, true);
    cloudPack.scene.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const geo = (o as THREE.Mesh).geometry.clone();
        geo.applyMatrix4(o.matrixWorld);
        geo.computeBoundingBox();
        const bb = geo.boundingBox!;
        const centre = bb.getCenter(new THREE.Vector3());
        const size = bb.getSize(new THREE.Vector3());
        geo.translate(-centre.x, -centre.y, -centre.z);
        geos.push({ geo, w: Math.max(size.x, 0.01) });
      }
    });
    return geos;
  }, [cloudPack]);
  const puffs = useMemo(() => {
    const rand = seeded(555);
    const n = mobile ? 14 : 24;
    const sunset = Array.from({ length: n }, (_, i) => ({
      x: (rand() - 0.5) * 170,
      y: -2.5 + rand() * 5.5,
      z: -168 - rand() * 75,
      width: 8 + rand() * 9,
      warm: rand(),
      geo: i % 17,
      hero: false,
    }));
    const heroSky = Array.from({ length: 5 }, (_, i) => ({
      x: (i % 2 ? 1 : -1) * (26 + rand() * 26),
      y: 19 + rand() * 8,
      z: -64 - rand() * 46,
      width: 13 + rand() * 9,
      warm: rand(),
      geo: (i * 3 + 2) % 17,
      hero: true,
    }));
    return sunset;
  }, [mobile]);

  useFrame((state) => {
    group.current.position.x = Math.sin(state.clock.elapsedTime * 0.03) * 2.4;
  });

  return (
    <group ref={group}>
      {cloudGeos.length > 0 &&
        puffs.map((p, i) => {
          const g = cloudGeos[p.geo % cloudGeos.length];
          const s = p.width / g.w;
          return (
            <mesh
              key={i}
              geometry={g.geo}
              position={[p.x, p.y, p.z]}
              scale={[s, s * 0.42, s]}
            >
              <meshStandardMaterial
                color={p.hero ? "#f6e9da" : p.warm > 0.5 ? "#f7c9a8" : "#f3d9c4"}
                roughness={1}
                flatShading
                emissive="#e8906a"
                emissiveIntensity={p.hero ? 0.05 : 0.16}
              />
            </mesh>
          );
        })}
      {/* low sun disc */}
      <mesh position={[-32, 21, -242]}>
        <circleGeometry args={[9.5, 40]} />
        <meshBasicMaterial color="#ffd9a8" fog={false} />
      </mesh>
    </group>
  );
}

function Airplane() {
  /* Low Poly Airliner (CC Attribution by Mauro3D), banked above the clouds */
  const gltf = useGLTF("/models/airliner.glb");
  const group = useRef<THREE.Group>(null!);
  const plane = useMemo(() => {
    const clone = gltf.scene.clone(true);
    clone.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = false;
    });
    return clone;
  }, [gltf]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    group.current.position.y = 12 + Math.sin(t * 0.55) * 0.5;
    group.current.position.x = Math.sin(t * 0.2) * 2.0;
    group.current.rotation.z = 0.13 + Math.sin(t * 0.45) * 0.035; // gentle bank
    group.current.rotation.y = -0.85 + Math.sin(t * 0.16) * 0.06;
  });

  return (
    <group ref={group} position={[0, 12, -198]}>
      {/* model bounds centred via offset (span 19.8, length 20.8, scaled 0.55) */}
      <primitive object={plane} position={[0, -1.88, 2.89]} scale={0.55} />
      {/* soft contrails trailing the wings */}
      {[-2.6, 2.6].map((x) => (
        <mesh key={x} position={[x, -0.55, 7.5]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.09, 0.5, 11, 10, 1, true]} />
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
  const gltf = useGLTF("/models/birds.glb");
  const group = useRef<THREE.Group>(null!);
  const { clone, mixer } = useMemo(() => {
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
    mixer.update(delta);
    if (drift) {
      group.current.position.x =
        position[0] + Math.sin(state.clock.elapsedTime * 0.07) * drift;
    }
  });
  return (
    <group ref={group} position={position} scale={scale}>
      <primitive object={clone} />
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
function Rig() {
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
      fog.near = THREE.MathUtils.lerp(46, 90, THREE.MathUtils.clamp((p - 0.7) / 0.2, 0, 1));
      fog.far = THREE.MathUtils.lerp(150, 260, THREE.MathUtils.clamp((p - 0.7) / 0.2, 0, 1));
    }
    scene.environmentIntensity = env;

    // sun: warm daylight → dim interior → moonlight → sunset glow
    const day = 1 - THREE.MathUtils.clamp((p - 0.3) / 0.15, 0, 1);
    const sunset = THREE.MathUtils.clamp((p - 0.78) / 0.12, 0, 1);
    sun.current.intensity = 0.25 + day * 2.1 + sunset * 1.7;
    sun.current.color.set(sunset > 0.4 ? "#ffb37c" : "#fff2dd");
    hemi.current.intensity = 0.32 + day * 0.5 + sunset * 0.3;
  });

  return (
    <>
      <hemisphereLight ref={hemi} args={["#cfe0ea", "#5d7a48", 0.8]} />
      <directionalLight
        ref={sun}
        position={[26, 38, 12]}
        intensity={2.3}
        color="#fff2dd"
        castShadow
        shadow-mapSize={[2048, 2048]}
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
  return (
    <>
      <fog attach="fog" args={["#b9cdd8", 46, 150]} />
      <Environment files="/hdri/golden_gate_hills_1k.hdr" background={false} />
      <Rig />
      <Landscape mobile={mobile} />
      <Petals mobile={mobile} />
      <Chapel />
      <Billboard />
      <Benches />
      <FloatingNote />
      <Hall />
      <NightSky mobile={mobile} />
      <Clouds mobile={mobile} />
      <Airplane />
      <Birds />
    </>
  );
}

useGLTF.preload("/models/cherry-tree.glb");
useGLTF.preload("/models/ruined-chapel.glb");
useGLTF.preload("/models/airliner.glb");
useGLTF.preload("/models/grass-chunks.glb");
useGLTF.preload("/models/historic-pillar.glb");
useGLTF.preload("/models/metal-lantern.glb");
useGLTF.preload("/models/clouds.glb");
useGLTF.preload("/models/rocks.glb");
useGLTF.preload("/models/sakura-tree.glb");
useGLTF.preload("/models/birds.glb");
useGLTF.preload("/models/park-bench.glb");
useGLTF.preload("/models/stepping-stones.glb");
