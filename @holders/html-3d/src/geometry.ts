import type { PaneIndex } from '@holders/core/react';
import * as THREE from 'three';

/** Default maximum tilt angle (65 degrees in radians) for a covered SplitPane pane. */
export const DEFAULT_MAX_LEAN_ANGLE = (65 * Math.PI) / 180;

/** Default vertical field of view in degrees. */
export const DEFAULT_FOV_DEG = 40;

/** Default camera distance (CSS `perspective`) in pixels when stage height is not yet known. */
export const DEFAULT_PERSPECTIVE = 1100;

/** Default position-based perspective skew in `0..1` (0 = widget-centered perspective independent
 *  of page location; 1 = full stage-center vanishing point). */
export const DEFAULT_POSITION_SKEW = 0.45;

/** Un-transformed layout rectangle of an HTML element relative to its Stage3d viewport. */
export interface LayoutRect {
    x: number;
    y: number;
    width: number;
    height: number;
}

/** Inputs to `computeHalfCoveredTilt`. */
export interface HalfCoveredTiltInput {
    /** Container size along the split axis (width for horizontal, height for vertical), in pixels. */
    containerSize: number;
    /** Rendered size of the focused (front) pane along the split axis, in pixels. */
    focusedSize: number;
    /** Rendered size of the covered (back) pane along the split axis, in pixels. */
    coveredSize: number;
    /** Which pane is covered: 0 = left/top, 1 = right/bottom. */
    coveredPane: PaneIndex;
    /** Signed CSS pixel offset of the split boundary from the stage center along the split axis. */
    boundaryOffsetFromCenter: number;
    /** Camera distance (CSS `perspective`) in pixels. */
    perspective: number;
    /** Maximum allowed tilt angle in radians (default 65 degrees). */
    maxLeanAngle?: number;
}

/** Inputs to `computeClipInset`. */
export interface ClipInsetInput {
    containerSize: number;
    focusedSize: number;
    coveredSize: number;
    coveredPane: PaneIndex;
    /** Current live tilt angle of the covered pane, in radians (>= 0). */
    angleRad: number;
    /** Signed CSS pixel offset of the split boundary from the stage center along the split axis. */
    boundaryOffsetFromCenter: number;
    /** Signed CSS pixel offset of the eye from the stage center along the split axis (+cameraX for
     *  horizontal, -cameraY for vertical). */
    eyeOffsetCss: number;
    /** Camera distance (CSS `perspective`) in pixels. */
    perspective: number;
}

/** Frustum bounds for an off-axis `THREE.Matrix4.makePerspective` projection matching CSS
 *  `perspective` and `perspective-origin`. */
export interface OffAxisFrustum {
    left: number;
    right: number;
    top: number;
    bottom: number;
    near: number;
    far: number;
}

/** Computes the tilt angle (in radians) around a covered pane's outer edge so that only half of
 *  its flat-covered region (`(focusedSize + coveredSize - containerSize) / 2`) remains hidden
 *  behind the focused pane under perspective projection. */
export function computeHalfCoveredTilt(input: HalfCoveredTiltInput): number {
    const { containerSize, focusedSize, coveredSize, coveredPane, boundaryOffsetFromCenter, perspective } = input;
    const maxAngle = input.maxLeanAngle ?? DEFAULT_MAX_LEAN_ANGLE;
    const covered = focusedSize + coveredSize - containerSize;
    if (covered <= 0 || containerSize <= 0 || coveredSize <= 0) {
        return 0;
    }
    const visibleGap = Math.max(0, containerSize - focusedSize);
    const visibleContent = coveredSize - covered / 2;
    if (visibleContent <= 0) {
        return maxAngle;
    }
    const target = visibleGap / visibleContent;
    if (target >= 1) {
        return 0;
    }
    const sign = coveredPane === 1 ? 1 : -1;
    const k = perspective > 0 ? (sign * boundaryOffsetFromCenter) / perspective : 0;
    const r = Math.hypot(1, k);
    const phi = Math.atan2(k, 1);
    const angle = phi + Math.acos(clamp(target / r, -1, 1));
    return clamp(angle, 0, maxAngle);
}

