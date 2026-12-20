import * as THREE from 'three';
import { describe, expect, it } from 'vitest';

import {
    buildScreenClipPlanes, buildVanishingShearMatrix, computeClipEdgeFade, computeClipInset,
    computeHalfCoveredTilt, computeOffAxisFrustum, computePaneVanishingPoint, computeParallaxTarget,
    computePerspectiveFromFov, computeRecessedParallaxOffset, dampValue, DEFAULT_FOV_DEG,
    formatPaneClipPath, getPaneCssTransform,
    getPaneThreeRotation, intersectLayoutRects, measureSurfaceRectInStage,
} from './geometry.js';

describe('computeHalfCoveredTilt', () => {
    it('stays flat when both panes fit', () => {
        expect(computeHalfCoveredTilt({
            containerSize: 600, focusedSize: 300, coveredSize: 300,
            coveredPane: 1, boundaryOffsetFromCenter: 0, perspective: 1100,
        })).toBe(0);
    });

    it('matches exact perspective half-covered projection for right, left, bottom, and top panes', () => {
        const cases = [
            // Centered container W=500, left focused=350, right covered=300 -> boundary at +100
            { containerSize: 500, focusedSize: 350, coveredSize: 300, coveredPane: 1 as const,
              boundaryOffsetFromCenter: 100, perspective: 1000 },
            // Left pane covered: right focused=350, left covered=300 -> boundary at -100
            { containerSize: 500, focusedSize: 350, coveredSize: 300, coveredPane: 0 as const,
              boundaryOffsetFromCenter: -100, perspective: 1000 },
            // Off-center negative k case: left focused=150, right covered=450 -> boundary at -100
            { containerSize: 500, focusedSize: 150, coveredSize: 450, coveredPane: 1 as const,
              boundaryOffsetFromCenter: -100, perspective: 1000 },
        ];
        for (const c of cases) {
            const theta = computeHalfCoveredTilt(c);
            const covered = c.focusedSize + c.coveredSize - c.containerSize;
            const visibleGap = c.containerSize - c.focusedSize;
            const visibleContent = c.coveredSize - covered / 2;
            const sign = c.coveredPane === 1 ? 1 : -1;
            const hingeOffset = c.boundaryOffsetFromCenter + sign * visibleGap;
            // Point at distance `visibleContent` from the outer hinge, swung into -Z
            const x3d = hingeOffset - sign * visibleContent * Math.cos(theta);
            const z3d = -visibleContent * Math.sin(theta);
            const projected = (x3d * c.perspective) / (c.perspective - z3d);
            expect(projected).toBeCloseTo(c.boundaryOffsetFromCenter, 2);
        }
    });

    it('clamps extreme overlap to maxLeanAngle', () => {
        const maxLean = (60 * Math.PI) / 180;
        const theta = computeHalfCoveredTilt({
            containerSize: 500, focusedSize: 495, coveredSize: 300,
            coveredPane: 1, boundaryOffsetFromCenter: 245, perspective: 1000, maxLeanAngle: maxLean,
        });
        expect(theta).toBeCloseTo(maxLean, 6);
    });

    it('matches the exact half-covered target even for a 1px overlap when k > 0', () => {
        const input = {
            containerSize: 500, focusedSize: 350, coveredSize: 151,
            coveredPane: 1 as const, boundaryOffsetFromCenter: 100, perspective: 1000,
        };
        const theta1px = computeHalfCoveredTilt(input);
        const hidden = computeClipInset({ ...input, angleRad: theta1px, eyeOffsetCss: 0 });
        expect(theta1px).toBeGreaterThan(0);
        expect(hidden).toBeCloseTo(0.5, 4);
    });
});

