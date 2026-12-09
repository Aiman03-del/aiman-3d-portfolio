// Reassembles binary assets stored as base64 text chunks in the repo
// (GitHub snapshot pushes are UTF-8 only). Each binary `foo.glb` is stored as
// `foo.glb.b64.part000`, `foo.glb.b64.part001`, ... and rebuilt here before
// `next build`. Legacy raw binary `.partNNN` chunks are also supported.
// No-op when no part files exist (local development with real binaries).
import { readdirSync, readFileSync, writeFileSync, unlinkSync } from "node:fs";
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
for (const [base, parts] of byBase) {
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