/** Computes how many local pixels along the inner edge of a leaning covered pane lie behind the
 *  focused pane at the current tilt `angleRad` and parallax offset `eyeOffsetCss`, so a CSS
 *  `clip-path: inset(...)` prevents the covered pane's HTML from bleeding through a transparent
 *  focused pane. */
export function computeClipInset(input: ClipInsetInput): number {
    const {
        containerSize, focusedSize, coveredSize, coveredPane, angleRad,
        boundaryOffsetFromCenter, eyeOffsetCss, perspective,
    } = input;
    const covered = focusedSize + coveredSize - containerSize;
    if (covered <= 0 || containerSize <= 0 || coveredSize <= 0) {
        return 0;
    }
    const visibleGap = Math.max(0, containerSize - focusedSize);
    const sign = coveredPane === 1 ? 1 : -1;
    const kLive = perspective > 0 ? (sign * (boundaryOffsetFromCenter - eyeOffsetCss)) / perspective : 0;
    const denom = Math.max(0.05, Math.cos(angleRad) + kLive * Math.sin(angleRad));
    const visibleLocal = visibleGap / denom;
    return clamp(coveredSize - visibleLocal, 0, coveredSize);
}

/** Formats the CSS `clip-path` value that trims `hiddenLocal` pixels from the inner edge of a
 *  covered SplitPane pane, or returns `undefined` when nothing needs clipping. */
export function formatPaneClipPath(horizontal: boolean, coveredPane: PaneIndex,
                                   hiddenLocal: number): string | undefined {
    if (hiddenLocal <= 0.25) {
        return undefined;
    }
    const px = `${hiddenLocal.toFixed(2)}px`;
    if (horizontal) {
        return coveredPane === 1 ? `inset(0 0 0 ${px})` : `inset(0 ${px} 0 0)`;
    }
    return coveredPane === 1 ? `inset(${px} 0 0 0)` : `inset(0 0 ${px} 0)`;
}

/** Returns the CSS `transformOrigin` and `transform` that hinge a SplitPane pane along its outer
 *  edge and swing its inner edge backward into -Z by `angleRad`. */
export function getPaneCssTransform(horizontal: boolean, paneIndex: PaneIndex,
                                    angleRad: number): { transformOrigin: string; transform: string } {
    const deg = (angleRad * 180) / Math.PI;
    if (horizontal) {
        return {
            transformOrigin: paneIndex === 1 ? 'right center' : 'left center',
            transform: Math.abs(deg) < 1e-4 ? '' : `rotateY(${(paneIndex === 1 ? -deg : deg).toFixed(3)}deg)`,
        };
    }
    // CSS +Y points down, so swinging the bottom pane's top edge into -Z uses +rotateX, and the
    // top pane's bottom edge uses -rotateX.
    return {
        transformOrigin: paneIndex === 1 ? 'center bottom' : 'center top',
        transform: Math.abs(deg) < 1e-4 ? '' : `rotateX(${(paneIndex === 1 ? deg : -deg).toFixed(3)}deg)`,
    };
}

/** Returns the Three.js Euler rotation (in radians) around a pane's outer edge that matches
 *  `getPaneCssTransform` in Three.js's +Y-up coordinate system. */
export function getPaneThreeRotation(horizontal: boolean, paneIndex: PaneIndex,
                                     angleRad: number): { x: number; y: number } {
    if (horizontal) {
        return { x: 0, y: paneIndex === 1 ? -angleRad : angleRad };
    }
    // Three.js +Y points up (opposite CSS), so X-axis rotation signs invert relative to CSS.
    return { x: paneIndex === 1 ? -angleRad : angleRad, y: 0 };
}

