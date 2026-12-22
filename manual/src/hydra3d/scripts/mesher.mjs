// Turns a sculpture (see headSculpture.mjs) into a mesh, on every processor: evaluates its
// distance
// field in the blocks near the surface, polygonizes them with surface nets, and bakes occlusion.
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';

import { clamp, hypot, max, min, sqrt } from './sdf.mjs';

const blockSize = 8, samples = blockSize + 1, samplesPerBlock = samples ** 3;

/** Polygonizes `sculpture` (the name of a module) with cells of `cell` units. */
export async function polygonize(name, bounds, cell) {
    const [lo, hi] = bounds, blocks = lo.map((v, i) => Math.ceil((hi[i] - v) / (cell * blockSize)));
    const all = Array.from({ length: blocks[0] * blocks[1] * blocks[2] }, (_, i) => i);
    // Shuffled, so that every thread gets the same amount of work
    all.sort((a, b) => (a * 7919) % 104729 - (b * 7919) % 104729);
    const parts = await runInThreads(name, 'evaluateBlocks', all, { lo, blocks, cell });
    const active = parts.flatMap(part => part.active.map((id,
        i) => ({ id, values: part.values, at: i * samplesPerBlock })));
    return makeSurfaceNet(active, lo, blocks, cell);
}

/** Gets, for every vertex, how open its surroundings are, from 0 to 1. */
export async function bakeOcclusion(name, positions, normals, reach) {
    const parts = await runInThreads(name, 'occlude', Array.from({ length: positions.length / 3 }, (_, i) => i),
        { positions, normals, reach });
    return Float32Array.from(parts.flatMap(part => Array.from(part)));
}

/** Gets the sculpture's masks (materials) at every vertex, as rows of `count` numbers. */
export async function bakeMasks(name, positions, normals) {
    const parts = await runInThreads(name, 'mask', Array.from({ length: positions.length / 3 }, (_, i) => i),
        { positions, normals });
    return parts.flat();
}

function runInThreads(name, task, items, data) {
    const count = Math.min(16, availableParallelism()), size = Math.ceil(items.length / count);
    return Promise.all(Array.from({ length: count }, (_, i) => new Promise((resolve, reject) => {
        const worker = new Worker(new URL(import.meta.url), {
            workerData: { name, task, data, items: items.slice(i * size, (i + 1) * size) },
        });
        worker.once('message', resolve);
        worker.once('error', reject);
    })));
}

const tasks = {
    evaluateBlocks({ field }, items, { lo, blocks, cell }) {
        const active = [], chunks = [], half = cell * blockSize / 2, reach = half * sqrt(3) * 1.7;
        for (const id of items) {
            const [bx, by, bz] = getBlock(id, blocks);
            const x0 = lo[0] + bx * half * 2, y0 = lo[1] + by * half * 2, z0 = lo[2] + bz * half * 2;
            if (Math.abs(field(x0 + half, y0 + half, z0 + half)) < reach) {
                const values = new Float32Array(samplesPerBlock);
                let least = 1e9, most = -1e9, n = 0;
                for (let k = 0; k < samples; k++)
                    for (let j = 0; j < samples; j++)
                        for (let i = 0; i < samples; i++) {
                            const d = field(x0 + i * cell, y0 + j * cell, z0 + k * cell);
                            values[n++] = d;
                            least = min(least, d);
                            most = max(most, d);
                        }
                if (least < 0 && most >= 0) {
                    active.push(id);
                    chunks.push(values);
                }
            }
        }
        const values = new Float32Array(active.length * samplesPerBlock);
        chunks.forEach((chunk, i) => values.set(chunk, i * samplesPerBlock));
        return { active, values };
    },

    occlude({ field }, items, { positions, normals, reach }) {
        const directions = Array.from({ length: 28 }, (_, i) => {
            const y = 1 - (i + 0.5) / 28 * 2, r = sqrt(1 - y * y), a = i * 2.39996;
            return [Math.cos(a) * r, y, Math.sin(a) * r];
        });
        return Float32Array.from(items, i => {
            const p = positions.subarray(i * 3, i * 3 + 3), n = normals.subarray(i * 3, i * 3 + 3);
            let open = 0, total = 0;
            for (const d of directions) {
                const facing = d[0] * n[0] + d[1] * n[1] + d[2] * n[2];
                if (facing > 0.05) {
                    let light = 1;
                    for (let t = reach * 0.06; t < reach && light > 0; t *= 1.7) {
                        const o = t * 0.12;
                        light = min(light, field(p[0] + n[0] * o + d[0] * t, p[1] + n[1] * o + d[1] * t,
                            p[2] + n[2] * o + d[2] * t) / (t * 0.45));
                    }
                    open += facing * clamp(light);
                    total += facing;
                }
            }
            return open / total;
        });
    },

    mask({ getMasks }, items, { positions, normals }) {
        return items.map(i => getMasks(...positions.subarray(i * 3, i * 3 + 3),
            ...normals.subarray(i * 3, i * 3 + 3)));
    },
};

