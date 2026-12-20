import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';

import {
    createSurfaceMaterial, DEFAULT_CONTAINER_LIGHTS, disposeSurfaceMaterial, getDefaultTileSizePx,
    getProceduralColorTexture, getProceduralNormalTexture, LIGHTING_PRESETS,
    resolveContainerLights, updateSurfaceMaterial, type BumpTextureKind,
} from './materials.js';

describe('procedural normal textures and surface materials', () => {
    it('generates deterministic, non-flat tangent-space normal maps for every texture kind', () => {
        const kinds: Array<Exclude<BumpTextureKind, 'none'>> = [
            'plaster', 'fabric', 'brushed', 'grain', 'leather', 'wood', 'marble',
        ];
        for (const kind of kinds) {
            const tex = getProceduralNormalTexture(kind, 64, 42);
            expect(tex).toBeInstanceOf(THREE.DataTexture);
            expect(tex.wrapS).toBe(THREE.RepeatWrapping);
            expect(tex.wrapT).toBe(THREE.RepeatWrapping);
            const data = tex.image.data as Uint8Array;
            expect(data.length).toBe(64 * 64 * 4);
            let minR = 255, maxR = 0, minB = 255;
            for (let i = 0; i < data.length; i += 4) {
                minR = Math.min(minR, data[i]);
                maxR = Math.max(maxR, data[i]);
                minB = Math.min(minB, data[i + 2]);
            }
            expect(maxR - minR).toBeGreaterThan(8);
            expect(minB).toBeGreaterThan(128);
            expect(getProceduralNormalTexture(kind, 64, 42)).toBe(tex);
        }
    });

    it('generates sRGB albedo maps for wood, marble, and cavity-shaded relief textures', () => {
        for (const kind of ['wood', 'marble'] as const) {
            const colorTex = getProceduralColorTexture(kind, 64, 42);
            expect(colorTex).toBeInstanceOf(THREE.DataTexture);
            expect(colorTex!.colorSpace).toBe(THREE.SRGBColorSpace);
            const data = colorTex!.image.data as Uint8Array;
            let minLum = 255, maxLum = 0;
            for (let i = 0; i < data.length; i += 4) {
                minLum = Math.min(minLum, data[i]);
                maxLum = Math.max(maxLum, data[i]);
            }
            expect(maxLum - minLum).toBeGreaterThan(25);
        }
        const grainTex = getProceduralColorTexture('grain', 64, 42);
        expect(grainTex).toBeInstanceOf(THREE.DataTexture);

        const woodMat = createSurfaceMaterial({ bumpKind: 'wood', seed: 3 });
        expect(woodMat.map).toBe(getProceduralColorTexture('wood', 256, 3));
        expect(woodMat.normalMap).toBe(getProceduralNormalTexture('wood', 256, 3));
        const otherSeed = getProceduralColorTexture('wood', 256, 9);
        expect(otherSeed).not.toBe(woodMat.map);
        // Verify different seeds actually change pixel content (not only object identity)
        const d3 = woodMat.map!.image.data as Uint8Array;
        const d9 = otherSeed!.image.data as Uint8Array;
        let diffPixels = 0;
        for (let i = 0; i < d3.length; i += 4) {
            if (d3[i] !== d9[i] || d3[i + 1] !== d9[i + 1] || d3[i + 2] !== d9[i + 2]) {
                diffPixels++;
            }
        }
        expect(diffPixels).toBeGreaterThan(256 * 256 * 0.5);
        expect(getDefaultTileSizePx('plaster')).toBeLessThan(getDefaultTileSizePx('grain'));
        expect(getDefaultTileSizePx('wood')).toBeGreaterThan(getDefaultTileSizePx('grain'));
        updateSurfaceMaterial(woodMat, { bumpKind: 'none' });
        expect(woodMat.map).toBeNull();
        disposeSurfaceMaterial(woodMat);
    });

    it('keeps wood seamlessly tileable across U/V edges and Light Mode bright with visible relief', () => {
        // Check U/V seam continuity on wood albedo & normals: average boundary step across opposite
        // edges should match interior neighbor steps rather than jumping at the wrap seam.
        const size = 64;
        const woodColor = getProceduralColorTexture('wood', size, 10)!.image.data as Uint8Array;
        let interiorDelta = 0;
        let seamDelta = 0;
        for (let y = 0; y < size; y++) {
            const pLeft = (y * size) * 4;
            const pNext = (y * size + 1) * 4;
            const pRight = (y * size + size - 1) * 4;
            interiorDelta += Math.abs(woodColor[pNext] - woodColor[pLeft]);
            seamDelta += Math.abs(woodColor[pLeft] - woodColor[pRight]);
        }
        for (let x = 0; x < size; x++) {
            const pTop = x * 4;
            const pNext = (size + x) * 4;
            const pBot = ((size - 1) * size + x) * 4;
            interiorDelta += Math.abs(woodColor[pNext] - woodColor[pTop]);
            seamDelta += Math.abs(woodColor[pTop] - woodColor[pBot]);
        }
        expect(seamDelta).toBeLessThanOrEqual(interiorDelta * 1.5 + 1);

        // Verify Light Mode PBR diffuse + ACESFilmic luminance stays bright (readable for #1f2328),
        // avoids clipping, and keeps unmistakable relief on plaster/brushed/grain.
        const preset = LIGHTING_PRESETS.light;
        const [lx, ly, lz] = preset.fillPosition;
        const lLen = Math.hypot(lx, ly, lz);
        const ldir = [lx / lLen, ly / lLen, lz / lLen];
        const textLum = 0.2126 * srgbToLin(0x1f) + 0.7152 * srgbToLin(0x23) + 0.0722 * srgbToLin(0x28);

        for (const kind of ['plaster', 'brushed', 'grain', 'wood'] as const) {
            const nData = getProceduralNormalTexture(kind, 64, 10).image.data as Uint8Array;
            const cData = getProceduralColorTexture(kind, 64, 10)!.image.data as Uint8Array;
            const baseLin = srgbToLin(kind === 'wood' ? 255 : 215) * 0.92;
            const srgbVals: number[] = [];
            let minContrast = Infinity;
            for (let i = 0; i < nData.length; i += 4) {
                let nx = ((nData[i] / 255) * 2 - 1) * 0.7;
                let ny = ((nData[i + 1] / 255) * 2 - 1) * 0.7;
                let nz = (nData[i + 2] / 255) * 2 - 1;
                const nLen = Math.hypot(nx, ny, nz);
                nx /= nLen;
                ny /= nLen;
                nz /= nLen;
                const dotNL = Math.max(0, nx * ldir[0] + ny * ldir[1] + nz * ldir[2]);
                const irrad = (preset.ambientIntensity + dotNL * preset.fillIntensity) * baseLin / Math.PI;
                const rOut = acesToneMap(irrad * srgbToLin(cData[i]));
                const gOut = acesToneMap(irrad * srgbToLin(cData[i + 1]));
                const bOut = acesToneMap(irrad * srgbToLin(cData[i + 2]));
                const relLum = 0.2126 * rOut + 0.7152 * gOut + 0.0722 * bOut;
                minContrast = Math.min(minContrast, (relLum + 0.05) / (textLum + 0.05));
                srgbVals.push(linToSrgb(relLum));
            }
            srgbVals.sort((a, b) => a - b);
            const p05 = srgbVals[Math.floor(0.05 * (srgbVals.length - 1))];
            const p50 = srgbVals[Math.floor(0.5 * (srgbVals.length - 1))];
            const p95 = srgbVals[Math.floor(0.95 * (srgbVals.length - 1))];
            expect(p50).toBeGreaterThanOrEqual(190);
            expect(p95).toBeLessThan(245);
            expect(p95 - p05).toBeGreaterThanOrEqual(18);
            expect(minContrast).toBeGreaterThanOrEqual(4.5);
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
        expect(LIGHTING_PRESETS.light.fillIntensity).toBeGreaterThan(3);
        expect(LIGHTING_PRESETS.dark.sconceMultiplier).toBeGreaterThan(LIGHTING_PRESETS.light.sconceMultiplier);
    });

    it('disposes evicted procedural textures only after their final referencing material releases them', () => {
        const pinned = createSurfaceMaterial({ bumpKind: 'grain', seed: 9001 });
        const pinnedTex = pinned.normalMap!;
        const disposeSpy = vi.spyOn(pinnedTex, 'dispose');

        // Fill cache past its 64-entry LRU cap so seed 9001 is evicted while `pinned` still uses it
        for (let seed = 9002; seed < 9075; seed++) {
            const temp = createSurfaceMaterial({ bumpKind: 'grain', seed });
            disposeSurfaceMaterial(temp);
        }
        expect(disposeSpy).not.toHaveBeenCalled();

        disposeSurfaceMaterial(pinned);
        expect(disposeSpy).toHaveBeenCalledTimes(1);
    });
});

function srgbToLin(c: number): number {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function linToSrgb(v: number): number {
    const c = Math.max(0, Math.min(1, v));
    return Math.round((c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055) * 255);
}

function acesToneMap(v: number): number {
    const x = v * (1.05 / 0.6);
    return Math.max(0, Math.min(1, (x * (x + 0.0245786) - 0.000090537)
        / (x * (0.983729 * x + 0.432951) + 0.238081)));
}
