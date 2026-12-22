import { BufferAttribute, BufferGeometry, Color, Mesh, ShaderMaterial, Vector3 } from 'three';

import type { BakedTextures } from './bakeTextures';
import type { Atmosphere } from './materials';

/** The clouds, the moon and the far cliffs, drawn behind everything. */
export function makeSky(atmosphere: Atmosphere, textures: BakedTextures) {
    const uniforms = {
        uTime: atmosphere.uTime, uFogColor: atmosphere.uFogColor, uFogGlow: atmosphere.uFogGlow,
        uGlowDirection: atmosphere.uGlowDirection,
        uNoise: { value: textures.noise }, uZenith: { value: new Color() }, uMoon: { value: 0 },
            uMoonDirection: { value: new Vector3() },
    };
    const material = new ShaderMaterial({
        uniforms, depthWrite: false, depthTest: false, toneMapped: false,
        vertexShader: /* glsl */`
            varying vec3 vRay;
            void main() {
                gl_Position = vec4(position.xy, 1.0, 1.0);
                vec4 p = inverse(projectionMatrix) * vec4(position.xy, 1.0, 1.0);
                vRay = transpose(mat3(viewMatrix)) * p.xyz;
            }`,
        fragmentShader: /* glsl */`
            varying vec3 vRay;
            uniform float uTime, uMoon;
            uniform vec3 uFogColor, uFogGlow, uGlowDirection, uZenith, uMoonDirection;
            uniform sampler2D uNoise;
            void main() {
                vec3 ray = normalize(vRay);
                float turn = ray.x / -ray.z, up = ray.y / length(ray.xz);
                vec2 at = vec2(turn * 0.35, up * 0.62);
                vec4 slow = texture2D(uNoise, at * 0.6 + vec2(uTime * 0.0016, 0.0)),
                    fast = texture2D(uNoise, at * 1.7 + vec2(uTime * 0.0036, 0.3));
                float cloud = smoothstep(0.30, 0.85, slow.r * 0.65 + fast.g * 0.35);
                float glow = pow(max(dot(ray, uGlowDirection), 0.0), 6.0);
                vec3 color = mix(uFogColor, uZenith, smoothstep(-0.02, 0.75, up));
                color = mix(color, uFogColor * 1.25, cloud * 0.55) + uFogGlow * glow * (0.55 + 0.75 * cloud);
                // The moon, behind thin clouds
                float d = acos(clamp(dot(ray, uMoonDirection), -1.0, 1.0));
                float disc = smoothstep(0.044, 0.0415, d) * (0.75 + 0.35 * texture2D(uNoise, ray.xy * 4.0).r);
                color += uMoon * vec3(0.95, 0.97, 1.0) * (disc * mix(1.0, 0.25, cloud) * 1.5 + 0.10 * exp(-d * 9.0)
                    + 0.05 * exp(-d * 2.5));
                // Two ridges of far cliffs
                for (int i = 0; i < 2; i++) {
                    float k = float(i), ridge = texture2D(uNoise,
                        vec2(turn * (0.16 + 0.12 * k) + 0.37 * k, 0.21 + 0.3 * k)).r;
                    float crags = texture2D(uNoise, vec2(turn * 1.1 + k, 0.6)).g * 0.6 + texture2D(uNoise,
                        vec2(turn * 3.7 + k, 0.2)).r * 0.4;
                    float top = 0.02 + (ridge - 0.45) * (0.42 - 0.18 * k) + (crags - 0.5) * 0.20 - 0.05 * k;
                    float rock = smoothstep(top + 0.012, top - 0.004, up);
                    color = mix(color, uFogColor * (0.62 - 0.14 * k) + uFogGlow * glow * 0.35, rock * (0.55 + 0.2 * k)
                        * smoothstep(-0.25, 0.12, up));
                }
                gl_FragColor = vec4(color, 1.0);
            }`,
    });
    // One triangle that covers the screen
    const geometry = new BufferGeometry().setAttribute('position',
        new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = -10;
    return {
        mesh, uniforms,
        dispose() {
            geometry.dispose();
            material.dispose();
        },
    };
}
