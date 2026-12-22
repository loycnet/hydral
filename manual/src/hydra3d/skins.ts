import { type Color, type IUniform, Vector4 } from 'three';

import { eye, hinge, sculptedOpening } from './anatomy';
import type { BakedTextures } from './bakeTextures';
import type { ShaderParts, Uniforms } from './materials';

/** How many spline points a neck's shader gets. */
export const frameCount = 20;
/** Bulbs on each neck; a head and the body get light from as many. */
export const bulbCount = 14;

/** Light bulbs that the shaders light the skin with: world positions and brightness, and colors.
 */
export interface BulbUniforms extends Uniforms {
    uBulbs: IUniform<Vector4[]>;
    uBulbColors: IUniform<Color[]>;
}

/** A beast's own uniforms: all its parts share them. */
export interface BeastUniforms extends BulbUniforms {
    /** The jaw's opening in radians. */
    uJaw: IUniform<number>;
    /** Pigment shift, scar seed, snout length, darkness. */
    uKind: IUniform<Vector4>;
}

const textureUniforms = (textures: BakedTextures): Uniforms => ({
    uSkin: { value: textures.skin },
    uNoise: { value: textures.noise },
});

const headVertex = /* glsl */`
uniform float uSize, uJaw;
uniform vec4 uKind;
attribute vec4 relief, parts;
varying vec4 vRelief, vParts;
varying vec3 vRest, vRestNormal;
void turnJaw(inout vec3 p, inout vec3 n, float follows) {
    float angle = (uJaw - ${sculptedOpening.toFixed(3)}) * follows, c = cos(angle), s = sin(angle);
    vec2 from = p.yz - vec2(${hinge[1].toFixed(3)}, ${hinge[2].toFixed(3)});
    p.yz += vec2(from.x * c - from.y * s, from.y * c + from.x * s) - from;
    n.yz = vec2(n.y * c - n.z * s, n.z * c + n.y * s);
}`;

export function makeHeadParts(textures: BakedTextures, size: number, uniforms: BeastUniforms): ShaderParts {
    return {
        name: 'head',
        uniforms: { ...uniforms, ...textureUniforms(textures), uSize: { value: size } },
        vertexHead: headVertex,
        vertex: /* glsl */`
            transformed *= uSize;
            vRest = transformed;
            vRestNormal = objectNormal;
            vRelief = relief;
            vParts = parts;
            turnJaw(transformed, objectNormal, parts.w);
            transformed.z += max(transformed.z - 0.6, 0.0) * uKind.z;`,
        fragmentHead: skinGlsl,
        color: /* glsl */`
            float open = vRelief.x, crease = vRelief.y;
            Skin skin = paintSkin(vRest, normalize(vRestNormal), crease, vRelief.z, 3.1);
            // Paler under the jaw, darker on the muzzle and around the eyes
            float under = smoothstep(0.1, -0.7, vRestNormal.y) * (1.0 - vParts.x);
            skin.color = mix(skin.color, belly * (0.55 + 0.6 * skin.grime), under * 0.55);
            float eyeDistance = distance(vec3(abs(vRest.x), vRest.yz), vec3(${eye.map(v => v.toFixed(3)).join()}));
            skin.color *= mix(0.35, 1.0, smoothstep(0.09, 0.2, eyeDistance));
            skin.color = mix(skin.color, vec3(0.16, 0.035, 0.02), 0.22 * smoothstep(0.15, 0.09, eyeDistance));
            addScars(skin, vRest);
            skin.bare = 0.88 * smoothstep(0.11, 0.2, eyeDistance);
            paintHorn(skin, vParts.z, vRest);
            paintMouth(skin, vParts.x, vParts.y, open, vRest);
            diffuseColor.rgb = skin.color;`,
        roughness: 'roughnessFactor = skin.roughness;',
        normal: /* glsl */`
            normal = normalize(normal + normalMatrix * skin.bump);
            addSnow(skin, normal, vRest);
            diffuseColor.rgb = skin.color;
            roughnessFactor = skin.roughness;`,
        light: bulbLight('for (int i = 0; i < 4; i++)', 'i'),
        occlusion: 'ao = open * mix(0.45, 1.0, crease) * skin.open;',
    };
}

