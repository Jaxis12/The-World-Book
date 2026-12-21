// node tests/test_export.mjs  -- checks the browser exporter: watertight meshes, layer heights,
// pole size, plate fit, and that the 3MF zip unpacks with the expected files.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { halfParts, buildPlate, make3MF, makeSTLZip } from '../docs/js/minis/threemf.js';
import { BAR, PIXEL_MM, POLE } from '../docs/js/minis/mini.js';

const art = JSON.parse(readFileSync(new URL('../docs/worlds/dnd/monsters/art.json', import.meta.url)));
let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } };

function checkMesh({ verts, tris }, label) {
  const edges = new Map();
  for (const [a, b, c] of tris) for (const [p, q] of [[a, b], [b, c], [c, a]]) {
    const k = p + ',' + q; edges.set(k, (edges.get(k) || 0) + 1);
  }
  let bad = 0;
  for (const [k, n] of edges) { const [p, q] = k.split(','); if (n !== 1 || edges.get(q + ',' + p) !== 1) bad++; }
  ok(bad === 0, `${label}: ${bad} non-manifold / open edges`);
  let vol = 0;   // signed volume must be positive (outward normals)
  for (const [a, b, c] of tris) {
    const [A, B, C] = [verts[a], verts[b], verts[c]];
    vol += (A[0] * (B[1] * C[2] - B[2] * C[1]) - A[1] * (B[0] * C[2] - B[2] * C[0]) + A[2] * (B[0] * C[1] - B[1] * C[0])) / 6;
  }
  ok(vol > 0, `${label}: volume ${vol}`);
  return vol;
}

for (const slug of ['goblin', 'ogre', 'lich', 'ancient-red-dragon', 'swarm-of-bats']) {
  const a = art[slug];
  if (!a) { ok(false, 'missing art ' + slug); continue; }
  const { parts, width, height } = halfParts(a.front);
  const P = PIXEL_MM;
  for (const p of parts) {
    const vol = checkMesh(p, `${slug} ${p.layer.name}`);
    const zs = p.verts.map(v => v[2]);
    ok(Math.min(...zs) === p.layer.z0 && Math.max(...zs) === p.layer.z1, `${slug} ${p.layer.name} z range`);
    // volume check against pixel counts
    const k = p.extruder - 1;
    const RANK = { O: 0, D: 1, M: 2, L: 3 };
    let px = 0; for (const r of a.front) for (const c of r) if (c !== '.' && RANK[c] >= k) px++;
    const expect = px * P * P * (p.layer.z1 - p.layer.z0) + (k === 0 ? (POLE.w * POLE.h + a.w * P * BAR) * 2 : 0);
    ok(Math.abs(vol - expect) < 1e-3 * expect, `${slug} ${p.layer.name} volume ${vol.toFixed(1)} vs ${expect.toFixed(1)}`);
  }
  ok(parts[0].layer.name === 'outline', `${slug} has outline part`);
  ok(Math.abs(height - (POLE.h + BAR + a.h * P)) < 1e-6, `${slug} height`);
  const plate = buildPlate(a, slug, 1);
  ok(plate.fits, `${slug} fits on the plate (${plate.totalW.toFixed(1)} x ${plate.totalH.toFixed(1)})`);
  console.log(`${slug.padEnd(20)} ${a.w}x${a.h}px  ${width.toFixed(1)} x ${height.toFixed(1)} mm  parts ${parts.map(p => p.layer.name + ':' + p.tris.length).join(' ')}`);
}

const out = fileURLToPath(new URL('../tests/out/', import.meta.url));   // also right on Windows
mkdirSync(out, { recursive: true });
const { bytes, plate } = await make3MF(art.goblin, 'Goblin', 4);
writeFileSync(out + 'goblin-x4.3mf', bytes);
ok(plate.objects.length === 8 && plate.fits, '4 goblins = 8 halves on one plate');
writeFileSync(out + 'ogre.3mf', (await make3MF(art.ogre, 'Ogre', 1)).bytes);
writeFileSync(out + 'goblin-stl.zip', await makeSTLZip(art.goblin, 'goblin', 'Goblin'));
const list = execFileSync(process.platform === 'win32' ? 'python' : 'python3', ['-c', `import zipfile,sys
z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; print(' '.join(z.namelist()))
import xml.dom.minidom as m
m.parseString(z.read('3D/3dmodel.model')); m.parseString(z.read('Metadata/model_settings.config'))`, out + 'goblin-x4.3mf']).toString();
ok(list.includes('3D/3dmodel.model') && list.includes('Metadata/model_settings.config'), '3mf contents: ' + list);
console.log(fail ? `${fail} FAILED` : 'all passed');
process.exit(fail ? 1 : 0);