describe('computeClipInset and formatPaneClipPath', () => {
    it('clips exact flat overlap at angle 0 and exact covered/2 at the target half-covered tilt', () => {
        const base = {
            containerSize: 500, focusedSize: 350, coveredSize: 300,
            coveredPane: 1 as const, boundaryOffsetFromCenter: 100, perspective: 1000,
        };
        const flatInset = computeClipInset({ ...base, angleRad: 0, eyeOffsetCss: 0 });
        expect(flatInset).toBeCloseTo(150, 4);

        const targetTheta = computeHalfCoveredTilt(base);
        const tiltedInset = computeClipInset({ ...base, angleRad: targetTheta, eyeOffsetCss: 0 });
        expect(tiltedInset).toBeCloseTo(75, 2);
    });

    it('keeps the clipped inner edge aligned with the split boundary under non-zero mouse parallax', () => {
        const containerSize = 500, focusedSize = 350, coveredSize = 300, perspective = 1100;
        const boundary = 100, eyeOffsetCss = 35;
        const angleRad = 0.7;
        const inset = computeClipInset({
            containerSize, focusedSize, coveredSize, coveredPane: 1,
            angleRad, boundaryOffsetFromCenter: boundary, eyeOffsetCss, perspective,
        });
        const visibleGap = containerSize - focusedSize;
        const hinge = boundary + visibleGap;
        const u = coveredSize - inset;
        const x3d = hinge - u * Math.cos(angleRad);
        const z3d = -u * Math.sin(angleRad);
        const projected = eyeOffsetCss + ((x3d - eyeOffsetCss) * perspective) / (perspective - z3d);
        expect(projected).toBeCloseTo(boundary, 2);
    });

    it('formats inset for all four sides', () => {
        expect(formatPaneClipPath(true, 1, 75)).toBe('inset(0 0 0 75.00px)');
        expect(formatPaneClipPath(true, 0, 75)).toBe('inset(0 75.00px 0 0)');
        expect(formatPaneClipPath(false, 1, 40)).toBe('inset(40.00px 0 0 0)');
        expect(formatPaneClipPath(false, 0, 40)).toBe('inset(0 0 40.00px 0)');
        expect(formatPaneClipPath(true, 1, 0)).toBeUndefined();
    });
});

describe('computeOffAxisFrustum vs CSS perspective projection', () => {
    it('projects 3D points identically to CSS perspective + perspective-origin', () => {
        const width = 1000, height = 700, perspective = 1100;
        const cameraX = 42, cameraY = -28;
        const frustum = computeOffAxisFrustum(width, height, perspective, cameraX, cameraY, 10, 6000);
        const camera = new THREE.PerspectiveCamera();
        camera.position.set(cameraX, cameraY, perspective);
        camera.projectionMatrix.makePerspective(
            frustum.left, frustum.right, frustum.top, frustum.bottom, frustum.near, frustum.far);
        camera.updateMatrixWorld();

        const testPoints = [
            { xCss: 200, yCss: 150, z: 0 },
            { xCss: 820, yCss: 500, z: -180 },
            { xCss: 120, yCss: 60, z: 32 },
        ];
        const originX = width / 2 + cameraX;
        const originY = height / 2 - cameraY;
        for (const p of testPoints) {
            const v = new THREE.Vector3(p.xCss - width / 2, height / 2 - p.yCss, p.z).project(camera);
            const threeScreenX = ((v.x + 1) * width) / 2;
            const threeScreenY = ((1 - v.y) * height) / 2;
            const cssScreenX = originX + ((p.xCss - originX) * perspective) / (perspective - p.z);
            const cssScreenY = originY + ((p.yCss - originY) * perspective) / (perspective - p.z);
            expect(threeScreenX).toBeCloseTo(cssScreenX, 4);
            expect(threeScreenY).toBeCloseTo(cssScreenY, 4);
        }
    });
});

describe('rotation signs, parallax, and damping', () => {
    it('swings every covered pane inner edge backward into -Z in Three.js', () => {
        const theta = 0.6;
        // Right pane: local point to the left of hinge (-100, 0, 0)
        const rightRot = getPaneThreeRotation(true, 1, theta);
        const rightPt = new THREE.Vector3(-100, 0, 0).applyEuler(new THREE.Euler(rightRot.x, rightRot.y, 0));
        expect(rightPt.z).toBeLessThan(0);
        expect(getPaneCssTransform(true, 1, theta).transform).toContain('rotateY(-');

        // Left pane: local point to the right of hinge (+100, 0, 0)
        const leftRot = getPaneThreeRotation(true, 0, theta);
        const leftPt = new THREE.Vector3(100, 0, 0).applyEuler(new THREE.Euler(leftRot.x, leftRot.y, 0));
        expect(leftPt.z).toBeLessThan(0);
        expect(getPaneCssTransform(true, 0, theta).transform).toContain('rotateY(');
        expect(getPaneCssTransform(true, 0, theta).transform).not.toContain('rotateY(-');

        // Bottom pane: local point above hinge (0, +100, 0 in Three.js +Y-up)
        const bottomRot = getPaneThreeRotation(false, 1, theta);
        const bottomPt = new THREE.Vector3(0, 100, 0).applyEuler(new THREE.Euler(bottomRot.x, bottomRot.y, 0));
        expect(bottomPt.z).toBeLessThan(0);
        expect(getPaneCssTransform(false, 1, theta).transform).not.toContain('rotateX(-');

        // Top pane: local point below hinge (0, -100, 0 in Three.js +Y-up)
        const topRot = getPaneThreeRotation(false, 0, theta);
        const topPt = new THREE.Vector3(0, -100, 0).applyEuler(new THREE.Euler(topRot.x, topRot.y, 0));
        expect(topPt.z).toBeLessThan(0);
        expect(getPaneCssTransform(false, 0, theta).transform).toContain('rotateX(-');
    });

    it('computes clamped parallax targets (moving mouse down shifts recessed surfaces up) and damping', () => {
        expect(computeParallaxTarget(2, -2, 30)).toEqual({ x: -30, y: -30 });
        expect(computeParallaxTarget(-0.5, 0.5, 40)).toEqual({ x: 20, y: 20 });
        const mid = dampValue(0, 100, 10, 0.1);
        expect(mid).toBeGreaterThan(50);
        expect(mid).toBeLessThan(70);
    });
});