/** Converts a vertical field of view (in degrees) and stage height (in CSS pixels) into the
 *  matching CSS `perspective` / Three.js camera distance `D = height / (2 * tan(fov / 2))`. */
export function computePerspectiveFromFov(height: number, fovDeg: number): number {
    const safeHeight = Math.max(1, height);
    const safeFov = clamp(fovDeg, 5, 120);
    const halfRad = (safeFov * Math.PI) / 360;
    return safeHeight / (2 * Math.tan(halfRad));
}

/** Computes a pane's effective vanishing point `(x, y)` in stage CSS coordinates, blending between
 *  the split container's own center (`positionSkew = 0`, location-independent) and the stage
 *  center (`positionSkew = 1`, full page-position skew), then adding mouse parallax `(cameraX,
 *  -cameraY)`. */
export function computePaneVanishingPoint(
    splitRect: LayoutRect,
    stageWidth: number,
    stageHeight: number,
    cameraX: number,
    cameraY: number,
    positionSkew: number,
): { x: number; y: number } {
    const t = clamp(positionSkew, 0, 1);
    const splitCenterX = splitRect.x + splitRect.width / 2;
    const splitCenterY = splitRect.y + splitRect.height / 2;
    return {
        x: splitCenterX + (stageWidth / 2 - splitCenterX) * t + cameraX,
        y: splitCenterY + (stageHeight / 2 - splitCenterY) * t - cameraY,
    };
}

/** Builds a 3D linear Z-shear matrix so a plane rendered by the stage camera at `(cameraX,
 *  cameraY, perspective)` projects identically to a local camera centered at `(vanishX, vanishY)`
 *  in stage CSS pixels. At `z = 0` this matrix is the identity; when `vanish` equals the stage
 *  eye, it is also the identity. */
export function buildVanishingShearMatrix(
    vanishX: number,
    vanishY: number,
    stageWidth: number,
    stageHeight: number,
    cameraX: number,
    cameraY: number,
    perspective: number,
    target?: THREE.Matrix4,
): THREE.Matrix4 {
    const out = target ?? new THREE.Matrix4();
    const d = Math.max(1, perspective);
    const vanishWorldX = vanishX - stageWidth / 2;
    const vanishWorldY = stageHeight / 2 - vanishY;
    const shearX = (cameraX - vanishWorldX) / d;
    const shearY = (cameraY - vanishWorldY) / d;
    // Row-major entries: X' = X + shearX * Z, Y' = Y + shearY * Z, Z' = Z.
    out.set(
        1, 0, shearX, 0,
        0, 1, shearY, 0,
        0, 0, 1, 0,
        0, 0, 0, 1,
    );
    return out;
}

/** Computes off-axis perspective frustum bounds for a Three.js camera at `(cameraX, cameraY,
 *  perspective)` looking straight along -Z, so that its projection onto the `z = 0` plane matches
 *  CSS `perspective: ${perspective}px` with `perspective-origin: (${width/2 + cameraX}px,
 *  ${height/2 - cameraY}px)` identically. */
export function computeOffAxisFrustum(width: number, height: number, perspective: number,
                                      cameraX: number, cameraY: number,
                                      near = 10, far = 6000): OffAxisFrustum {
    const safeWidth = Math.max(1, width);
    const safeHeight = Math.max(1, height);
    const safePerspective = Math.max(1, perspective);
    const scale = near / safePerspective;
    return {
        left: (-safeWidth / 2 - cameraX) * scale,
        right: (safeWidth / 2 - cameraX) * scale,
        top: (safeHeight / 2 - cameraY) * scale,
        bottom: (-safeHeight / 2 - cameraY) * scale,
        near,
        far,
    };
}

/** Maps normalized pointer coordinates (`-1..1` across the stage, CSS Y-down) to the target
 *  Three.js camera offset `(x, y)` in CSS pixels. Moving the pointer down shifts recessed
 *  surfaces (`z < 0`) upward, and moving right shifts them left. */