export function makeBodyParts(textures: BakedTextures, size: number, uniforms: BeastUniforms): ShaderParts {
    return {
        name: 'body',
        uniforms: { ...uniforms, ...textureUniforms(textures), uSize: { value: size } },
        vertexHead: headVertex,
        vertex: /* glsl */`
            transformed *= uSize;
            vRest = transformed;
            vRestNormal = objectNormal;
            vRelief = relief;
            vParts = parts;`,
        fragmentHead: skinGlsl,
        color: /* glsl */`
            float open = vRelief.x, crease = vRelief.y;
            Skin skin = paintSkin(vRest, normalize(vRestNormal), crease, vRelief.z, 1.15);
            float under = max(vParts.w, 0.5 * smoothstep(0.0, -0.8, vRestNormal.y));
            skin.color = mix(skin.color, belly * (0.5 + 0.7 * skin.grime), under * 0.7);
            // Mud from the rock
            skin.color = mix(skin.color, vec3(0.045, 0.038, 0.03), 0.75
                * smoothstep(0.9, 0.0, vRest.y + skin.grime * 0.5));
            paintHorn(skin, vParts.z, vRest * 0.4);
            diffuseColor.rgb = skin.color;`,
        roughness: 'roughnessFactor = skin.roughness;',
        normal: /* glsl */`
            normal = normalize(normal + normalMatrix * skin.bump);
            addSnow(skin, normal, vRest);
            diffuseColor.rgb = skin.color;
            roughnessFactor = skin.roughness;`,
        occlusion: 'ao = open * mix(0.45, 1.0, crease) * skin.open;',
    };
}

/** The spline that a neck, its spines and its scarf follow, for vertex shaders. */
export const neckGlsl = /* glsl */`
uniform vec4 uFrames[${frameCount * 2}]; // position and radius; rotation
vec3 rotate(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
vec4 getSpine(float s, out vec4 turn) {
    float at = clamp(s, 0.0, 1.0) * ${(frameCount - 1).toFixed(1)};
    int i = min(int(at), ${frameCount - 2});
    float f = at - float(i);
    #define spine(j) uFrames[clamp(j, 0, ${frameCount - 1}) * 2]
    vec4 a = spine(i - 1), b = spine(i), c = spine(i + 1), d = spine(i + 2);
    turn = normalize(mix(uFrames[i * 2 + 1], uFrames[i * 2 + 3], f));
    return b + 0.5 * f * (c - a + f * (2.0 * a - 5.0 * b + 4.0 * c - d + f * (3.0 * (b - c) + d - a)));
}`;

export function makeNeckParts(textures: BakedTextures, uniforms: BeastUniforms, frames: Vector4[]): ShaderParts {
    return {
        name: 'neck',
        uniforms: { ...uniforms, ...textureUniforms(textures), uNeck: { value: textures.neck },
            uFrames: { value: frames } },
        vertexHead: /* glsl */`
            ${neckGlsl}
            uniform sampler2D uNeck, uNoise;
            uniform vec4 uKind;
            varying vec2 vNeck;
            varying vec3 vAround, vAlong;`,
        // The position holds the turn around the neck (0 on its back) and the way along it
        vertex: /* glsl */`
            float turn = position.x * 6.2831853, s = position.y;
            vec4 rotation, middle = getSpine(s, rotation);
            vec3 out3 = vec3(sin(turn), cos(turn), 0.0);
            vNeck = vec2(position.x, s);
            float height = textureLod(uNeck, vNeck, 2.0).b;
            // Muscles run along the sides, and a low ridge along the back
            float muscle = textureLod(uNoise, vec2(position.x * 1.0 + uKind.y, s * 1.4 + uKind.y), 2.5).r - 0.5;
            float ridge = pow(max(cos(turn), 0.0), 12.0) * 0.12, flat3 = 0.07 * cos(turn * 2.0);
            float radius = middle.w * (0.96 - 0.10 * sin(s * 3.14159) + muscle * 0.34 * (1.0 - s * 0.7)
                + ridge - flat3 + (height - 0.6) * 0.10);
            transformed = middle.xyz + rotate(rotation, out3 * radius);
            objectNormal = rotate(rotation, out3);
            vAround = normalize(mat3(viewMatrix) * rotate(rotation, vec3(cos(turn), -sin(turn), 0.0)));
            vAlong = normalize(mat3(viewMatrix) * rotate(rotation, vec3(0.0, 0.0, 1.0)));`,
        fragmentHead: /* glsl */`
            ${skinGlsl}
            uniform sampler2D uNeck;
            varying vec2 vNeck;
            varying vec3 vAround, vAlong;`,
        color: /* glsl */`
            vec4 plate = texture2D(uNeck, vNeck);
            float fromBack = abs(fract(vNeck.x + 0.5) - 0.5) * 2.0, open = plate.b;
            // As if the neck lay straight
            vec3 rest = vec3(sin(vNeck.x * 6.2831853) * 0.4, cos(vNeck.x * 6.2831853) * 0.4, vNeck.y * 7.0);
            Skin skin = paintPigment(vec3(rest.xy, rest.z * 0.6) + uKind.y, plate.a);
            float isBelly = smoothstep(0.66, 0.76, fromBack);
            vec4 stain = texture2D(uNoise, vNeck * vec2(1.0, 2.2) + uKind.y);
            vec3 pale = belly * (0.20 + 0.75 * skin.grime) * mix(1.1, 0.30, smoothstep(0.40, 0.68, stain.r))
                * (0.7 + 0.6 * plate.a);
            skin.color = mix(skin.color, pale, isBelly * 0.85);
            skin.color *= mix(0.65, 1.15, smoothstep(0.45, 0.85, open));
            addScars(skin, rest * 0.6);
            vec4 fine = texture2D(uSkin, vNeck * vec2(5.0, 13.0));
            skin.bump = vec3((plate.xy * 2.0 - 1.0) * 1.15 + (fine.xy * 2.0 - 1.0) * 0.35, 0.0);
            skin.open = mix(0.55, 1.0, fine.b);
            diffuseColor.rgb = skin.color;`,
        roughness: 'roughnessFactor = skin.roughness;',
        normal: /* glsl */`
            normal = normalize(normal + normalize(vAround) * skin.bump.x + normalize(vAlong) * skin.bump.y);
            addSnow(skin, normal, rest);
            diffuseColor.rgb = skin.color;
            roughnessFactor = skin.roughness;`,
        light: bulbLight(`int nearest = int(vNeck.y * ${bulbCount.toFixed(1)}); for (int k = -2; k <= 2; k++)`,
            `clamp(nearest + k, 0, ${bulbCount - 1})`),
        // Dark where the neck leaves the body
        occlusion: 'ao = clamp(open * 1.25, 0.0, 1.0) * skin.open * smoothstep(-0.03, 0.16, vNeck.y);',
    };
}

