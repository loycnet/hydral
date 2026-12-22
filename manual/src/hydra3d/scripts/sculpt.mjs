// Sculpts the hydra's meshes and writes them to ../meshes: node sculpt.mjs [head] [body]
import { writeFileSync } from 'node:fs';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

import { bakeMasks, bakeOcclusion, getNormals, polygonize } from './mesher.mjs';
import { addScales } from './scales.mjs';

const sculptures = {
    head: { cell: 0.0062, triangles: 120000, lods: [34000, 9000], reach: 0.5, error: 0.004 },
    body: { cell: 0.022, triangles: 90000, lods: [26000], reach: 2, error: 0.004 },
};

const names = process.argv.slice(2);
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
for (const name of names.length ? names : Object.keys(sculptures))
    await sculpt(name, sculptures[name]);

async function sculpt(name, { cell, triangles, lods, reach, error }) {
    const log = makeLog(name), module = await import(`./${name}Sculpture.mjs`);
    let { positions, indices } = await polygonize(`${name}Sculpture`, module.bounds, cell);
    let normals = getNormals(positions, indices);
    log(`${positions.length / 3} vertices`);
    let masks = await bakeMasks(`${name}Sculpture`, positions, normals);
    log('masks');
    const { heights, creases, ids } = addScales(positions, normals, indices, masks, module);
    for (let i = 0; i < heights.length; i++)
        for (let j = 0; j < 3; j++)
            positions[i * 3 + j] += normals[i * 3 + j] * heights[i];
    normals = getNormals(positions, indices);
    log('scales');

    const [full] = MeshoptSimplifier.simplify(indices, positions, 3, triangles * 3, error);
    const [remap, count] = MeshoptEncoder.reorderMesh(full, true, false);
    const pick = (from, width) => {
        const to = new Float32Array(count * width);
        remap.forEach((target, i) => {
            if (target !== 0xffffffff)
                to.set(from.subarray(i * width, (i + 1) * width), target * width);
        });
        return to;
    };
    // `reorderMesh` rewrites `full` in place
    [positions, normals] = [pick(positions, 3), pick(normals, 3)];
    const [crease, id] = [pick(creases, 1), pick(ids, 1)];
    const mask = pick(Float32Array.from(masks.flat()), masks[0].length);
    const levels = [full];
    for (const target of lods)
        levels.push(MeshoptSimplifier.simplify(full, positions, 3, target * 3, 0.2)[0]);
    log(`${count} vertices left, triangles ${levels.map(level => level.length / 3)}`);
    const open = await bakeOcclusion(`${name}Sculpture`, positions, normals, reach);
    log('occlusion');
    write(name, { positions, normals, crease, id, open, mask, levels, count });
    log('written');
}

// The file: a length and a JSON header, then the streams that the header lists, compressed by
// meshoptimizer; see ../readMesh.ts.
function write(name, { positions, normals, crease, id, open, mask, levels, count }) {
    const size = positions.reduce((a, b) => Math.max(a, Math.abs(b)), 0), maskWidth = mask.length / count;
    const position = new Int16Array(count * 4), normal = new Int8Array(count * 4), paint = new Uint8Array(count * 8);
    // Few steps, which meshoptimizer packs well; readMesh.ts stretches them to the types' ranges
    const toByte = v => Math.round(Math.min(1, Math.max(0, v)) * 31);
    for (let i = 0; i < count; i++) {
        for (let j = 0; j < 3; j++) {
            position[i * 4 + j] = Math.round(positions[i * 3 + j] / size * 4095);
            normal[i * 4 + j] = Math.round(normals[i * 3 + j] * 63);
        }
        paint.set([open[i], crease[i], id[i], 0].map(toByte), i * 8);
        for (let j = 0; j < maskWidth; j++)
            paint[i * 8 + 4 + j] = toByte(mask[i * maskWidth + j]);
    }
    const streams = [
        ...[[position, 8], [normal, 4], [paint, 8]].map(([data, stride]) =>
            [MeshoptEncoder.encodeVertexBuffer(new Uint8Array(data.buffer), count, stride), count, stride,
                'ATTRIBUTES']),
        ...levels.map(level => {
            MeshoptEncoder.reorderMesh(level.slice(), true, false);
            return [MeshoptEncoder.encodeIndexBuffer(new Uint8Array(Uint32Array.from(level).buffer), level.length, 4),
                level.length, 4, 'TRIANGLES'];
        }),
    ];
    const header = Buffer.from(JSON.stringify({ size, streams: streams.map(([b, n, stride, mode]) =>
        [b.length, n, stride, mode]) }));
    const length = Buffer.alloc(4);
    length.writeUInt32LE(header.length);
    const file = Buffer.concat([length, header, ...streams.map(([b]) => b)]);
    writeFileSync(new URL(`../meshes/${name}.bin`, import.meta.url), file);
    console.log(`${name}.bin: ${file.length} bytes (${streams.map(([b]) => b.length)})`);
}

function makeLog(name) {
    let last = performance.now();
    return message => {
        const now = performance.now();
        console.log(`${name}: ${message} (${((now - last) / 1000).toFixed(1)} s)`);
        last = now;
    };
}
