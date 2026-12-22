// Everything that floats: snow, ash, embers, drips, mist and fire. All of it moves in vertex
// shaders.
import {
    Color, CustomBlending, InstancedBufferAttribute, InstancedBufferGeometry, type IUniform, Mesh, OneFactor,
    OneMinusSrcAlphaFactor,
    PlaneGeometry, ShaderMaterial, Vector3,
} from 'three';

import type { BakedTextures } from './bakeTextures';
import { fogGlsl } from './glsl';
import type { Atmosphere } from './materials';

export interface Particles {
    mesh: Mesh;
    uniforms: Record<string, IUniform>;
    /** Shows only a part of them, for slow computers. */
    setShare(share: number): void;
    dispose(): void;
}

interface ParticleCode {
    count: number;
    uniforms: Record<string, IUniform>;
    /** Sets `center` (in the world), `size` (half width and height) and `spin` from `seed`. */
    vertex: string;
    /** Sets `gl_FragColor`, with premultiplied alpha; `vAt` goes from -1 to 1. */
    fragment: string;
    head?: string;
}

function makeParticles(atmosphere: Atmosphere, { count, uniforms, vertex, fragment,
    head = '' }: ParticleCode): Particles {
    const plane = new PlaneGeometry(2, 2), geometry = new InstancedBufferGeometry();
    geometry.setIndex(plane.getIndex()).setAttribute('position', plane.getAttribute('position'));
    let last = 0.5;
    // An even spread, and the same at each visit
    const seeds = Float32Array.from({ length: count * 4 }, () => last = (last * 9301.31 + 0.49297) % 1);
    geometry.setAttribute('seed', new InstancedBufferAttribute(seeds, 4));
    geometry.instanceCount = count;
    const material = new ShaderMaterial({
        uniforms: { ...atmosphere, ...uniforms },
        vertexShader: /* glsl */`
            attribute vec4 seed;
            uniform float uTime;
            varying vec2 vAt;
            varying vec4 vSeed;
            varying vec3 vWorld;
            varying float vFade;
            ${head}
            void main() {
                vec3 center;
                vec2 size = vec2(0.02);
                float spin = 0.0;
                vAt = position.xy;
                vSeed = seed;
                vFade = 1.0;
                ${vertex}
                vWorld = center;
                vec4 middle = viewMatrix * vec4(center, 1.0);
                vec2 offset = mat2(cos(spin), sin(spin), -sin(spin), cos(spin)) * (position.xy * size);
                gl_Position = projectionMatrix * (middle + vec4(offset, 0.0, 0.0));
            }`,
        fragmentShader: /* glsl */`
            uniform float uTime;
            varying vec2 vAt;
            varying vec4 vSeed;
            varying vec3 vWorld;
            varying float vFade;
            ${fogGlsl}
            ${head}
            void main() { ${fragment} }`,
        transparent: true, depthWrite: false, toneMapped: false,
        blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    });
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    return {
        mesh, uniforms,
        setShare: share => geometry.instanceCount = Math.ceil(count * share),
        dispose() {
            plane.dispose();
            geometry.dispose();
            material.dispose();
        },
    };
}

/** Keeps a point that drifts by `drift` in a box around the space before the camera. */
const wrapGlsl = /* glsl */`
vec3 wrap(vec3 start, vec3 drift, vec3 box) {
    vec3 ahead = cameraPosition - vec3(0.0, 0.0, box.z * 0.5 + 0.4);
    return ahead + (fract(start + (drift - ahead) / box) - 0.5) * box;
}`;

export const makeSnow = (atmosphere: Atmosphere) => makeParticles(atmosphere, {
    count: 1500,
    uniforms: { uColor: { value: new Color() } },
    head: `uniform vec3 uColor; ${wrapGlsl}`,
    vertex: /* glsl */`
        float speed = 0.55 + seed.w * 0.6;
        vec3 drift = vec3(uTime * 0.28 + sin(uTime * 0.7 + seed.x * 40.0) * 0.25, -uTime * speed, uTime * 0.12
            + cos(uTime * 0.5 + seed.y * 40.0) * 0.2);
        center = wrap(seed.xyz, drift, vec3(17.0, 13.0, 15.0));
        float far = distance(center, cameraPosition);
        // Flakes near the lens are large and out of focus
        float blur = smoothstep(3.0, 0.8, far);
        size = vec2((0.013 + 0.018 * seed.w * seed.w) * (1.0 + blur * 1.2));
        vFade = mix(1.0, 0.16, blur) * smoothstep(0.35, 0.9, far) * smoothstep(17.0, 9.0, far);`,
    fragment: /* glsl */`
        float r = length(vAt), alpha = smoothstep(1.0, mix(0.7, 0.2, vFade), r) * vFade * 0.9;
        gl_FragColor = vec4(applyFog(uColor, vWorld) * alpha, alpha);`,
});

