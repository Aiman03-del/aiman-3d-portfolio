// Reassembles binary assets stored as base64 text chunks in the repo
// (GitHub snapshot pushes are UTF-8 only). Each binary `foo.glb` is stored as
// `foo.glb.b64.part000`, `foo.glb.b64.part001`, ... and rebuilt here before
// `next build`. Legacy raw binary `.partNNN` chunks are also supported.
// No-op when no part files exist (local development with real binaries).
import { readdirSync, readFileSync, writeFileSync, unlinkSync, existsSync } from "node:fs";
import { join } from "node:path";

function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) walk(p);
    else if (/\.part\d{3}$/.test(entry.name)) groups(p);
  }
}
const byBase = new Map();
function groups(p) {
  const base = p.replace(/\.part\d{3}$/, "");
  if (!byBase.has(base)) byBase.set(base, []);
  byBase.get(base).push(p);
}
walk("public");
// Assets removed from the site (owner's decision / unused). Their base64
// chunks may still exist in the repo (snapshot pushes cannot delete), so
// skip assembling them and delete any stale assembled copy: they must not
// ship in the build.
const REMOVED = new Set([
  "public/models/snow-mountain.glb",
  "public/models/day-skybox.glb",
  "public/models/ruined-chapel.glb",
  "public/models/cherry-tree.glb",
  "public/models/clouds.glb",
  "public/hdri/golden_gate_hills_1k.hdr",
  "public/freshhire.png",
  "public/models/grass-chunks.glb", // debris piles on phone (owner screenshot)
  "public/models/small-church.glb", // replaced long ago
  "public/models/ruined-church.glb", // removed: the palace is the owner's black castle again
  "public/posters/your-name.webp", // removed from favourites (owner)
  "public/posters/a-silent-voice.webp",
  "public/posters/queen-of-tears.webp",
  "public/posters/peaky-blinders.webp",
  "public/posters/the-office.webp",
  "public/models/sunset-skybox.glb", // pink sky removed, replaced by Barcelona morning pano
  "public/models/fireball-sun.glb", // sun removed 2026-12-10
  "public/models/grass-tufts.glb", // read as black debris, removed
  "public/models/historic-pillar.glb", // pillars removed
  "public/models/rocks.glb", // unused
  "public/freshhire.png", // superseded by webp/mockups
]);
for (const p of REMOVED) if (existsSync(p)) unlinkSync(p);

for (const [base, parts] of byBase) {
  if (REMOVED.has(base.replace(/\.b64$/, ""))) {
    for (const p of parts) unlinkSync(p);
    continue;
  }
  parts.sort();
  let buf;
  let out = base;
  if (base.endsWith(".b64")) {
    out = base.slice(0, -4);
    const text = parts.map((p) => readFileSync(p, "utf8")).join("");
    buf = Buffer.from(text.replace(/\s+/g, ""), "base64");
  } else {
    buf = Buffer.concat(parts.map((p) => readFileSync(p)));
  }
  writeFileSync(out, buf);
  for (const p of parts) unlinkSync(p);
  console.log(`assembled ${out} (${buf.length} bytes from ${parts.length} parts)`);
}
