import {
    BufferAttribute, BufferGeometry, InterleavedBuffer, InterleavedBufferAttribute, Sphere, Vector3,
} from 'three';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/** A sculpture at falling levels of detail, whose geometries share their vertices. */
export interface Sculpture {
    /** What to multiply positions with */
    size: number;
    levels: BufferGeometry[];
}

type Stream = [byteLength: number, count: number, stride: number, mode: 'ATTRIBUTES' | 'TRIANGLES'];

/** Loads a mesh that scripts/sculpt.mjs wrote. */
export async function readMesh(url: URL, signal?: AbortSignal): Promise<Sculpture> {
    const [response] = await Promise.all([fetch(url, { signal }), MeshoptDecoder.ready]);
    if (!response.ok)
        throw new Error(`Can't load ${url.href}: ${response.status}`);
    signal?.throwIfAborted();
    const file = await response.arrayBuffer(), headerLength = new DataView(file).getUint32(0, true);
    const header: { size: number; streams: Stream[] } =
        JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, headerLength)));
    let at = 4 + headerLength;
    const [position, normal, paint, ...levels] = header.streams.map(([length, count, stride, mode]) => {
        const target = new Uint8Array(count * stride);
        MeshoptDecoder.decodeGltfBuffer(target, count, stride, new Uint8Array(file, at, length), mode);
        at += length;
        return target.buffer;
    });
    const paints = new InterleavedBuffer(new Uint8Array(paint).map(v => v * 255 / 31), 8);
    const attributes = {
        position: new BufferAttribute(new Int16Array(position).map(v => v * 32767 / 4095), 4, true),
        normal: new BufferAttribute(new Int8Array(normal).map(v => v * 127 / 63), 4, true),
        // Openness, crease, the scale's random number, unused
        relief: new InterleavedBufferAttribute(paints, 4, 0, true),
        // Flesh, tooth, horn, and what the sculpture chose
        parts: new InterleavedBufferAttribute(paints, 4, 4, true),
    };
    return {
        size: header.size,
        levels: levels.map(level => {
            const geometry = new BufferGeometry();
            for (const [name, attribute] of Object.entries(attributes))
                geometry.setAttribute(name, attribute);
            geometry.setIndex(new BufferAttribute(new Uint32Array(level), 1));
            geometry.boundingSphere = new Sphere(new Vector3(), 1.8);
            return geometry;
        }),
    };
}