export function computeParallaxTarget(pointerNormX: number, pointerNormY: number,
                                      strength: number): { x: number; y: number } {
    return {
        x: -clamp(pointerNormX, -1, 1) * strength,
        y: clamp(pointerNormY, -1, 1) * strength,
    };
}

/** Computes the CSS-pixel `(x, y)` parallax translation of a recessed HTML layer at depth
 *  `zOffset < 0` viewed from off-axis camera `(cameraX, cameraY, perspective)`, matching the
 *  exact screen shift of a Layer 1 WebGL backdrop at `z = zOffset`. */
export function computeRecessedParallaxOffset(
    zOffset: number, cameraX: number, cameraY: number, perspective: number,
): { x: number; y: number } {
    if (zOffset >= 0) {
        return { x: 0, y: 0 };
    }
    const d = Math.max(1, perspective);
    const factor = -zOffset / (d - zOffset);
    return { x: cameraX * factor, y: -cameraY * factor };
}

/** Frame-rate-independent exponential damping from `current` toward `target`. */
export function dampValue(current: number, target: number, lambda: number, dt: number): number {
    if (dt <= 0 || lambda <= 0) {
        return current;
    }
    return target + (current - target) * Math.exp(-lambda * dt);
}

/** Measures `element`'s un-transformed layout rectangle relative to `stageElement`'s visible box
 *  (accounting for scroll offsets along the ancestor chain). Unlike `getBoundingClientRect`, this
 *  ignores CSS 3D `rotateY`/`rotateX` foreshortening so Three.js meshes stay true to layout size. */
export function measureLayoutRectInStage(element: HTMLElement, stageElement: HTMLElement): LayoutRect {
    let x = 0;
    let y = 0;
    let node: HTMLElement | null = element;
    let reachedStage = false;
    while (node && node !== stageElement) {
        x += node.offsetLeft;
        y += node.offsetTop;
        const parent: Element | null = node.offsetParent;
        if (parent instanceof HTMLElement) {
            // Subtract scroll of ancestors between node and its offsetParent (including offsetParent).
            let scrollNode: HTMLElement | null = node.parentElement;
            while (scrollNode && scrollNode !== parent) {
                x -= scrollNode.scrollLeft;
                y -= scrollNode.scrollTop;
                scrollNode = scrollNode.parentElement;
            }
            x -= parent.scrollLeft;
            y -= parent.scrollTop;
            if (parent === stageElement) {
                reachedStage = true;
            }
            node = parent;
        } else {
            break;
        }
    }
    if (!reachedStage && element !== stageElement) {
        // Fallback for disconnected trees or environments like jsdom where offsetParent is null.
        const elRect = element.getBoundingClientRect();
        const stageRect = stageElement.getBoundingClientRect();
        return {
            x: elRect.left - stageRect.left,
            y: elRect.top - stageRect.top,
            width: element.offsetWidth || elRect.width,
            height: element.offsetHeight || elRect.height,
        };
    }
    return { x, y, width: element.offsetWidth, height: element.offsetHeight };
}

/** Measures an element's visual backdrop rect inside `stageElement`. For `<fieldset>` elements
 *  with a `<legend>` (such as `GroupBox`), trims the top edge down to the legend's vertical
 *  midpoint so the 3D backdrop sits flush on the actual top border line. */
export function measureSurfaceRectInStage(element: HTMLElement, stageElement: HTMLElement): LayoutRect {
    const rect = measureLayoutRectInStage(element, stageElement);
    if (element.tagName === 'FIELDSET') {
        for (const child of Array.from(element.children)) {
            if (child.tagName === 'LEGEND' && child instanceof HTMLElement) {
                const legendHeight = child.offsetHeight || child.getBoundingClientRect().height;
                if (legendHeight > 0) {
                    const topInset = Math.round(legendHeight / 2);
                    return {
                        x: rect.x,
                        y: rect.y + topInset,
                        width: rect.width,
                        height: Math.max(0, rect.height - topInset),
                    };
                }
                break;
            }
        }
    }
    return rect;
}