describe('measureSurfaceRectInStage and computeClipEdgeFade', () => {
    it('trims the top of a fieldset backdrop to the vertical center of its legend', () => {
        const stage = document.createElement('div');
        const fieldset = document.createElement('fieldset');
        const legend = document.createElement('legend');
        fieldset.appendChild(legend);
        stage.appendChild(fieldset);

        Object.defineProperty(fieldset, 'offsetWidth', { value: 300 });
        Object.defineProperty(fieldset, 'offsetHeight', { value: 120 });
        Object.defineProperty(legend, 'offsetHeight', { value: 20 });
        stage.getBoundingClientRect = () => ({
            x: 0, y: 0, left: 0, top: 0, width: 800, height: 600, right: 800, bottom: 600, toJSON: () => ({}),
        });
        fieldset.getBoundingClientRect = () => ({
            x: 40, y: 50, left: 40, top: 50, width: 300, height: 120, right: 340, bottom: 170, toJSON: () => ({}),
        });

        expect(measureSurfaceRectInStage(fieldset, stage)).toEqual({
            x: 40, y: 60, width: 300, height: 110,
        });
    });

    it('smoothly fades container lights across the effective ancestor clip edges and turns off when hidden', () => {
        const stageClip = { x: 0, y: 0, width: 800, height: 600 };
        expect(computeClipEdgeFade({ x: 100, y: 200, width: 400, height: 200 }, stageClip, 140)).toBe(1);
        expect(computeClipEdgeFade({ x: 100, y: 700, width: 400, height: 200 }, stageClip, 140)).toBe(0);
        const atEdge = computeClipEdgeFade({ x: 100, y: 600, width: 400, height: 200 }, stageClip, 140);
        expect(atEdge).toBeCloseTo(0.5, 4);

        // Container scrolled completely below an ancestor clip box (e.g. Tabs panel) fades to 0
        const ancestorClip = { x: 50, y: 100, width: 400, height: 180 };
        expect(computeClipEdgeFade({ x: 60, y: 360, width: 300, height: 120 }, ancestorClip, 140)).toBe(0);
        const emptyClip = { x: 0, y: 0, width: 0, height: 0 };
        expect(computeClipEdgeFade({ x: 60, y: 120, width: 300, height: 120 }, emptyClip)).toBe(0);
    });
});

