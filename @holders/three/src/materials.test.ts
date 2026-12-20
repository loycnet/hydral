import * as THREE from 'three';
import { describe, expect, it } from 'vitest';

import {
    createSurfaceMaterial, DEFAULT_CONTAINER_LIGHTS, getProceduralNormalTexture, LIGHTING_PRESETS,
    resolveContainerLights, updateSurfaceMaterial, type BumpTextureKind,
} from './materials.js';

describe('procedural normal textures and surface materials', () => {
    it('generates deterministic, non-flat tangent-space normal maps for every texture kind', () => {
        const kinds: Array<Exclude<BumpTextureKind, 'none'>> = ['plaster', 'fabric', 'brushed', 'grain', 'leather'];
        for (const kind of kinds) {
            const tex = getProceduralNormalTexture(kind, 64, 42);
            expect(tex).toBeInstanceOf(THREE.DataTexture);
            expect(tex.wrapS).toBe(THREE.RepeatWrapping);
            expect(tex.wrapT).toBe(THREE.RepeatWrapping);
            const data = tex.image.data as Uint8Array;
            expect(data.length).toBe(64 * 64 * 4);
            // Verify normal Z channel points outward (> 128) and X/Y vary across the texture
            let minR = 255, maxR = 0, minB = 255;
            for (let i = 0; i < data.length; i += 4) {
                minR = Math.min(minR, data[i]);
                maxR = Math.max(maxR, data[i]);
                minB = Math.min(minB, data[i + 2]);
            }
            expect(maxR - minR).toBeGreaterThan(8);
            expect(minB).toBeGreaterThan(128);
            // Cached instance returned on repeat calls
            expect(getProceduralNormalTexture(kind, 64, 42)).toBe(tex);
        }
    });

    it('configures and updates MeshStandardMaterial properties cleanly', () => {
        const mat = createSurfaceMaterial({
            color: '#c8d0da', bumpKind: 'fabric', bumpScale: 0.9, roughness: 0.35, metalness: 0.15,
        });
        expect(mat.roughness).toBeCloseTo(0.35);
        expect(mat.metalness).toBeCloseTo(0.15);
        expect(mat.normalMap).toBe(getProceduralNormalTexture('fabric'));
        expect(mat.normalScale.x).toBeCloseTo(0.9);
        expect(mat.transparent).toBe(false);

        const versionBeforeOpacity = mat.version;
        updateSurfaceMaterial(mat, { bumpKind: 'fabric', opacity: 0.75 });
        expect(mat.transparent).toBe(true);
        expect(mat.version).toBeGreaterThan(versionBeforeOpacity);

        updateSurfaceMaterial(mat, { bumpKind: 'none', opacity: 0.8 });
        expect(mat.normalMap).toBeNull();
        expect(mat.transparent).toBe(true);
        expect(mat.opacity).toBeCloseTo(0.8);
        mat.dispose();
    });

    it('resolves container edge lights and provides distinct light/dark lighting presets', () => {
        expect(resolveContainerLights(undefined)).toEqual([]);
        expect(resolveContainerLights(false)).toEqual([]);
        expect(resolveContainerLights('auto')).toBe(DEFAULT_CONTAINER_LIGHTS);
        expect(LIGHTING_PRESETS.light.ambientIntensity).toBeGreaterThan(LIGHTING_PRESETS.dark.ambientIntensity);
        expect(LIGHTING_PRESETS.dark.sconceMultiplier).toBeGreaterThan(LIGHTING_PRESETS.light.sconceMultiplier);
    });
});