/** Ash that sinks, embers that rise, and drops that fall. */
export const makeAsh = (atmosphere: Atmosphere) => makeParticles(atmosphere, {
    count: 460,
    uniforms: { uColor: { value: new Color() }, uEmbers: { value: 1 } },
    head: `uniform vec3 uColor; uniform float uEmbers; varying float vKind; ${wrapGlsl}`,
    vertex: /* glsl */`
        // 0: ash, 1: ember, 2: drop
        vKind = seed.w < 0.45 ? 0.0 : seed.w < 0.80 ? 1.0 : 2.0;
        vec3 wobble = vec3(sin(uTime * 0.9 + seed.x * 50.0), cos(uTime * 0.7 + seed.y * 50.0),
            sin(uTime * 0.6 + seed.z * 50.0)) * 0.35;
        vec3 drift = vKind < 0.5 ? vec3(uTime * 0.2, -uTime * 0.12, 0.0) + wobble
            : vKind < 1.5 ? vec3(uTime * 0.25, uTime * (0.35 + seed.x * 0.5), 0.0) + wobble : vec3(0.0, -uTime * 5.5,
                0.0);
        center = wrap(seed.xyz, drift, vec3(15.0, 12.0, 14.0));
        float far = distance(center, cameraPosition);
        size = vKind < 0.5 ? vec2(0.014, 0.009) : vKind < 1.5 ? vec2(0.008 + 0.008 * seed.y) : vec2(0.004, 0.055);
        spin = vKind < 0.5 ? uTime * (seed.x - 0.5) * 3.0 : 0.0;
        vFade = smoothstep(0.6, 2.0, far) * smoothstep(15.0, 8.0, far);
        if (vKind > 0.5 && vKind < 1.5)
            vFade *= (0.5 + 0.5 * sin(uTime * 5.0 + seed.x * 90.0)) * uEmbers * smoothstep(8.0, 2.0, center.y);`,
    fragment: /* glsl */`
        float alpha = smoothstep(1.0, 0.3, length(vAt)) * vFade;
        if (vKind > 0.5 && vKind < 1.5)
            gl_FragColor = vec4(vec3(4.5, 1.25, 0.18) * alpha, 0.0);
        else {
            alpha *= vKind < 0.5 ? 0.55 : 0.30;
            gl_FragColor = vec4(applyFog(vKind < 0.5 ? uColor * 0.25 : uColor, vWorld) * alpha, alpha);
        }`,
});

/** Banks of mist that drift over the rock and between the necks. */
export const makeMist = (atmosphere: Atmosphere, textures: BakedTextures) => makeParticles(atmosphere, {
    count: 16,
    uniforms: { uNoise: { value: textures.noise }, uMist: { value: 1 } },
    head: 'uniform sampler2D uNoise; uniform float uMist;',
    vertex: /* glsl */`
        float isLow = step(seed.w, 0.6), across = fract(seed.x + uTime * (0.004 + 0.004 * seed.y)) - 0.5;
        center = vec3(across * 15.0, isLow > 0.5 ? 0.15 + seed.y * 0.9 : 3.0 + seed.y * 5.5,
            mix(-5.5, isLow > 0.5 ? 3.6 : -1.5, seed.z));
        size = vec2(3.4 + seed.y * 1.6, isLow > 0.5 ? 0.9 + seed.x * 0.5 : 1.7);
        vFade = smoothstep(0.5, 0.3, abs(across)) * smoothstep(1.5, 5.0, distance(center, cameraPosition));`,
    fragment: /* glsl */`
        vec4 slow = texture2D(uNoise, vAt * vec2(0.16, 0.07) + vSeed.xy + vec2(uTime * 0.006, 0.0));
        vec4 fast = texture2D(uNoise, vAt * vec2(0.30, 0.15) + vSeed.zx - vec2(uTime * 0.011, 0.004 * uTime));
        float shape = 1.0 - smoothstep(0.15, 1.0, length(vAt)), alpha = shape * shape
            * smoothstep(0.28, 0.85, slow.r * 0.6 + fast.g * 0.4) * 0.42 * vFade * uMist;
        vec3 ray = normalize(vWorld - cameraPosition);
        vec3 color = uFogColor * 1.25 + uFogGlow * (0.4 + pow(max(dot(ray, uGlowDirection), 0.0), 6.0));
        gl_FragColor = vec4(color * alpha, alpha);`,
});

