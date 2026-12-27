// Make classroom.py's room small enough for a phone.  node shrink_room.mjs room_raw.glb room.glb
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {textureCompress, quantize, prune, dedup, weld} from '@gltf-transform/functions';
import sharp from 'sharp';
const [src, dst] = process.argv.slice(2), io = new NodeIO().registerExtensions(ALL_EXTENSIONS), doc = await io.read(src);
for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) p.setAttribute('NORMAL', null);
for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) if (!p.getMaterial()?.getBaseColorTexture() && !p.getMaterial()?.getEmissiveTexture()) p.getAttribute('TEXCOORD_0')?.getArray().fill(0);
await doc.transform(weld(), textureCompress({encoder: sharp, targetFormat: 'webp', quality: 84}), quantize({quantizePosition: 16, quantizeTexcoord: 14, quantizationVolume: 'scene'}), dedup(), prune({keepAttributes: true}));
await io.write(dst, doc);