/** Smoothly fades a container's visibility in `[0, 1]` over `fadeSpan` pixels around `clipRect`'s
 *  edges (stage viewport intersected with any clipping ancestors), returning `0` if `clipRect` is
 *  empty or `rect` lies completely outside `clipRect` beyond the fade margin. */
export function computeClipEdgeFade(rect: LayoutRect, clipRect: LayoutRect, fadeSpan = 140): number {
    if (clipRect.width <= 0 || clipRect.height <= 0 || rect.width <= 0 || rect.height <= 0) {
        return 0;
    }
    const half = Math.max(1, fadeSpan / 2);
    const xMargin = Math.min(rect.x + rect.width - clipRect.x, clipRect.x + clipRect.width - rect.x);
    const yMargin = Math.min(rect.y + rect.height - clipRect.y, clipRect.y + clipRect.height - rect.y);
    const fadeX = smoothstep01((xMargin + half) / (2 * half));
    const fadeY = smoothstep01((yMargin + half) / (2 * half));
    return fadeX * fadeY;
}

/** Intersects two CSS-pixel layout rectangles, clamping empty intersections to zero size. */
export function intersectLayoutRects(a: LayoutRect, b: LayoutRect): LayoutRect {
    const left = Math.max(a.x, b.x);
    const top = Math.max(a.y, b.y);
    const right = Math.min(a.x + a.width, b.x + b.width);
    const bottom = Math.min(a.y + a.height, b.y + b.height);
    return { x: left, y: top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
}

/** Builds four frustum-aligned world-space `THREE.Plane`s (left, right, top, bottom) passing
 *  through the camera eye `(cameraX, cameraY, perspective)` and the edges of `clipRect` on `z = 0`,
 *  so WebGL fragments at any depth `z` clip strictly to `clipRect` in screen pixels. */
export function buildScreenClipPlanes(
    clipRect: LayoutRect,
    stageWidth: number,
    stageHeight: number,
    cameraX: number,
    cameraY: number,
    perspective: number,
    target?: [THREE.Plane, THREE.Plane, THREE.Plane, THREE.Plane],
): [THREE.Plane, THREE.Plane, THREE.Plane, THREE.Plane] {
    const planes: [THREE.Plane, THREE.Plane, THREE.Plane, THREE.Plane] = target ?? [
        new THREE.Plane(), new THREE.Plane(), new THREE.Plane(), new THREE.Plane(),
    ];
    const d = Math.max(1, perspective);
    const xL = clipRect.x - stageWidth / 2;
    const xR = clipRect.x + clipRect.width - stageWidth / 2;
    const yT = stageHeight / 2 - clipRect.y;
    const yB = stageHeight / 2 - (clipRect.y + clipRect.height);

    // Left: D * x + (xL - camX) * z - D * xL >= 0
    setNormalizedPlane(planes[0], d, 0, xL - cameraX, -d * xL);
    // Right: -D * x - (xR - camX) * z + D * xR >= 0
    setNormalizedPlane(planes[1], -d, 0, -(xR - cameraX), d * xR);
    // Top: -D * y - (yT - camY) * z + D * yT >= 0
    setNormalizedPlane(planes[2], 0, -d, -(yT - cameraY), d * yT);
    // Bottom: D * y + (yB - camY) * z - D * yB >= 0
    setNormalizedPlane(planes[3], 0, d, yB - cameraY, -d * yB);
    return planes;
}

function setNormalizedPlane(plane: THREE.Plane, nx: number, ny: number, nz: number, constant: number): void {
    const len = Math.hypot(nx, ny, nz) || 1;
    plane.normal.set(nx / len, ny / len, nz / len);
    plane.constant = constant / len;
}

function smoothstep01(t: number): number {
    const c = clamp(t, 0, 1);
    return c * c * (3 - 2 * c);
}

function clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
}
