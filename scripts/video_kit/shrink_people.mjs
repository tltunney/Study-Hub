// Make a person or gesture pack small enough for a phone.  node shrink_people.mjs IN.glb OUT.glb
// npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions sharp
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {textureCompress, sparse, prune, dedup, resample} from '@gltf-transform/functions';
import sharp from 'sharp';
const [src, dst] = process.argv.slice(2), io = new NodeIO().registerExtensions(ALL_EXTENSIONS), doc = await io.read(src), root = doc.getRoot();
for (const an of root.listAnimations()) for (const ch of an.listChannels()) {
  const p = ch.getTargetPath(), n = ch.getTargetNode()?.getName() || '';
  if (p === 'scale' || (p === 'translation' && !/Pelvis/.test(n)) || !/^Bip01/.test(n) || /Eye|Jaw|Lip|Tongue|Mouth|Masseter|Caninus|Cheek|brow|Nose/.test(n)) { ch.getSampler()?.dispose(); ch.dispose(); }
}
await doc.transform(resample({tolerance: 2e-4}));
for (const an of root.listAnimations()) for (const s of an.listSamplers()) { // rotations as 16-bit: half the size, no visible change
  const o = s.getOutput(); if (!o || o.getType() !== 'VEC4' || o.getArray() instanceof Int16Array) continue;
  o.setArray(Int16Array.from(o.getArray(), v => Math.round(Math.max(-1, Math.min(1, v)) * 32767))).setNormalized(true);
}
if (root.listMeshes().length) await doc.transform(textureCompress({encoder: sharp, targetFormat: 'webp', quality: 82}), sparse({ratio: .6}));
await doc.transform(dedup(), prune({keepLeaves: true}));
await io.write(dst, doc);