/** Lights the skin with the bulbs that `loop` chooses; `index` is the bulb's index in the loop. */
const bulbLight = (loop: string, index: string) => /* glsl */`
    ${loop} {
        int b = ${index};
        vec4 bulb = uBulbs[b];
        if (bulb.w > 0.0) {
            vec3 toBulb = (viewMatrix * vec4(bulb.xyz, 1.0)).xyz - geometryPosition;
            float d2 = dot(toBulb, toBulb);
            IncidentLight glow;
            glow.direction = toBulb / sqrt(max(d2, 0.000001));
            glow.color = uBulbColors[b] * bulb.w / (d2 + 0.006) * smoothstep(0.9, 0.0, d2);
            glow.visible = true;
            RE_Direct(glow, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material,
                reflectedLight);
        }
    }`;

const skinGlsl = /* glsl */`
uniform sampler2D uSkin, uNoise;
uniform mat3 normalMatrix;
uniform vec4 uKind;
uniform vec4 uBulbs[${bulbCount}];
uniform vec3 uBulbColors[${bulbCount}];
varying vec4 vRelief, vParts;
varying vec3 vRest, vRestNormal;

struct Skin {
    vec3 color;
    float roughness;
    vec3 bump;
    float open;
    float grime;
    float bare; // whether snow can lie on it
};
const vec3 belly = vec3(0.23, 0.185, 0.115);

vec4 sampleNoise(vec3 p) {
    return 0.5 * (texture2D(uNoise, p.xy * 0.31 + p.z * 0.17) + texture2D(uNoise, p.zy * 0.29 + p.x * 0.13 + 0.4));
}

/** The skin's color and wetness at a point, before its relief. */
Skin paintPigment(vec3 p, float id) {
    Skin skin;
    vec4 broad = sampleNoise(p * 0.55 + uKind.y), fine = sampleNoise(p * 2.7 + uKind.y);
    const vec3 dark = vec3(0.022, 0.027, 0.018), moss = vec3(0.075, 0.082, 0.038), rust = vec3(0.135, 0.075, 0.032);
    skin.color = mix(dark, moss, smoothstep(0.35, 0.68, broad.r * 0.6 + fine.r * 0.4));
    skin.color = mix(skin.color, rust, smoothstep(0.50, 0.75, broad.g * 0.7 + fine.g * 0.3 + uKind.x) * 0.75);
    skin.color *= 0.62 + 0.76 * id;
    skin.color = mix(skin.color, belly * 0.8, step(0.93, id) * 0.4);
    skin.grime = fine.b;
    skin.roughness = mix(0.62, 0.34, smoothstep(0.40, 0.65, broad.b * 0.5 + fine.a * 0.5) * (0.4 + 0.6 * uWet));
    skin.bump = vec3(0.0);
    skin.open = skin.bare = 1.0;
    return skin;
}

/** Skin of a sculpture, with small scales from three sides. */
Skin paintSkin(vec3 p, vec3 n, float crease, float id, float tiling) {
    Skin skin = paintPigment(p, id);
    vec3 weight = pow(abs(n), vec3(4.0));
    weight /= weight.x + weight.y + weight.z;
    vec4 x = texture2D(uSkin, p.zy * tiling), y = texture2D(uSkin, p.xz * tiling), z = texture2D(uSkin, p.xy * tiling);
    skin.bump = (vec3(0.0, x.y - 0.5, x.x - 0.5) * weight.x + vec3(y.x - 0.5, 0.0, y.y - 0.5) * weight.y
        + vec3(z.xy - 0.5, 0.0) * weight.z) * 1.1;
    skin.open = mix(0.5, 1.0, dot(vec3(x.b, y.b, z.b), weight));
    // Dirt and water collect between the scales, and their edges are worn
    skin.color = mix(skin.color * vec3(0.30, 0.26, 0.22), skin.color, smoothstep(0.05, 0.7, crease));
    skin.color *= 0.8 + 0.5 * smoothstep(0.55, 0.9, skin.open);
    skin.roughness = mix(skin.roughness * 0.75, skin.roughness, crease);
    return skin;
}

/** Old cuts: pale, smooth and a little sunken. */
void addScars(inout Skin skin, vec3 p) {
    for (int i = 0; i < 3; i++) {
        float seed = uKind.y * 7.3 + float(i) * 2.17;
        vec3 across = normalize(vec3(sin(seed * 3.1), cos(seed * 5.7), sin(seed * 9.2) * 0.6));
        vec3 along = normalize(cross(across, vec3(0.3, 0.5, 0.8)));
        vec3 from = p - vec3(sin(seed * 4.4) * 0.35, 0.1 + 0.2 * cos(seed * 2.9), 0.45 + 0.4 * sin(seed * 6.1));
        float wobble = (texture2D(uNoise, p.zy * 0.9 + seed).r - 0.5) * 0.09;
        float d = abs(dot(from, across) + wobble), reach = smoothstep(0.42, 0.25, length(from));
        float cut = smoothstep(0.016, 0.004, d) * reach;
        skin.color = mix(skin.color, vec3(0.26, 0.15, 0.115), cut * 0.7);
        skin.color *= 1.0 - 0.45 * smoothstep(0.034, 0.018, d) * reach * (1.0 - cut);
        skin.roughness = mix(skin.roughness, 0.38, cut);
    }
}

void paintHorn(inout Skin skin, float amount, vec3 p) {
    vec4 grain = sampleNoise(p * vec3(6.0, 6.0, 2.0));
    vec3 horn = mix(vec3(0.028, 0.022, 0.017), vec3(0.20, 0.155, 0.095),
        smoothstep(0.35, 0.8, grain.r * 0.6 + grain.a * 0.4));
    skin.color = mix(skin.color, horn, amount);
    skin.roughness = mix(skin.roughness, 0.42 + 0.2 * grain.b, amount);
}

void paintMouth(inout Skin skin, float flesh, float tooth, float open, vec3 p) {
    vec4 stain = sampleNoise(p * 5.0);
    vec3 gum = mix(vec3(0.150, 0.030, 0.026), vec3(0.045, 0.012, 0.015), smoothstep(0.30, 0.65, stain.r));
    skin.color = mix(skin.color, gum, flesh);
    skin.roughness = mix(skin.roughness, 0.16 + 0.15 * stain.g, flesh);
    vec3 enamel = mix(vec3(0.56, 0.44, 0.25), vec3(0.24, 0.13, 0.05),
        smoothstep(0.35, 0.75, stain.g * 0.55 + stain.a * 0.45));
    enamel *= mix(0.25, 1.0, smoothstep(0.15, 0.65, open));
    skin.color = mix(skin.color, enamel, tooth);
    skin.roughness = mix(skin.roughness, 0.24 + 0.25 * stain.b, tooth);
    skin.color *= mix(1.0, 0.22, flesh * smoothstep(0.95, 0.25, p.z));
    skin.bump *= 1.0 - 0.85 * max(tooth, flesh * 0.5);
    skin.bare *= 1.0 - max(tooth, flesh);
}

void addSnow(inout Skin skin, vec3 viewNormal, vec3 p) {
    if (uSnow > 0.0) {
        float up = inverseTransformDirection(viewNormal, viewMatrix).y, patches = 0.45 * sampleNoise(p * 1.9).r + 0.55
            * sampleNoise(p * 6.3).g;
        float snow = uSnow * smoothstep(0.90, 1.06, up + (patches - 0.5) * 1.9 + skin.bare - 1.0) * 0.92;
        skin.color = mix(skin.color, vec3(0.62, 0.67, 0.74), snow);
        skin.roughness = mix(skin.roughness, 0.75, snow);
    }
}
`;