/** A jet of fire from a mouth, with sparks. */
export const makeFire = (atmosphere: Atmosphere, textures: BakedTextures) => makeParticles(atmosphere, {
    count: 230,
    uniforms: {
        uNoise: { value: textures.noise }, uMouth: { value: new Vector3() }, uForward: { value: new Vector3(0, 0, 1) },
        /** From 0 to 1, and the jet's length. */
        uFire: { value: 0 }, uReach: { value: 3 },
    },
    head: `uniform sampler2D uNoise; uniform vec3 uMouth, uForward;
                uniform float uFire, uReach; varying float vAge, vSpark;`,
    vertex: /* glsl */`
        vSpark = step(0.72, seed.w);
        float life = mix(0.75 + 0.35 * seed.y, 1.5 + seed.y, vSpark);
        vAge = fract(seed.x + uTime / life);
        float jet = 1.0 - pow(1.0 - vAge, 1.7), turn = seed.z * 6.2831853 + uTime * 0.7;
        vec3 side = normalize(cross(uForward, vec3(0.31, 0.9, 0.2))), over = cross(side, uForward);
        // Gusts sweep the whole jet
        vec3 gust = (side * sin(uTime * 3.1 - vAge * 4.0) + over * cos(uTime * 2.3 - vAge * 5.0)) * 0.16 * vAge
            * uReach * 0.4;
        float spread = (0.03 + jet * 0.24 * uReach * 0.5) * sqrt(seed.y) * mix(0.75, 1.7, vSpark);
        center = uMouth + uForward * jet * uReach * mix(0.86 + 0.28 * seed.z, 1.25, vSpark)
            + (side * cos(turn) + over * sin(turn)) * spread + gust;
        center.y += vAge * vAge * 0.55 * uReach * 0.4 + vSpark * sin(uTime * 6.0 + seed.x * 70.0) * 0.08 * vAge;
        size = mix(vec2(0.09 + jet * 0.40 * uReach * 0.42), vec2(0.010 + 0.010 * seed.y), vSpark) * smoothstep(0.0,
            0.3, uFire);
        spin = seed.z * 40.0 + uTime * (seed.y - 0.5) * 3.0;
        vFade = smoothstep(0.0, 0.06, vAge) * uFire;`,
    fragment: /* glsl */`
        float r = length(vAt);
        if (vSpark > 0.5) {
            float glow = smoothstep(1.0, 0.1, r) * (1.0 - vAge) * vFade;
            gl_FragColor = vec4(vec3(9.0, 3.0, 0.5) * glow, 0.0);
        } else {
            // Holes eat the flame as it ages
            vec2 at = vAt * (0.16 + 0.05 * vSeed.y) + vSeed.xz;
            float a = texture2D(uNoise, at + vec2(0.0, -uTime * 0.10)).r,
                b = texture2D(uNoise, at * 2.3 + vec2(0.0, -uTime * 0.22)).g;
            float body = (1.0 - smoothstep(0.1, 1.0, r)) * 1.25 + (a * 0.6 + b * 0.4 - 0.5) * 1.5;
            float density = smoothstep(0.18 + vAge * 0.62, 0.62 + vAge * 0.62, body) * vFade;
            float heat = clamp((1.0 - vAge * 1.08) * (0.55 + 0.75 * body), 0.0, 1.0);
            vec3 color = mix(vec3(0.05, 0.008, 0.002), vec3(1.5, 0.22, 0.02), smoothstep(0.05, 0.35, heat));
            color = mix(color, vec3(3.2, 0.85, 0.09), smoothstep(0.30, 0.65, heat));
            color = mix(color, vec3(4.6, 2.0, 0.50), smoothstep(0.68, 1.0, heat));
            float smoke = smoothstep(0.5, 0.95, vAge);
            gl_FragColor = vec4(color * density * mix(0.105, 0.03, smoke), density * mix(0.07, 0.15, smoke));
        }`,
});