const getBlock = (id, blocks) => [id % blocks[0], Math.floor(id / blocks[0]) % blocks[1],
    Math.floor(id / blocks[0] / blocks[1])];

function makeSurfaceNet(active, lo, blocks, cell) {
    const nx = blocks[0] * blockSize, ny = blocks[1] * blockSize;
    const vertexOf = new Map(), positions = [], indices = [];
    const getCell = (x, y, z) => x + nx * (y + ny * z);
    const corner = new Float32Array(8);
    for (const { id, values, at } of active) {
        const [bx, by, bz] = getBlock(id, blocks);
        for (let k = 0; k < blockSize; k++)
            for (let j = 0; j < blockSize; j++)
                for (let i = 0; i < blockSize; i++) {
                    let inside = 0;
                    for (let c = 0; c < 8; c++) {
                        corner[c] = values[at + i + (c & 1) + samples * (j + (c >> 1 & 1) + samples * (k + (c >> 2)))];
                        inside += corner[c] < 0 ? 1 : 0;
                    }
                    if (inside && inside < 8) {
                        const x = bx * blockSize + i, y = by * blockSize + j, z = bz * blockSize + k;
                        vertexOf.set(getCell(x, y, z), positions.length / 3);
                        addVertex(x, y, z);
                    }
                }
    }
    for (const { id, values, at } of active) {
        const base = getBlock(id, blocks).map(b => b * blockSize);
        for (let k = 0; k < blockSize; k++)
            for (let j = 0; j < blockSize; j++)
                for (let i = 0; i < blockSize; i++) {
                    const p = [base[0] + i, base[1] + j, base[2] + k];
                    const at0 = at + i + samples * (j + samples * k), d0 = values[at0];
                    for (let axis = 0; axis < 3; axis++) {
                        const d1 = values[at0 + [1, samples, samples * samples][axis]];
                        if (d0 < 0 !== d1 < 0)
                            addQuad(p, axis, d0 < 0);
                    }
                }
    }
    return { positions: Float32Array.from(positions), indices: Uint32Array.from(indices) };

    function addVertex(x, y, z) {
        let sx = 0, sy = 0, sz = 0, count = 0;
        for (let a = 0; a < 8; a++)
            for (const bit of [1, 2, 4]) {
                const b = a | bit;
                if (b !== a && corner[a] < 0 !== corner[b] < 0) {
                    const t = corner[a] / (corner[a] - corner[b]);
                    sx += (a & 1) + (bit === 1 ? t : 0);
                    sy += (a >> 1 & 1) + (bit === 2 ? t : 0);
                    sz += (a >> 2) + (bit === 4 ? t : 0);
                    count++;
                }
            }
        positions.push(lo[0] + (x + sx / count) * cell, lo[1] + (y + sy / count) * cell, lo[2] + (z + sz / count)
            * cell);
    }

    function addQuad(p, axis, isOutward) {
        const u = (axis + 1) % 3, v = (axis + 2) % 3, quad = [];
        for (const [du, dv] of [[0, 0], [-1, 0], [-1, -1], [0, -1]]) {
            const q = [...p];
            q[u] += du;
            q[v] += dv;
            quad.push(vertexOf.get(getCell(q[0], q[1], q[2])));
        }
        if (quad.every(i => i !== undefined)) {
            const [a, b, c, d] = isOutward ? quad : quad.reverse();
            indices.push(a, b, c, a, c, d);
        }
    }
}

export function getNormals(positions, indices) {
    const normals = new Float32Array(positions.length);
    for (let i = 0; i < indices.length; i += 3) {
        const [a, b, c] = [indices[i] * 3, indices[i + 1] * 3, indices[i + 2] * 3];
        const ux = positions[b] - positions[a], uy = positions[b + 1] - positions[a + 1],
            uz = positions[b + 2] - positions[a + 2];
        const vx = positions[c] - positions[a], vy = positions[c + 1] - positions[a + 1],
            vz = positions[c + 2] - positions[a + 2];
        const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
        for (const o of [a, b, c]) {
            normals[o] += x;
            normals[o + 1] += y;
            normals[o + 2] += z;
        }
    }
    for (let i = 0; i < normals.length; i += 3) {
        const l = hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
        normals[i] /= l;
        normals[i + 1] /= l;
        normals[i + 2] /= l;
    }
    return normals;
}

if (!isMainThread) {
    const { name, task, data, items } = workerData;
    parentPort.postMessage(tasks[task](await import(`./${name}.mjs`), items, data));
}