describe('computePerspectiveFromFov, computePaneVanishingPoint, and buildVanishingShearMatrix', () => {
    it('computes perspective distance from vertical FOV and blends vanishing points by positionSkew', () => {
        expect(DEFAULT_FOV_DEG).toBe(40);
        expect(computePerspectiveFromFov(900, 90)).toBeCloseTo(450, 4);
        expect(computePerspectiveFromFov(900, 30)).toBeGreaterThan(1600);
        // Recessed HTML parallax matches Layer 1 off-axis projection shift
        expect(computeRecessedParallaxOffset(0, -60, 60, 1000)).toEqual({ x: 0, y: 0 });
        const shift = computeRecessedParallaxOffset(-20, -60, 60, 1000);
        expect(shift.x).toBeCloseTo((-60 * 20) / 1020, 5);
        expect(shift.y).toBeCloseTo((-60 * 20) / 1020, 5);

        const splitRect = { x: 100, y: 500, width: 600, height: 200 };
        // positionSkew = 0 centers vanishing point on the split pane itself (400, 600)
        expect(computePaneVanishingPoint(splitRect, 1000, 800, 12, -8, 0)).toEqual({ x: 412, y: 608 });
        // positionSkew = 1 puts vanishing point at stage center (500, 400)
        expect(computePaneVanishingPoint(splitRect, 1000, 800, 12, -8, 1)).toEqual({ x: 512, y: 408 });
    });

    it('shears 3D points so stage-camera projection matches a local CSS perspective-origin identically', () => {
        const stageW = 1000, stageH = 800, d = 1400, camX = 25, camY = -18;
        const vanishX = 320, vanishY = 640;
        const frustum = computeOffAxisFrustum(stageW, stageH, d, camX, camY, 10, 6000);
        const camera = new THREE.PerspectiveCamera();
        camera.position.set(camX, camY, d);
        camera.projectionMatrix.makePerspective(
            frustum.left, frustum.right, frustum.top, frustum.bottom, frustum.near, frustum.far);
        camera.updateMatrixWorld();

        const shear = buildVanishingShearMatrix(vanishX, vanishY, stageW, stageH, camX, camY, d);
        const points = [
            { xCss: 200, yCss: 540, z: 0 },
            { xCss: 200, yCss: 540, z: -140 },
            { xCss: 520, yCss: 710, z: -210 },
        ];
        for (const p of points) {
            const world = new THREE.Vector3(p.xCss - stageW / 2, stageH / 2 - p.yCss, p.z).applyMatrix4(shear);
            const ndc = world.project(camera);
            const threeScreenX = ((ndc.x + 1) * stageW) / 2;
            const threeScreenY = ((1 - ndc.y) * stageH) / 2;
            const cssScreenX = vanishX + ((p.xCss - vanishX) * d) / (d - p.z);
            const cssScreenY = vanishY + ((p.yCss - vanishY) * d) / (d - p.z);
            expect(threeScreenX).toBeCloseTo(cssScreenX, 4);
            expect(threeScreenY).toBeCloseTo(cssScreenY, 4);
        }
    });

    it('keeps nested pane vanishing-point shears continuous when an inner pane starts tilting', () => {
        const stageW = 1000, stageH = 800, d = 1400, camX = 20, camY = -10;
        const outerShear = buildVanishingShearMatrix(480, 410, stageW, stageH, camX, camY, d);
        const innerShear = buildVanishingShearMatrix(260, 620, stageW, stageH, camX, camY, d);
        const makeRotAround = (hx: number, hy: number, ry: number) =>
            new THREE.Matrix4().makeTranslation(hx, hy, 0)
                .multiply(new THREE.Matrix4().makeRotationY(ry))
                .multiply(new THREE.Matrix4().makeTranslation(-hx, -hy, 0));

        const outerMat = outerShear.clone().multiply(makeRotAround(-400, 0, 0.55));
        const innerFlat = outerMat.clone();
        const innerTiny = outerMat.clone().multiply(
            innerShear.clone().multiply(makeRotAround(-120, -180, 0.0002)));

        const sample = new THREE.Vector3(-240, -180, 0);
        const pFlat = sample.clone().applyMatrix4(innerFlat);
        const pTiny = sample.clone().applyMatrix4(innerTiny);
        expect(pFlat.distanceTo(pTiny)).toBeLessThan(0.5);
    });
});

describe('buildScreenClipPlanes and intersectLayoutRects', () => {
    it('clips 3D points at arbitrary depths strictly against the 2D screen rectangle under parallax', () => {
        const stageW = 1000, stageH = 700, perspective = 1100, camX = 35, camY = -20;
        const clipRect = { x: 200, y: 100, width: 400, height: 300 };
        const planes = buildScreenClipPlanes(clipRect, stageW, stageH, camX, camY, perspective);
        const originX = stageW / 2 + camX;
        const originY = stageH / 2 - camY;

        const samples = [
            { xCss: 350, yCss: 250, z: 0 },
            { xCss: 180, yCss: 250, z: 0 },
            { xCss: 300, yCss: 200, z: -150 },
            { xCss: 620, yCss: 200, z: -150 },
            { xCss: 400, yCss: 80, z: 24 },
        ];
        for (const s of samples) {
            const p = new THREE.Vector3(s.xCss - stageW / 2, stageH / 2 - s.yCss, s.z);
            const insidePlanes = planes.every(plane => plane.distanceToPoint(p) >= -1e-6);
            const projX = originX + ((s.xCss - originX) * perspective) / (perspective - s.z);
            const projY = originY + ((s.yCss - originY) * perspective) / (perspective - s.z);
            const insideScreen = projX >= clipRect.x && projX <= clipRect.x + clipRect.width
                && projY >= clipRect.y && projY <= clipRect.y + clipRect.height;
            expect(insidePlanes).toBe(insideScreen);
        }

        expect(intersectLayoutRects(
            { x: 10, y: 20, width: 100, height: 100 },
            { x: 50, y: 0, width: 100, height: 60 },
        )).toEqual({ x: 50, y: 20, width: 60, height: 40 });
    });
});
